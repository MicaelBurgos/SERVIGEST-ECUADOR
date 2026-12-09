# Manual técnico — ServiGest Ecuador

## 1. Visión general

ServiGest es una aplicación de tres capas: cliente React, API REST en Node.js y base de datos PostgreSQL. La API es la única fuente de verdad: todas las reglas de negocio, los plazos y las autorizaciones se calculan y verifican en el backend; el frontend solo presenta y valida por comodidad del usuario.

![Arquitectura](diagramas/arquitectura.png)

| Componente | Tecnología | Justificación |
| --- | --- | --- |
| API | Node 22, Express 5 | Los manejadores asíncronos propagan los errores al middleware sin envoltorios adicionales |
| Base de datos | PostgreSQL 16, SQL con la librería `pg` | Restricciones, triggers e índices parciales garantizan integridad aunque se acceda sin la API |
| Seguridad | bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit | Hash con sal, tokens firmados con revocación, cabeceras seguras y límite de intentos |
| Archivos | multer con validación por firma binaria | No se confía en la extensión ni en el tipo MIME enviado por el cliente |
| Documentación | OpenAPI 3.0.3 con Swagger UI | Disponible en `/api/docs` y `/api/docs.json`; las pruebas la validan |
| Frontend | React 19, Vite 7, react-router-dom 7, Recharts | Rutas protegidas, formularios controlados y gráficos del panel |
| Pruebas | `node:test` + supertest, Vitest + Testing Library | Sin dependencias adicionales de framework de pruebas en el backend |

## 2. Capas del backend

```
routes → controllers → validators → services → repositories → PostgreSQL
```

| Capa | Carpeta | Responsabilidad |
| --- | --- | --- |
| Rutas | `src/routes` | Asocia verbo y ruta con middleware de autenticación y rol |
| Controladores | `src/controllers` | Traduce HTTP a llamadas de servicio y arma la respuesta |
| Validadores | `src/validators` | Normaliza y valida el cuerpo y la consulta; ignora campos no permitidos |
| Servicios | `src/services` | Reglas de negocio y transacciones |
| Dominio puro | `maquina_estados.js`, `plazos.js`, `reglas_asignacion.js`, `permisos_solicitud.js` | Funciones sin acceso a datos, cubiertas con pruebas unitarias |
| Repositorios | `src/repositories` | Consultas SQL parametrizadas; ninguna concatena entrada del usuario |
| Transversal | `src/middlewares`, `src/errors`, `src/responses`, `src/realtime` | Autenticación, errores uniformes, respuestas y canal SSE |

## 3. Modelo de datos

Los diagramas se generan desde la base real (`docs/diagramas/`): [modelo lógico](diagramas/modelo_logico.png) y [modelo físico](diagramas/modelo_fisico.png).

![Modelo lógico](diagramas/modelo_logico.png)

Tablas principales: `roles`, `usuarios`, `clientes`, `sedes`, `tecnicos`, `especialidades`, `categorias_servicio`, `prioridades`, `estados`, `solicitudes`, `asignaciones`, `historial_estados`, `comentarios`, `adjuntos`, `notificaciones`, `parametros_operativos`, `tokens_recuperacion`, `tokens_revocados` y `schema_migraciones`.

Decisiones de integridad que viven en la base de datos:

- Índice único parcial `uq_asignacion_vigente`: una solicitud tiene como máximo una asignación vigente.
- Trigger de inmutabilidad en `historial_estados`: bloquea `UPDATE`, `DELETE` y `TRUNCATE` (regla 7).
- Trigger `fn_validar_solicitud`: exige resolución para pasar a resuelta o cerrada, impide salir de cancelada y limita la reapertura de una cerrada a «en proceso» (reglas 1 y 4).
- Secuencia `seq_codigo_solicitud` que produce códigos `SOL-AAAA-NNNN` únicos aun con solicitudes simultáneas.
- Restricciones `CHECK`, claves foráneas que impiden borrar registros referenciados (el borrado en cascada solo se usa en dos tablas auxiliares) y los índices para filtros y paginación.

## 4. Reglas de negocio y dónde se aplican

