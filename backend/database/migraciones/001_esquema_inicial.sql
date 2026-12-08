CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE
    CHECK (nombre IN ('administrador','coordinador','tecnico','cliente'))
);

CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  rol_id INT NOT NULL REFERENCES roles(id),
  nombre VARCHAR(100) NOT NULL CHECK (char_length(btrim(nombre)) >= 3),
  email VARCHAR(120) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash VARCHAR(255) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tokens_recuperacion (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expira_en TIMESTAMPTZ NOT NULL,
  usado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tokens_revocados (
  jti UUID PRIMARY KEY,
  expira_en TIMESTAMPTZ NOT NULL
);

CREATE TABLE especialidades (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE,
  activa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE categorias_servicio (
  id SERIAL PRIMARY KEY,
  especialidad_id INT NOT NULL REFERENCES especialidades(id),
  nombre VARCHAR(80) NOT NULL UNIQUE,
  activa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE clientes (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL UNIQUE REFERENCES usuarios(id),
  razon_social VARCHAR(120) NOT NULL,
  ruc VARCHAR(13) NOT NULL UNIQUE CHECK (ruc ~ '^[0-9]{13}$'),
  telefono VARCHAR(20),
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE sedes (
  id SERIAL PRIMARY KEY,
  cliente_id INT NOT NULL REFERENCES clientes(id),
  nombre VARCHAR(80) NOT NULL,
  direccion VARCHAR(200) NOT NULL,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (cliente_id, nombre)
);

CREATE TABLE tecnicos (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL UNIQUE REFERENCES usuarios(id),
  especialidad_id INT NOT NULL REFERENCES especialidades(id),
  disponible BOOLEAN NOT NULL DEFAULT TRUE,
  carga_maxima INT NOT NULL DEFAULT 5 CHECK (carga_maxima > 0),
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE prioridades (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(20) NOT NULL UNIQUE,
  plazo_horas INT NOT NULL CHECK (plazo_horas > 0),
  activa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE estados (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE,
  es_final BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE parametros_operativos (
  clave VARCHAR(60) PRIMARY KEY,
  valor INT NOT NULL CHECK (valor > 0),
  descripcion VARCHAR(200) NOT NULL,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE SEQUENCE seq_codigo_solicitud START 1;

CREATE TABLE solicitudes (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(20) NOT NULL UNIQUE,
  cliente_id INT NOT NULL REFERENCES clientes(id),
  sede_id INT NOT NULL REFERENCES sedes(id),
  categoria_id INT NOT NULL REFERENCES categorias_servicio(id),
  prioridad_id INT NOT NULL REFERENCES prioridades(id),
  estado_id INT NOT NULL REFERENCES estados(id),
  creada_por INT NOT NULL REFERENCES usuarios(id),
  descripcion TEXT NOT NULL CHECK (char_length(btrim(descripcion)) >= 10),
  equipo_afectado VARCHAR(120),
  fecha_limite TIMESTAMPTZ NOT NULL,
  resolucion TEXT,
  resuelta_en TIMESTAMPTZ,
  cerrada_en TIMESTAMPTZ,
  alerta_vencimiento_enviada BOOLEAN NOT NULL DEFAULT FALSE,
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE asignaciones (
  id SERIAL PRIMARY KEY,
  solicitud_id INT NOT NULL REFERENCES solicitudes(id),
  tecnico_id INT NOT NULL REFERENCES tecnicos(id),
  asignado_por INT NOT NULL REFERENCES usuarios(id),
  justificacion TEXT NOT NULL CHECK (char_length(btrim(justificacion)) >= 5),
  vigente BOOLEAN NOT NULL DEFAULT TRUE,
  asignada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  finalizada_en TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_asignacion_vigente ON asignaciones(solicitud_id) WHERE vigente;

CREATE TABLE historial_estados (
  id SERIAL PRIMARY KEY,
  solicitud_id INT NOT NULL REFERENCES solicitudes(id),
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(20) NOT NULL DEFAULT 'estado'
    CHECK (tipo IN ('registro','estado','asignacion','reasignacion','reapertura')),
  estado_anterior_id INT REFERENCES estados(id),
  estado_nuevo_id INT NOT NULL REFERENCES estados(id),
  comentario TEXT,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE comentarios (
  id SERIAL PRIMARY KEY,
  solicitud_id INT NOT NULL REFERENCES solicitudes(id),
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  texto TEXT NOT NULL CHECK (char_length(btrim(texto)) >= 2),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE adjuntos (
  id SERIAL PRIMARY KEY,
  solicitud_id INT NOT NULL REFERENCES solicitudes(id),
  subido_por INT NOT NULL REFERENCES usuarios(id),
  nombre_archivo VARCHAR(200) NOT NULL,
  ruta VARCHAR(300) NOT NULL,
  tipo_mime VARCHAR(80) NOT NULL,
  tamano INT NOT NULL CHECK (tamano >= 0),
  subido_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notificaciones (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  solicitud_id INT REFERENCES solicitudes(id),
  tipo VARCHAR(40) NOT NULL
    CHECK (tipo IN ('registro','aprobacion','asignacion','reasignacion','cambio_estado',
                    'solicitud_informacion','cierre','reapertura','comentario','vencimiento')),
  mensaje VARCHAR(255) NOT NULL,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sol_estado ON solicitudes(estado_id);
CREATE INDEX idx_sol_prioridad ON solicitudes(prioridad_id);
CREATE INDEX idx_sol_cliente ON solicitudes(cliente_id);
CREATE INDEX idx_sol_categoria ON solicitudes(categoria_id);
CREATE INDEX idx_sol_creada ON solicitudes(creada_en);
CREATE INDEX idx_sol_limite ON solicitudes(fecha_limite);
CREATE INDEX idx_sol_resuelta ON solicitudes(resuelta_en);
CREATE INDEX idx_asig_tecnico ON asignaciones(tecnico_id) WHERE vigente;
CREATE INDEX idx_asig_solicitud ON asignaciones(solicitud_id);
CREATE INDEX idx_hist_solicitud ON historial_estados(solicitud_id, fecha);
CREATE INDEX idx_coment_solicitud ON comentarios(solicitud_id, creado_en);
CREATE INDEX idx_adj_solicitud ON adjuntos(solicitud_id);
CREATE INDEX idx_notif_usuario ON notificaciones(usuario_id, leida, creada_en DESC);
CREATE INDEX idx_tokrec_usuario ON tokens_recuperacion(usuario_id);
CREATE INDEX idx_tokrev_expira ON tokens_revocados(expira_en);

CREATE FUNCTION fn_historial_inmutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'historial_estados es inalterable' USING ERRCODE = '42501';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_historial_inmutable
  BEFORE UPDATE OR DELETE ON historial_estados
  FOR EACH ROW EXECUTE FUNCTION fn_historial_inmutable();

CREATE TRIGGER trg_historial_sin_truncate
  BEFORE TRUNCATE ON historial_estados
  FOR EACH STATEMENT EXECUTE FUNCTION fn_historial_inmutable();

CREATE FUNCTION fn_validar_solicitud() RETURNS trigger AS $$
DECLARE
  nombre_estado TEXT;
  nombre_previo TEXT;
BEGIN
  SELECT nombre INTO nombre_estado FROM estados WHERE id = NEW.estado_id;

  IF nombre_estado IN ('resuelta', 'cerrada') AND coalesce(btrim(NEW.resolucion), '') = '' THEN
    RAISE EXCEPTION 'RN-01: la solicitud no puede resolverse ni cerrarse sin resolución documentada'
      USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.estado_id <> NEW.estado_id THEN
    SELECT nombre INTO nombre_previo FROM estados WHERE id = OLD.estado_id;
    IF nombre_previo = 'cancelada' THEN
      RAISE EXCEPTION 'Una solicitud cancelada no puede cambiar de estado' USING ERRCODE = '23514';
    END IF;
    IF nombre_previo = 'cerrada' AND nombre_estado <> 'en proceso' THEN
      RAISE EXCEPTION 'RN-04: una solicitud cerrada solo puede reabrirse a en proceso' USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_solicitud
  BEFORE INSERT OR UPDATE ON solicitudes
  FOR EACH ROW EXECUTE FUNCTION fn_validar_solicitud();

INSERT INTO roles(nombre) VALUES ('administrador'),('coordinador'),('tecnico'),('cliente');

INSERT INTO estados(nombre, es_final) VALUES
  ('registrada', FALSE),
  ('aprobada', FALSE),
  ('asignada', FALSE),
  ('en proceso', FALSE),
  ('pendiente de información', FALSE),
  ('resuelta', FALSE),
  ('cerrada', TRUE),
  ('cancelada', TRUE);

INSERT INTO prioridades(nombre, plazo_horas) VALUES
  ('baja', 72),
  ('media', 48),
  ('alta', 24),
  ('critica', 8);

INSERT INTO parametros_operativos(clave, valor, descripcion) VALUES
  ('horas_alerta_vencimiento', 6, 'Horas previas al vencimiento en las que una solicitud se marca como próxima a vencer'),
  ('max_adjuntos_por_solicitud', 5, 'Cantidad máxima de archivos adjuntos por solicitud'),
  ('tamano_maximo_adjunto_mb', 5, 'Tamaño máximo permitido por archivo adjunto en megabytes'),
  ('minutos_vigencia_recuperacion', 30, 'Minutos de vigencia del enlace de restablecimiento de contraseña'),
  ('carga_maxima_defecto', 5, 'Carga máxima sugerida al registrar un técnico nuevo');