| Regla | Aplicación | Pruebas |
| --- | --- | --- |
| RN-01 No cerrar sin resolución documentada | Servicio de solicitudes y trigger de BD | unitarias `maquina_estados`, integración `solicitudes` |
| RN-02 El técnico solo modifica lo asignado a él | `permisos_solicitud.js` y servicio | integración `solicitudes`, `seguridad` |
| RN-03 El cliente solo consulta lo suyo | Alcance en consultas SQL y `exigirAcceso` | integración `solicitudes`, `seguridad`, `dashboard` |
| RN-04 Una cerrada no retrocede sin reapertura autorizada y auditada | Máquina de estados, comentario obligatorio y trigger | unitarias, integración y prueba de trigger |
| RN-05 Asignar valida especialidad, disponibilidad y carga | `reglas_asignacion.js` con bloqueo de filas | unitarias, integración y concurrencia |
| RN-06 Plazos calculados en el backend | `plazos.js`; el frontend solo muestra | unitarias `plazos`, integración `dashboard` |
| RN-07 Toda transición genera auditoría | Inserción en `historial_estados` dentro de la misma transacción | integración `solicitudes`, `e2e` |
| RN-08 Validar existencia, estado y coherencia transaccional | Transacciones con `SELECT … FOR UPDATE` | pruebas de concurrencia |

### Máquina de estados

| Desde | Hacia | Quién |
| --- | --- | --- |
| registrada | aprobada, cancelada | coordinador, administrador |
| aprobada | asignada (solo mediante `/asignaciones`), cancelada | coordinador, administrador |
| asignada | en proceso, cancelada | técnico asignado; cancelar: coordinador |
| en proceso | pendiente de información, resuelta | técnico asignado |
| pendiente de información | en proceso | técnico asignado |
| resuelta | cerrada, en proceso | coordinador o cliente dueño |
| cerrada | en proceso (reapertura con comentario) | coordinador, administrador |
| cancelada | — (estado final) | — |

Comentario obligatorio al cancelar, pedir información y reabrir; resolución obligatoria al marcar como resuelta.

### Asignación y carga

Un técnico es elegible si su especialidad coincide con la de la categoría, está disponible y tiene cupo. La carga actual cuenta las asignaciones vigentes cuyas solicitudes están en asignada, en proceso o pendiente de información. Al asignar se bloquea primero la solicitud y después la fila del técnico, de modo que dos coordinadores no pueden sobrepasar la carga máxima.

### Plazos

`fecha_limite = creada_en + plazo_horas` de la prioridad. Estados calculados: `en_plazo`, `proxima_a_vencer` (restan menos horas que `horas_alerta_vencimiento`, por defecto 6), `vencida`, `cumplido`, `incumplido` y `no_aplica`. Reabrir no extiende el plazo original.

## 5. Seguridad

- Contraseñas con bcrypt (costo 10 en desarrollo y 12 recomendado en producción); mínimo 8 caracteres con letras y números.
- JWT HS256 con `jti`; el cierre de sesión guarda el `jti` en `tokens_revocados`, por lo que el token deja de ser válido aunque no haya expirado.
- Respuesta idéntica para correos existentes e inexistentes en recuperación de contraseña; el token de recuperación vive 30 minutos, es de un solo uso y solo se devuelve en la respuesta si `MOSTRAR_TOKEN_RECUPERACION=true` (desarrollo).
- Autorización por rol en cada ruta (`autorizar`) y por alcance en cada consulta; las pruebas recorren una matriz de rutas por rol.
- Límite de intentos en login y recuperación (`429`).
- Cabeceras de `helmet`, CORS restringido a `CORS_ORIGIN`, cuerpo JSON máximo de 100 KB, sin cabecera `X-Powered-By`.
- Adjuntos: máximo 5 por solicitud y 5 MB, solo PNG, JPG y PDF verificados por firma, almacenados con nombre aleatorio fuera de la carpeta pública.
- Los errores no exponen trazas ni consultas SQL; los nombres de restricciones se traducen a mensajes comprensibles.
- Configuración separada por ambiente en `.env.development`, `.env.test` y `.env.production`; ningún secreto está en el repositorio.

## 6. Notificaciones en tiempo real (SSE)

Se eligió Server-Sent Events porque el flujo es unidireccional (servidor a cliente), funciona sobre HTTP estándar y el navegador reconecta solo. `EventSource` no permite cabeceras, por lo que el cliente pide primero un ticket de uso único y 60 segundos (`POST /api/notificaciones/ticket`, con el JWT en la cabecera) y abre `GET /api/notificaciones/stream?ticket=…`. Así el JWT de sesión nunca viaja en la URL.

El canal emite el evento `notificacion` con la notificación ya persistida y un latido cada 25 segundos. Un usuario con varias pestañas las recibe todas; cada usuario recibe solo sus eventos. Una tarea programada cada 5 minutos crea avisos de vencimiento una sola vez por solicitud. En el frontend, la campana, el panel de indicadores, los listados y el detalle se actualizan al llegar un evento.

## 7. Contrato de la API

Documentación interactiva: `/api/docs`. Especificación: `/api/docs.json`. Códigos usados: 200, 201, 204, 400 (datos inválidos), 401, 403, 404, 409 (conflicto de estado, duplicado o dependencia), 413, 415, 422 (regla de negocio) y 429. Formato de error:

```json
{ "error": { "codigo": "VALIDACION", "mensaje": "Los datos enviados no son válidos", "detalles": [{ "campo": "descripcion", "mensaje": "Debe tener al menos 10 caracteres" }] } }
```

| Método | Ruta | Descripción | Acceso |
| --- | --- | --- | --- |
| GET | `/api/salud` | Verificar que el servicio está activo | Pública |
| POST | `/api/auth/login` | Iniciar sesión | Pública |
| POST | `/api/auth/logout` | Cerrar sesión | JWT |
| GET | `/api/auth/perfil` | Consultar mi perfil | JWT |
| PATCH | `/api/auth/perfil` | Actualizar mi nombre | JWT |
| POST | `/api/auth/cambiar-password` | Cambiar mi contraseña | JWT |
| POST | `/api/auth/recuperar` | Solicitar restablecimiento de contraseña | Pública |
| POST | `/api/auth/restablecer` | Restablecer la contraseña con un token | Pública |
| GET | `/api/usuarios` | Listar usuarios | JWT |
| POST | `/api/usuarios` | Crear usuario interno (administrador o coordinador) | JWT |
| GET | `/api/usuarios/{id}` | Consultar usuario | JWT |
| PATCH | `/api/usuarios/{id}` | Actualizar usuario | JWT |
| DELETE | `/api/usuarios/{id}` | Eliminar usuario | JWT |
| POST | `/api/usuarios/{id}/password` | Restablecer la contraseña de un usuario | JWT |
| GET | `/api/clientes` | Listar clientes | JWT |
| POST | `/api/clientes` | Registrar cliente | JWT |
| GET | `/api/clientes/{id}` | Consultar cliente | JWT |
| PUT | `/api/clientes/{id}` | Actualizar cliente | JWT |
| DELETE | `/api/clientes/{id}` | Eliminar cliente | JWT |
| GET | `/api/clientes/{id}/sedes` | Listar sedes de un cliente | JWT |
| POST | `/api/clientes/{id}/sedes` | Crear sede | JWT |
| PUT | `/api/clientes/{id}/sedes/{sedeId}` | Actualizar sede | JWT |
| DELETE | `/api/clientes/{id}/sedes/{sedeId}` | Eliminar sede | JWT |
| GET | `/api/tecnicos` | Listar técnicos con su carga actual | JWT |
| POST | `/api/tecnicos` | Registrar técnico | JWT |
| GET | `/api/tecnicos/{id}` | Consultar técnico | JWT |
| PUT | `/api/tecnicos/{id}` | Actualizar técnico | JWT |
| DELETE | `/api/tecnicos/{id}` | Eliminar técnico | JWT |
| GET | `/api/especialidades` | Listar especialidades | JWT |
| POST | `/api/especialidades` | Crear la especialidad | JWT |
| GET | `/api/especialidades/{id}` | Consultar la especialidad | JWT |
| PUT | `/api/especialidades/{id}` | Actualizar la especialidad | JWT |
| DELETE | `/api/especialidades/{id}` | Eliminar la especialidad | JWT |
| GET | `/api/categorias` | Listar categorías | JWT |
| POST | `/api/categorias` | Crear la categoría de servicio | JWT |
| GET | `/api/categorias/{id}` | Consultar la categoría de servicio | JWT |
| PUT | `/api/categorias/{id}` | Actualizar la categoría de servicio | JWT |
| DELETE | `/api/categorias/{id}` | Eliminar la categoría de servicio | JWT |
| GET | `/api/prioridades` | Listar prioridades | JWT |
| POST | `/api/prioridades` | Crear la prioridad | JWT |
| GET | `/api/prioridades/{id}` | Consultar la prioridad | JWT |
| PUT | `/api/prioridades/{id}` | Actualizar la prioridad | JWT |
| DELETE | `/api/prioridades/{id}` | Eliminar la prioridad | JWT |
| GET | `/api/estados` | Listar estados del ciclo de vida | JWT |
| GET | `/api/parametros` | Listar parámetros operativos | JWT |
| PUT | `/api/parametros/{clave}` | Actualizar un parámetro operativo | JWT |
| GET | `/api/solicitudes` | Listado paginado y filtrado de solicitudes | JWT |
| POST | `/api/solicitudes` | Registrar solicitud | JWT |
| GET | `/api/solicitudes/{id}` | Consultar detalle de una solicitud | JWT |
| PATCH | `/api/solicitudes/{id}/estado` | Cambiar el estado de una solicitud | JWT |
| GET | `/api/solicitudes/{id}/historial` | Consultar la auditoría de una solicitud | JWT |
| GET | `/api/solicitudes/{id}/asignaciones` | Listar asignaciones de una solicitud | JWT |
| POST | `/api/solicitudes/{id}/asignaciones` | Asignar o reasignar un técnico | JWT |
| GET | `/api/solicitudes/{id}/tecnicos-elegibles` | Técnicos que pueden atender la solicitud | JWT |
| GET | `/api/solicitudes/{id}/comentarios` | Listar comentarios de una solicitud | JWT |
| POST | `/api/solicitudes/{id}/comentarios` | Agregar un comentario | JWT |
| GET | `/api/solicitudes/{id}/adjuntos` | Listar adjuntos | JWT |
| POST | `/api/solicitudes/{id}/adjuntos` | Subir un adjunto | JWT |
| GET | `/api/adjuntos/{id}/descargar` | Descargar un adjunto | JWT |
| GET | `/api/notificaciones` | Listar mis notificaciones | JWT |
| PATCH | `/api/notificaciones/{id}/leida` | Marcar una notificación como leída | JWT |
| POST | `/api/notificaciones/leer-todas` | Marcar todas como leídas | JWT |
| POST | `/api/notificaciones/ticket` | Obtener un ticket de un minuto para abrir el canal en tiempo real | JWT |
| GET | `/api/notificaciones/stream` | Canal Server-Sent Events de notificaciones | Pública |
| GET | `/api/dashboard/indicadores` | Obtener indicadores calculados desde la base de datos | JWT |
| GET | `/api/dashboard/reporte.csv` | Descargar el detalle de solicitudes en CSV | JWT |

## 8. Frontend

| Carpeta | Contenido |
| --- | --- |
| `src/paginas` | Pantallas: acceso, panel, solicitudes, detalle, administración, catálogos y cuenta |
| `src/componentes` | Elementos reutilizables: estados de carga/error/vacío, modal, paginación, campos accesibles, disposición y rutas protegidas |
| `src/contexto` | Sesión (token en `sessionStorage`) y notificaciones con SSE |
| `src/hooks` | `useConsulta` (carga, error y recarga) y `useRetardo` (búsqueda diferida) |
| `src/servicios` | Cliente HTTP con JWT y manejo de sesión expirada, y canal de tiempo real |
| `src/utils` | Validaciones de formularios y formato de fechas y plazos |

Las rutas privadas usan `RutaProtegida` con la lista de roles permitidos; el menú se arma según el rol. Todas las pantallas de datos muestran cargando, error con botón de reintento y ausencia de datos. El diseño es responsivo: en pantallas de hasta 760 px el menú pasa a ser un panel lateral y las tablas se convierten en tarjetas.

## 9. Datos de prueba

`npm run seed` crea 2 usuarios internos, 5 técnicos, 3 clientes con sus sedes y 25 solicitudes en todos los estados con historial, asignaciones y notificaciones coherentes (incluye solicitudes vencidas y próximas a vencer para ver el panel con información real).

## 10. Limitaciones conocidas

- Los adjuntos se guardan en disco local; en un hosting con disco efímero se necesita un volumen persistente o un almacenamiento de objetos.
- El canal SSE mantiene las conexiones en memoria del proceso; con varias instancias del backend se requeriría un bus compartido (por ejemplo, `LISTEN/NOTIFY` de PostgreSQL).
- El envío real de correos de recuperación no está integrado: en desarrollo el token se muestra en pantalla; en producción debe conectarse un proveedor de correo.
