const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });
const refRespuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });
const json = (esquema, ejemplo) => ({ "application/json": ejemplo === undefined ? { schema: esquema } : { schema: esquema, example: ejemplo } });
const ok = (descripcion, esquema, ejemplo) => ({ description: descripcion, content: json(esquema, ejemplo) });
const sinContenido = { description: "Operación realizada, sin contenido en la respuesta" };

const idRuta = (nombre = "id", descripcion = "Identificador numérico") => ({
    name: nombre,
    in: "path",
    required: true,
    description: descripcion,
    schema: { type: "integer", minimum: 1 },
});

const consulta = (nombre, esquema, descripcion) => ({ name: nombre, in: "query", required: false, description: descripcion, schema: esquema });

const paginacionParametros = [
    consulta("page", { type: "integer", minimum: 1, default: 1 }, "Número de página"),
    consulta("limit", { type: "integer", minimum: 1, maximum: 50, default: 10 }, "Registros por página"),
];

const listaPaginada = (nombre) => ({
    type: "object",
    properties: { datos: { type: "array", items: ref(nombre) }, paginacion: ref("Paginacion") },
});

const errorBase = ["401", "500"];

function operacion({ resumen, descripcion, tag, publica = false, parametros, cuerpo, ejemploCuerpo, exito, errores = [], roles }) {
    const respuestas = { ...exito };
    for (const codigo of [...(publica ? [] : errorBase), ...errores, "500"]) {
        respuestas[codigo] = refRespuesta(`Error${codigo}`);
    }
    const salida = {
        tags: [tag],
        summary: resumen,
        description: roles ? `${descripcion ?? resumen}\n\nRoles permitidos: ${roles}.` : descripcion ?? resumen,
        responses: respuestas,
    };
    if (!publica) salida.security = [{ bearerAuth: [] }];
    if (parametros) salida.parameters = parametros;
    if (cuerpo) {
        salida.requestBody = {
            required: true,
            content: json(cuerpo, ejemploCuerpo),
        };
    }
    return salida;
}

const crud = ({ tag, ruta, esquema, esquemaNuevo, esquemaCambios, ejemploNuevo, singular, roles, filtros = [], escribir = "administrador", leer }) => ({
    [`/api/${ruta}`]: {
        get: operacion({
            resumen: `Listar ${tag.toLowerCase()}`,
            tag,
            parametros: filtros,
            exito: { 200: ok("Listado", { type: "array", items: ref(esquema) }) },
            errores: [...(leer ? ["403"] : [])],
            roles: leer ?? "todos los roles autenticados",
        }),
        post: operacion({
            resumen: `Crear ${singular}`,
            tag,
            cuerpo: ref(esquemaNuevo),
            ejemploCuerpo: ejemploNuevo,
            exito: { 201: ok("Creado", ref(esquema)) },
            errores: ["400", "403", "409", "422"],
            roles: escribir,
        }),
    },
    [`/api/${ruta}/{id}`]: {
        get: operacion({
            resumen: `Consultar ${singular}`,
            tag,
            parametros: [idRuta()],
            exito: { 200: ok("Detalle", ref(esquema)) },
            errores: ["400", "404"],
            roles: leer ?? "todos los roles autenticados",
        }),
        put: operacion({
            resumen: `Actualizar ${singular}`,
            tag,
            parametros: [idRuta()],
            cuerpo: ref(esquemaCambios),
            exito: { 200: ok("Actualizado", ref(esquema)) },
            errores: ["400", "403", "404", "409", "422"],
            roles: escribir,
        }),
        delete: operacion({
            resumen: `Eliminar ${singular}`,
            descripcion: `Elimina ${singular} solo si no tiene registros relacionados. Si está en uso responde 409 y conviene desactivarlo.`,
            tag,
            parametros: [idRuta()],
            exito: { 204: sinContenido },
            errores: ["400", "403", "404", "409"],
            roles: escribir,
        }),
    },
});

const ejemploSolicitud = {
    id: 12,
    codigo: "SOL-2026-0012",
    descripcion: "Falla en tablero eléctrico de quirófano",
    equipo_afectado: "Tablero TB-02",
    estado: "en proceso",
    prioridad: "alta",
    categoria: "Mantenimiento eléctrico",
    especialidad: "Electricidad",
    cliente: "Clínica Guayas S.A.",
    sede: "Matriz Centro",
    tecnico: "Luis Técnico",
    fecha_limite: "2026-12-06T14:00:00.000Z",
    resolucion: null,
    plazo: { estado: "en_plazo", fecha_limite: "2026-12-06T14:00:00.000Z", horas_restantes: 18.5 },
};

export const especificacion = {
    openapi: "3.0.3",
    info: {
        title: "ServiGest Ecuador API",
        version: "1.0.0",
        description:
            "API REST de la plataforma de gestión de solicitudes de servicios técnicos de ServiGest Ecuador.\n\n" +
            "Autenticación: JWT en el encabezado `Authorization: Bearer <token>`. Obtén el token con `POST /api/auth/login`.\n\n" +
            "Códigos de error: 400 datos inválidos, 401 sin sesión, 403 sin permiso, 404 no existe, 409 conflicto con el estado actual, " +
            "422 regla de negocio incumplida, 429 demasiados intentos, 500 error interno.\n\n" +
            "Las listas paginadas aceptan `page` y `limit` y responden `{ datos, paginacion }`.",
    },
    servers: [{ url: "/", description: "Servidor actual" }],
    tags: [
        { name: "Autenticación" },
        { name: "Usuarios" },
        { name: "Clientes" },
        { name: "Técnicos" },
        { name: "Especialidades" },
        { name: "Categorías" },
        { name: "Prioridades" },
        { name: "Parámetros" },
        { name: "Solicitudes" },
        { name: "Asignaciones" },
        { name: "Adjuntos" },
        { name: "Notificaciones" },
        { name: "Dashboard" },
    ],
    paths: {
        "/api/salud": {
            get: operacion({ resumen: "Verificar que el servicio está activo", tag: "Autenticación", publica: true, exito: { 200: ok("Servicio activo", { type: "object", properties: { estado: { type: "string" } } }, { estado: "ok" }) } }),
        },
        "/api/auth/login": {
            post: operacion({
                resumen: "Iniciar sesión",
                tag: "Autenticación",
                publica: true,
                cuerpo: ref("LoginSolicitud"),
                ejemploCuerpo: { email: "coordinador@servigest.ec", password: "Servigest2026*" },
                exito: {
                    200: ok("Sesión iniciada", ref("Sesion"), {
                        token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                        expira_en: "2026-12-05T23:00:00.000Z",
                        usuario: { id: 2, nombre: "Carla Coordinadora", email: "coordinador@servigest.ec", rol: "coordinador", cliente_id: null, tecnico_id: null },
                    }),
                },
                errores: ["400", "403", "429"],
            }),
        },
        "/api/auth/logout": {
            post: operacion({ resumen: "Cerrar sesión", descripcion: "Revoca el token actual; deja de ser válido aunque no haya expirado.", tag: "Autenticación", exito: { 204: sinContenido } }),
        },
        "/api/auth/perfil": {
            get: operacion({ resumen: "Consultar mi perfil", tag: "Autenticación", exito: { 200: ok("Perfil", ref("Usuario")) } }),
            patch: operacion({ resumen: "Actualizar mi nombre", tag: "Autenticación", cuerpo: { type: "object", required: ["nombre"], properties: { nombre: { type: "string", minLength: 3, maxLength: 100 } } }, exito: { 200: ok("Perfil actualizado", ref("Usuario")) }, errores: ["400"] }),
        },
        "/api/auth/cambiar-password": {
            post: operacion({
                resumen: "Cambiar mi contraseña",
                tag: "Autenticación",
                cuerpo: ref("CambioPassword"),
                ejemploCuerpo: { password_actual: "Servigest2026*", password_nueva: "NuevaClave2027" },
                exito: { 204: sinContenido },
                errores: ["400", "422"],
            }),
        },
        "/api/auth/recuperar": {
            post: operacion({
                resumen: "Solicitar restablecimiento de contraseña",
                descripcion: "Siempre responde 200 para no revelar si el correo existe. En ambientes de desarrollo devuelve además `token_recuperacion`.",
                tag: "Autenticación",
                publica: true,
                cuerpo: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } },
                ejemploCuerpo: { email: "luis@servigest.ec" },
                exito: { 200: ok("Solicitud registrada", { type: "object", properties: { mensaje: { type: "string" }, token_recuperacion: { type: "string" } } }) },
                errores: ["400", "429"],
            }),
        },
        "/api/auth/restablecer": {
            post: operacion({
                resumen: "Restablecer la contraseña con un token",
                tag: "Autenticación",
                publica: true,
                cuerpo: { type: "object", required: ["token", "password_nueva"], properties: { token: { type: "string" }, password_nueva: { type: "string", minLength: 8 } } },
                exito: { 200: ok("Contraseña actualizada", { type: "object", properties: { mensaje: { type: "string" } } }) },
                errores: ["400", "429"],
            }),
        },
        "/api/usuarios": {
            get: operacion({
                resumen: "Listar usuarios",
                tag: "Usuarios",
                parametros: [...paginacionParametros, consulta("q", { type: "string" }, "Busca por nombre o correo"), consulta("rol", { type: "string", enum: ["administrador", "coordinador", "tecnico", "cliente"] }, "Filtra por rol"), consulta("activo", { type: "boolean" }, "Filtra por vigencia")],
                exito: { 200: ok("Usuarios", listaPaginada("Usuario")) },
                errores: ["400", "403"],
                roles: "administrador",
            }),
            post: operacion({
                resumen: "Crear usuario interno (administrador o coordinador)",
                tag: "Usuarios",
                cuerpo: ref("UsuarioNuevo"),
                ejemploCuerpo: { nombre: "Marcos Coordinador", email: "marcos@servigest.ec", password: "Servigest2026*", rol: "coordinador" },
                exito: { 201: ok("Creado", ref("Usuario")) },
                errores: ["400", "403", "409"],
                roles: "administrador",
            }),
        },
        "/api/usuarios/{id}": {
            get: operacion({ resumen: "Consultar usuario", tag: "Usuarios", parametros: [idRuta()], exito: { 200: ok("Usuario", ref("Usuario")) }, errores: ["400", "403", "404"], roles: "administrador" }),
            patch: operacion({
                resumen: "Actualizar usuario",
                descripcion: "No permite desactivar la propia cuenta ni dejar al sistema sin administradores activos.",
                tag: "Usuarios",
                parametros: [idRuta()],
                cuerpo: ref("UsuarioCambios"),
                exito: { 200: ok("Actualizado", ref("Usuario")) },
                errores: ["400", "403", "404", "409"],
                roles: "administrador",
            }),
            delete: operacion({ resumen: "Eliminar usuario", tag: "Usuarios", parametros: [idRuta()], exito: { 204: sinContenido }, errores: ["400", "403", "404", "409"], roles: "administrador" }),
        },
        "/api/usuarios/{id}/password": {
            post: operacion({
                resumen: "Restablecer la contraseña de un usuario",
                descripcion: "Restablecimiento controlado por el administrador.",
                tag: "Usuarios",
                parametros: [idRuta()],
                cuerpo: { type: "object", required: ["password"], properties: { password: { type: "string", minLength: 8 } } },
                exito: { 204: sinContenido },
                errores: ["400", "403", "404"],
                roles: "administrador",
            }),
        },
        "/api/clientes": {
            get: operacion({
                resumen: "Listar clientes",
                tag: "Clientes",
                parametros: [...paginacionParametros, consulta("q", { type: "string" }, "Busca por razón social, RUC o correo"), consulta("activo", { type: "boolean" }, "Filtra por vigencia")],
                exito: { 200: ok("Clientes", listaPaginada("Cliente")) },
                errores: ["400", "403"],
                roles: "administrador, coordinador",
            }),
            post: operacion({
                resumen: "Registrar cliente",
                descripcion: "Crea el cliente, su usuario de acceso y opcionalmente su sede principal.",
                tag: "Clientes",
                cuerpo: ref("ClienteNuevo"),
                ejemploCuerpo: { razon_social: "Hotel Malecón S.A.", ruc: "0990011223001", telefono: "042111222", email: "contacto@hotelmalecon.ec", password: "Servigest2026*", sede_principal: { nombre: "Hotel Principal", direccion: "Malecón 2000, Guayaquil" } },
                exito: { 201: ok("Creado", ref("Cliente")) },
                errores: ["400", "403", "409"],
                roles: "administrador",
            }),
        },
        "/api/clientes/{id}": {
            get: operacion({ resumen: "Consultar cliente", tag: "Clientes", parametros: [idRuta()], exito: { 200: ok("Cliente", ref("Cliente")) }, errores: ["400", "403", "404"], roles: "administrador, coordinador" }),
            put: operacion({ resumen: "Actualizar cliente", tag: "Clientes", parametros: [idRuta()], cuerpo: ref("ClienteCambios"), exito: { 200: ok("Actualizado", ref("Cliente")) }, errores: ["400", "403", "404", "409"], roles: "administrador" }),
            delete: operacion({ resumen: "Eliminar cliente", descripcion: "Solo si no tiene solicitudes registradas.", tag: "Clientes", parametros: [idRuta()], exito: { 204: sinContenido }, errores: ["400", "403", "404", "409"], roles: "administrador" }),
        },
        "/api/clientes/{id}/sedes": {
            get: operacion({ resumen: "Listar sedes de un cliente", descripcion: "Un cliente solo puede consultar sus propias sedes.", tag: "Clientes", parametros: [idRuta(), consulta("activa", { type: "boolean" }, "Filtra por vigencia")], exito: { 200: ok("Sedes", { type: "array", items: ref("Sede") }) }, errores: ["400", "403", "404"], roles: "administrador, coordinador, cliente (solo las propias)" }),
            post: operacion({ resumen: "Crear sede", tag: "Clientes", parametros: [idRuta()], cuerpo: ref("SedeNueva"), ejemploCuerpo: { nombre: "Sucursal Sur", direccion: "Av. Quito 500, Guayaquil" }, exito: { 201: ok("Creada", ref("Sede")) }, errores: ["400", "403", "404", "409"], roles: "administrador" }),
        },
        "/api/clientes/{id}/sedes/{sedeId}": {
            put: operacion({ resumen: "Actualizar sede", tag: "Clientes", parametros: [idRuta(), idRuta("sedeId")], cuerpo: ref("SedeNueva"), exito: { 200: ok("Actualizada", ref("Sede")) }, errores: ["400", "403", "404", "409"], roles: "administrador" }),
            delete: operacion({ resumen: "Eliminar sede", descripcion: "Solo si no tiene solicitudes.", tag: "Clientes", parametros: [idRuta(), idRuta("sedeId")], exito: { 204: sinContenido }, errores: ["400", "403", "404", "409"], roles: "administrador" }),
        },
        "/api/tecnicos": {
            get: operacion({
                resumen: "Listar técnicos con su carga actual",
                tag: "Técnicos",
                parametros: [...paginacionParametros, consulta("q", { type: "string" }, "Busca por nombre o correo"), consulta("especialidad_id", { type: "integer" }, "Filtra por especialidad"), consulta("disponible", { type: "boolean" }, "Filtra por disponibilidad"), consulta("activo", { type: "boolean" }, "Filtra por vigencia")],
                exito: { 200: ok("Técnicos", listaPaginada("Tecnico")) },
                errores: ["400", "403"],
                roles: "administrador, coordinador",
            }),
            post: operacion({
                resumen: "Registrar técnico",
                tag: "Técnicos",
                cuerpo: ref("TecnicoNuevo"),
                ejemploCuerpo: { nombre: "Sofía Andrade", email: "sofia@servigest.ec", password: "Servigest2026*", especialidad_id: 2, carga_maxima: 4 },
                exito: { 201: ok("Creado", ref("Tecnico")) },
                errores: ["400", "403", "409", "422"],
                roles: "administrador",
            }),
        },
        "/api/tecnicos/{id}": {
            get: operacion({ resumen: "Consultar técnico", tag: "Técnicos", parametros: [idRuta()], exito: { 200: ok("Técnico", ref("Tecnico")) }, errores: ["400", "403", "404"], roles: "administrador, coordinador" }),
            put: operacion({ resumen: "Actualizar técnico", descripcion: "No permite desactivarlo ni cambiar su especialidad mientras tenga solicitudes en curso.", tag: "Técnicos", parametros: [idRuta()], cuerpo: ref("TecnicoCambios"), exito: { 200: ok("Actualizado", ref("Tecnico")) }, errores: ["400", "403", "404", "409", "422"], roles: "administrador" }),
            delete: operacion({ resumen: "Eliminar técnico", descripcion: "Solo si nunca tuvo asignaciones.", tag: "Técnicos", parametros: [idRuta()], exito: { 204: sinContenido }, errores: ["400", "403", "404", "409"], roles: "administrador" }),
        },
        ...crud({ tag: "Especialidades", ruta: "especialidades", esquema: "Especialidad", esquemaNuevo: "EspecialidadNueva", esquemaCambios: "EspecialidadNueva", ejemploNuevo: { nombre: "Seguridad electrónica" }, singular: "la especialidad", filtros: [consulta("activa", { type: "boolean" }, "Filtra por vigencia")] }),
        ...crud({ tag: "Categorías", ruta: "categorias", esquema: "Categoria", esquemaNuevo: "CategoriaNueva", esquemaCambios: "CategoriaNueva", ejemploNuevo: { nombre: "Instalación de cámaras", especialidad_id: 2 }, singular: "la categoría de servicio", filtros: [consulta("activa", { type: "boolean" }, "Filtra por vigencia"), consulta("especialidad_id", { type: "integer" }, "Filtra por especialidad")] }),
        ...crud({ tag: "Prioridades", ruta: "prioridades", esquema: "Prioridad", esquemaNuevo: "PrioridadNueva", esquemaCambios: "PrioridadNueva", ejemploNuevo: { nombre: "urgente", plazo_horas: 4 }, singular: "la prioridad", filtros: [consulta("activa", { type: "boolean" }, "Filtra por vigencia")] }),
        "/api/estados": {
            get: operacion({ resumen: "Listar estados del ciclo de vida", tag: "Solicitudes", exito: { 200: ok("Estados", { type: "array", items: { type: "object", properties: { id: { type: "integer" }, nombre: { type: "string" }, es_final: { type: "boolean" } } } }) } }),
        },
        "/api/parametros": {
            get: operacion({ resumen: "Listar parámetros operativos", tag: "Parámetros", exito: { 200: ok("Parámetros", { type: "array", items: ref("Parametro") }) }, errores: ["403"], roles: "administrador, coordinador" }),
        },
        "/api/parametros/{clave}": {
            put: operacion({
                resumen: "Actualizar un parámetro operativo",
                tag: "Parámetros",
                parametros: [{ name: "clave", in: "path", required: true, schema: { type: "string" }, description: "Clave del parámetro, por ejemplo horas_alerta_vencimiento" }],
                cuerpo: { type: "object", required: ["valor"], properties: { valor: { type: "integer", minimum: 1 } } },
                ejemploCuerpo: { valor: 8 },
                exito: { 200: ok("Actualizado", ref("Parametro")) },
                errores: ["400", "403", "404"],
                roles: "administrador",
            }),
        },
        "/api/solicitudes": {
            get: operacion({
                resumen: "Listado paginado y filtrado de solicitudes",
                descripcion: "El cliente solo ve las solicitudes de su organización y el técnico solo las asignadas a su cargo.",
                tag: "Solicitudes",
                parametros: [
                    ...paginacionParametros,
                    consulta("estado", { type: "string", enum: ["registrada", "aprobada", "asignada", "en proceso", "pendiente de información", "resuelta", "cerrada", "cancelada"] }, "Filtra por estado"),
                    consulta("prioridad_id", { type: "integer" }, "Filtra por prioridad"),
                    consulta("categoria_id", { type: "integer" }, "Filtra por categoría"),
                    consulta("cliente_id", { type: "integer" }, "Filtra por cliente"),
                    consulta("tecnico_id", { type: "integer" }, "Filtra por técnico asignado"),
                    consulta("desde", { type: "string", format: "date" }, "Fecha de registro desde (AAAA-MM-DD)"),
                    consulta("hasta", { type: "string", format: "date" }, "Fecha de registro hasta (AAAA-MM-DD)"),
                    consulta("q", { type: "string" }, "Busca en código, descripción, equipo y cliente"),
                    consulta("plazo", { type: "string", enum: ["vencida", "proxima_a_vencer", "en_plazo"] }, "Filtra por situación del plazo de atención"),
                    consulta("orden", { type: "string", enum: ["creada_en", "fecha_limite", "prioridad", "codigo"] }, "Campo de orden"),
                    consulta("sentido", { type: "string", enum: ["asc", "desc"] }, "Sentido del orden"),
                ],
                exito: { 200: ok("Solicitudes", listaPaginada("Solicitud")) },
                errores: ["400"],
            }),
            post: operacion({
                resumen: "Registrar solicitud",
                descripcion: "El cliente registra para su organización; el administrador debe indicar `cliente_id`. La fecha límite se calcula en el servidor según la prioridad.",
                tag: "Solicitudes",
                cuerpo: ref("SolicitudNueva"),
                ejemploCuerpo: { categoria_id: 1, prioridad_id: 3, sede_id: 1, descripcion: "Falla en tablero eléctrico de quirófano", equipo_afectado: "Tablero TB-02" },
                exito: { 201: ok("Solicitud registrada", ref("Solicitud"), ejemploSolicitud) },
                errores: ["400", "403", "422"],
                roles: "cliente, administrador",
            }),
        },
        "/api/solicitudes/{id}": {
            get: operacion({ resumen: "Consultar detalle de una solicitud", descripcion: "Incluye el plazo calculado, las acciones permitidas para el usuario actual y si puede asignarse.", tag: "Solicitudes", parametros: [idRuta()], exito: { 200: ok("Detalle", ref("Solicitud"), ejemploSolicitud) }, errores: ["400", "403", "404"] }),
        },
        "/api/solicitudes/{id}/estado": {
            patch: operacion({
                resumen: "Cambiar el estado de una solicitud",
                descripcion:
                    "Aplica la máquina de estados del servidor. Transiciones: registrada→aprobada|cancelada; aprobada→cancelada (la asignación pasa a asignada vía /asignaciones); asignada→en proceso|cancelada; en proceso→pendiente de información|resuelta; pendiente de información→en proceso; resuelta→cerrada|en proceso; cerrada→en proceso (reapertura con motivo). " +
                    "Resolver requiere `resolucion` (RN-01); cancelar, pedir información y reabrir requieren `comentario`. Cada cambio queda en el historial inalterable.",
                tag: "Solicitudes",
                parametros: [idRuta()],
                cuerpo: ref("CambioEstado"),
                ejemploCuerpo: { estado: "resuelta", comentario: "Se reemplazó el breaker", resolucion: "Cambio de breaker principal y prueba de carga" },
                exito: { 200: ok("Estado actualizado, devuelve la solicitud", ref("Solicitud")) },
                errores: ["400", "403", "404", "409", "422"],
            }),
        },
        "/api/solicitudes/{id}/historial": {
            get: operacion({ resumen: "Consultar la auditoría de una solicitud", tag: "Solicitudes", parametros: [idRuta()], exito: { 200: ok("Historial cronológico", { type: "array", items: ref("Historial") }) }, errores: ["400", "403", "404"] }),
        },
        "/api/solicitudes/{id}/asignaciones": {
            get: operacion({ resumen: "Listar asignaciones de una solicitud", tag: "Asignaciones", parametros: [idRuta()], exito: { 200: ok("Asignaciones", { type: "array", items: ref("Asignacion") }) }, errores: ["400", "403", "404"], roles: "administrador, coordinador" }),
            post: operacion({
                resumen: "Asignar o reasignar un técnico",
                descripcion: "Valida estado de la solicitud, vigencia y disponibilidad del técnico, coincidencia de especialidad y carga máxima. Requiere justificación. Si ya había técnico, lo reemplaza y notifica a ambos.",
                tag: "Asignaciones",
                parametros: [idRuta()],
                cuerpo: ref("AsignacionNueva"),
                ejemploCuerpo: { tecnico_id: 1, justificacion: "Especialidad eléctrica y baja carga actual" },
                exito: { 201: ok("Asignación creada", ref("Asignacion")) },
                errores: ["400", "403", "404", "409", "422"],
                roles: "administrador, coordinador",
            }),
        },
        "/api/solicitudes/{id}/tecnicos-elegibles": {
            get: operacion({ resumen: "Técnicos que pueden atender la solicitud", descripcion: "Activos, disponibles y con la especialidad requerida, ordenados por menor carga.", tag: "Asignaciones", parametros: [idRuta()], exito: { 200: ok("Técnicos elegibles", { type: "array", items: { type: "object", properties: { id: { type: "integer" }, nombre: { type: "string" }, especialidad: { type: "string" }, carga_actual: { type: "integer" }, carga_maxima: { type: "integer" }, es_actual: { type: "boolean" }, con_cupo: { type: "boolean" } } } }) }, errores: ["400", "403", "404"], roles: "administrador, coordinador" }),
        },
        "/api/solicitudes/{id}/comentarios": {
            get: operacion({ resumen: "Listar comentarios de una solicitud", tag: "Solicitudes", parametros: [idRuta()], exito: { 200: ok("Comentarios", { type: "array", items: ref("Comentario") }) }, errores: ["400", "403", "404"] }),
            post: operacion({ resumen: "Agregar un comentario", descripcion: "Permite al cliente responder una solicitud de información.", tag: "Solicitudes", parametros: [idRuta()], cuerpo: { type: "object", required: ["texto"], properties: { texto: { type: "string", minLength: 2, maxLength: 1000 } } }, ejemploCuerpo: { texto: "El equipo empezó a fallar desde el lunes." }, exito: { 201: ok("Comentario creado", ref("Comentario")) }, errores: ["400", "403", "404", "409"] }),
        },
        "/api/solicitudes/{id}/adjuntos": {
            get: operacion({ resumen: "Listar adjuntos", tag: "Adjuntos", parametros: [idRuta()], exito: { 200: ok("Adjuntos", { type: "array", items: ref("Adjunto") }) }, errores: ["400", "403", "404"] }),
            post: {
                tags: ["Adjuntos"],
                summary: "Subir un adjunto",
                description: "Archivo PNG, JPG, WEBP o PDF. El tipo se valida por el contenido. El tamaño máximo y la cantidad por solicitud dependen de los parámetros operativos.",
                security: [{ bearerAuth: [] }],
                parameters: [idRuta()],
                requestBody: { required: true, content: { "multipart/form-data": { schema: { type: "object", required: ["archivo"], properties: { archivo: { type: "string", format: "binary" } } } } } },
                responses: {
                    201: ok("Adjunto guardado", ref("Adjunto")),
                    ...Object.fromEntries(["400", "401", "403", "404", "409", "413", "415", "500"].map((c) => [c, refRespuesta(`Error${c}`)])),
                },
            },
        },
        "/api/adjuntos/{id}/descargar": {
            get: {
                tags: ["Adjuntos"],
                summary: "Descargar un adjunto",
                security: [{ bearerAuth: [] }],
                parameters: [idRuta()],
                responses: {
                    200: { description: "Archivo", content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } },
                    ...Object.fromEntries(["400", "401", "403", "404", "500"].map((c) => [c, refRespuesta(`Error${c}`)])),
                },
            },
        },
        "/api/notificaciones": {
            get: operacion({ resumen: "Listar mis notificaciones", tag: "Notificaciones", parametros: [...paginacionParametros, consulta("leida", { type: "boolean" }, "Filtra por lectura")], exito: { 200: ok("Notificaciones", { type: "object", properties: { datos: { type: "array", items: ref("Notificacion") }, no_leidas: { type: "integer" }, paginacion: ref("Paginacion") } }) }, errores: ["400"] }),
        },
        "/api/notificaciones/{id}/leida": {
            patch: operacion({ resumen: "Marcar una notificación como leída", tag: "Notificaciones", parametros: [idRuta()], exito: { 200: ok("Notificación", ref("Notificacion")) }, errores: ["400", "404"] }),
        },
        "/api/notificaciones/leer-todas": {
            post: operacion({ resumen: "Marcar todas como leídas", tag: "Notificaciones", exito: { 200: ok("Resultado", { type: "object", properties: { marcadas: { type: "integer" } } }) } }),
        },
        "/api/notificaciones/ticket": {
            post: operacion({ resumen: "Obtener un ticket de un minuto para abrir el canal en tiempo real", descripcion: "EventSource no puede enviar encabezados; el ticket firmado evita poner el token de sesión en la URL.", tag: "Notificaciones", exito: { 200: ok("Ticket", { type: "object", properties: { ticket: { type: "string" }, vigencia_segundos: { type: "integer" } } }) } }),
        },
        "/api/notificaciones/stream": {
            get: {
                tags: ["Notificaciones"],
                summary: "Canal Server-Sent Events de notificaciones",
                description: "Emite el evento `notificacion` con la notificación creada para el usuario. Usar con `EventSource` y el ticket obtenido en `/api/notificaciones/ticket`.",
                parameters: [{ name: "ticket", in: "query", required: true, schema: { type: "string" } }],
                responses: {
                    200: { description: "Flujo text/event-stream", content: { "text/event-stream": { schema: { type: "string" } } } },
                    401: refRespuesta("Error401"),
                    500: refRespuesta("Error500"),
                },
            },
        },
        "/api/dashboard/indicadores": {
            get: operacion({
                resumen: "Obtener indicadores calculados desde la base de datos",
                descripcion: "Por defecto considera los últimos 30 días. El cliente ve solo sus solicitudes y el técnico solo las asignadas a su cargo. Las alertas de vencimiento reflejan el estado actual, sin límite de fechas.",
                tag: "Dashboard",
                parametros: [
                    consulta("desde", { type: "string", format: "date" }, "Registro desde (AAAA-MM-DD)"),
                    consulta("hasta", { type: "string", format: "date" }, "Registro hasta (AAAA-MM-DD)"),
                    consulta("agrupar", { type: "string", enum: ["dia", "semana", "mes"], default: "dia" }, "Agrupación de la evolución temporal"),
                    consulta("prioridad_id", { type: "integer" }, "Filtra por prioridad"),
                    consulta("categoria_id", { type: "integer" }, "Filtra por categoría"),
                    consulta("cliente_id", { type: "integer" }, "Filtra por cliente"),
                    consulta("tecnico_id", { type: "integer" }, "Filtra por técnico"),
                ],
                exito: { 200: ok("Indicadores", ref("Indicadores")) },
                errores: ["400"],
            }),
        },
        "/api/dashboard/reporte.csv": {
            get: {
                tags: ["Dashboard"],
                summary: "Descargar el detalle de solicitudes en CSV",
                description: "Acepta los mismos filtros que los indicadores. Roles permitidos: administrador, coordinador.",
                security: [{ bearerAuth: [] }],
                parameters: [consulta("desde", { type: "string", format: "date" }, "Registro desde"), consulta("hasta", { type: "string", format: "date" }, "Registro hasta")],
                responses: {
                    200: { description: "Archivo CSV", content: { "text/csv": { schema: { type: "string" } } } },
                    ...Object.fromEntries(["400", "401", "403", "500"].map((c) => [c, refRespuesta(`Error${c}`)])),
                },
            },
        },
    },
    components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
        responses: {
            Error400: { description: "Datos inválidos", content: json(ref("Error"), { error: { codigo: "VALIDACION", mensaje: "Los datos enviados no son válidos", detalles: [{ campo: "descripcion", mensaje: "Debe tener al menos 10 caracteres" }] } }) },
            Error401: { description: "Sin sesión válida", content: json(ref("Error"), { error: { codigo: "NO_AUTENTICADO", mensaje: "Debes iniciar sesión para acceder a este recurso" } }) },
            Error403: { description: "Sin permiso", content: json(ref("Error"), { error: { codigo: "ACCESO_DENEGADO", mensaje: "Tu rol no tiene permiso para esta operación" } }) },
            Error404: { description: "No existe", content: json(ref("Error"), { error: { codigo: "SOLICITUD_NO_ENCONTRADA", mensaje: "La solicitud no existe" } }) },
            Error409: { description: "Conflicto con el estado actual", content: json(ref("Error"), { error: { codigo: "TRANSICION_NO_PERMITIDA", mensaje: "No se puede pasar de \"registrada\" a \"cerrada\"" } }) },
            Error413: { description: "Archivo demasiado grande", content: json(ref("Error")) },
            Error415: { description: "Tipo de archivo no permitido", content: json(ref("Error")) },
            Error422: { description: "Regla de negocio incumplida", content: json(ref("Error"), { error: { codigo: "RESOLUCION_REQUERIDA", mensaje: "RN-01: debes documentar la resolución antes de resolver la solicitud" } }) },
            Error429: { description: "Demasiados intentos", content: json(ref("Error")) },
            Error500: { description: "Error interno", content: json(ref("Error"), { error: { codigo: "ERROR_INTERNO", mensaje: "Ocurrió un error inesperado en el servidor" } }) },
        },
        schemas: {
            Error: {
                type: "object",
                properties: {
                    error: {
                        type: "object",
                        properties: {
                            codigo: { type: "string" },
                            mensaje: { type: "string" },
                            detalles: { type: "array", items: { type: "object", properties: { campo: { type: "string" }, mensaje: { type: "string" } } } },
                        },
                    },
                },
            },
            Paginacion: { type: "object", properties: { page: { type: "integer" }, limit: { type: "integer" }, total: { type: "integer" }, paginas: { type: "integer" } } },
            LoginSolicitud: { type: "object", required: ["email", "password"], properties: { email: { type: "string", format: "email" }, password: { type: "string" } } },
            Usuario: { type: "object", properties: { id: { type: "integer" }, nombre: { type: "string" }, email: { type: "string" }, rol: { type: "string", enum: ["administrador", "coordinador", "tecnico", "cliente"] }, activo: { type: "boolean" }, cliente_id: { type: "integer", nullable: true }, tecnico_id: { type: "integer", nullable: true } } },
            Sesion: { type: "object", properties: { token: { type: "string" }, expira_en: { type: "string", format: "date-time" }, usuario: ref("Usuario") } },
            CambioPassword: { type: "object", required: ["password_actual", "password_nueva"], properties: { password_actual: { type: "string" }, password_nueva: { type: "string", minLength: 8, description: "Mínimo 8 caracteres con mayúscula, minúscula y número" } } },
            UsuarioNuevo: { type: "object", required: ["nombre", "email", "password", "rol"], properties: { nombre: { type: "string" }, email: { type: "string", format: "email" }, password: { type: "string" }, rol: { type: "string", enum: ["administrador", "coordinador"] } } },
            UsuarioCambios: { type: "object", properties: { nombre: { type: "string" }, email: { type: "string", format: "email" }, activo: { type: "boolean" }, rol: { type: "string", enum: ["administrador", "coordinador"] } } },
            Cliente: { type: "object", properties: { id: { type: "integer" }, usuario_id: { type: "integer" }, razon_social: { type: "string" }, ruc: { type: "string", pattern: "^[0-9]{13}$" }, telefono: { type: "string", nullable: true }, activo: { type: "boolean" }, email: { type: "string" }, sedes: { type: "integer" }, solicitudes: { type: "integer" } } },
            ClienteNuevo: { type: "object", required: ["razon_social", "ruc", "email", "password"], properties: { razon_social: { type: "string" }, ruc: { type: "string", pattern: "^[0-9]{13}$" }, telefono: { type: "string" }, email: { type: "string", format: "email" }, password: { type: "string" }, sede_principal: ref("SedeNueva") } },
            ClienteCambios: { type: "object", properties: { razon_social: { type: "string" }, ruc: { type: "string" }, telefono: { type: "string" }, email: { type: "string" }, activo: { type: "boolean" } } },
            Sede: { type: "object", properties: { id: { type: "integer" }, cliente_id: { type: "integer" }, nombre: { type: "string" }, direccion: { type: "string" }, activa: { type: "boolean" } } },
            SedeNueva: { type: "object", required: ["nombre", "direccion"], properties: { nombre: { type: "string" }, direccion: { type: "string" }, activa: { type: "boolean" } } },
            Tecnico: { type: "object", properties: { id: { type: "integer" }, usuario_id: { type: "integer" }, nombre: { type: "string" }, email: { type: "string" }, especialidad_id: { type: "integer" }, especialidad: { type: "string" }, disponible: { type: "boolean" }, carga_maxima: { type: "integer" }, carga_actual: { type: "integer" }, activo: { type: "boolean" } } },
            TecnicoNuevo: { type: "object", required: ["nombre", "email", "password", "especialidad_id"], properties: { nombre: { type: "string" }, email: { type: "string", format: "email" }, password: { type: "string" }, especialidad_id: { type: "integer" }, carga_maxima: { type: "integer", minimum: 1, maximum: 50 }, disponible: { type: "boolean" } } },
            TecnicoCambios: { type: "object", properties: { nombre: { type: "string" }, email: { type: "string" }, especialidad_id: { type: "integer" }, carga_maxima: { type: "integer" }, disponible: { type: "boolean" }, activo: { type: "boolean" } } },
            Especialidad: { type: "object", properties: { id: { type: "integer" }, nombre: { type: "string" }, activa: { type: "boolean" }, categorias: { type: "integer" }, tecnicos: { type: "integer" } } },
            EspecialidadNueva: { type: "object", properties: { nombre: { type: "string" }, activa: { type: "boolean" } } },
            Categoria: { type: "object", properties: { id: { type: "integer" }, nombre: { type: "string" }, activa: { type: "boolean" }, especialidad_id: { type: "integer" }, especialidad: { type: "string" } } },
            CategoriaNueva: { type: "object", properties: { nombre: { type: "string" }, especialidad_id: { type: "integer" }, activa: { type: "boolean" } } },
            Prioridad: { type: "object", properties: { id: { type: "integer" }, nombre: { type: "string" }, plazo_horas: { type: "integer" }, activa: { type: "boolean" } } },
            PrioridadNueva: { type: "object", properties: { nombre: { type: "string" }, plazo_horas: { type: "integer", minimum: 1 }, activa: { type: "boolean" } } },
            Parametro: { type: "object", properties: { clave: { type: "string" }, valor: { type: "integer" }, descripcion: { type: "string" }, actualizado_en: { type: "string", format: "date-time" } } },
            Plazo: { type: "object", properties: { estado: { type: "string", enum: ["en_plazo", "proxima_a_vencer", "vencida", "cumplido", "incumplido", "no_aplica"] }, fecha_limite: { type: "string", format: "date-time" }, horas_restantes: { type: "number", nullable: true } } },
            Solicitud: {
                type: "object",
                properties: {
                    id: { type: "integer" },
                    codigo: { type: "string" },
                    descripcion: { type: "string" },
                    equipo_afectado: { type: "string", nullable: true },
                    estado: { type: "string" },
                    prioridad: { type: "string" },
                    categoria: { type: "string" },
                    especialidad: { type: "string" },
                    cliente: { type: "string" },
                    sede: { type: "string" },
                    tecnico: { type: "string", nullable: true },
                    fecha_limite: { type: "string", format: "date-time" },
                    resolucion: { type: "string", nullable: true },
                    resuelta_en: { type: "string", format: "date-time", nullable: true },
                    cerrada_en: { type: "string", format: "date-time", nullable: true },
                    creada_en: { type: "string", format: "date-time" },
                    plazo: ref("Plazo"),
                    acciones_permitidas: { type: "array", items: { type: "object", properties: { estado: { type: "string" }, requiere_comentario: { type: "boolean" }, requiere_resolucion: { type: "boolean" } } } },
                    puede_asignar: { type: "boolean" },
                    total_adjuntos: { type: "integer" },
                },
            },
            SolicitudNueva: { type: "object", required: ["categoria_id", "prioridad_id", "sede_id", "descripcion"], properties: { categoria_id: { type: "integer" }, prioridad_id: { type: "integer" }, sede_id: { type: "integer" }, descripcion: { type: "string", minLength: 10, maxLength: 2000 }, equipo_afectado: { type: "string", maxLength: 120 }, cliente_id: { type: "integer", description: "Solo para el administrador" } } },
            CambioEstado: { type: "object", required: ["estado"], properties: { estado: { type: "string", enum: ["registrada", "aprobada", "asignada", "en proceso", "pendiente de información", "resuelta", "cerrada", "cancelada"] }, comentario: { type: "string", minLength: 5, maxLength: 1000 }, resolucion: { type: "string", minLength: 10, maxLength: 2000 } } },
            Historial: { type: "object", properties: { id: { type: "integer" }, tipo: { type: "string", enum: ["registro", "estado", "asignacion", "reasignacion", "reapertura"] }, fecha: { type: "string", format: "date-time" }, usuario: { type: "string" }, rol: { type: "string" }, estado_anterior: { type: "string", nullable: true }, estado_nuevo: { type: "string" }, comentario: { type: "string", nullable: true } } },
            Asignacion: { type: "object", properties: { id: { type: "integer" }, solicitud_id: { type: "integer" }, tecnico_id: { type: "integer" }, tecnico: { type: "string" }, asignado_por_nombre: { type: "string" }, justificacion: { type: "string" }, vigente: { type: "boolean" }, asignada_en: { type: "string", format: "date-time" }, finalizada_en: { type: "string", format: "date-time", nullable: true } } },
            AsignacionNueva: { type: "object", required: ["tecnico_id", "justificacion"], properties: { tecnico_id: { type: "integer" }, justificacion: { type: "string", minLength: 5, maxLength: 500 } } },
            Comentario: { type: "object", properties: { id: { type: "integer" }, texto: { type: "string" }, usuario: { type: "string" }, rol: { type: "string" }, creado_en: { type: "string", format: "date-time" } } },
            Adjunto: { type: "object", properties: { id: { type: "integer" }, nombre_archivo: { type: "string" }, tipo_mime: { type: "string" }, tamano: { type: "integer" }, subido_por_nombre: { type: "string" }, subido_en: { type: "string", format: "date-time" } } },
            Notificacion: { type: "object", properties: { id: { type: "integer" }, solicitud_id: { type: "integer", nullable: true }, solicitud_codigo: { type: "string", nullable: true }, tipo: { type: "string" }, mensaje: { type: "string" }, leida: { type: "boolean" }, creada_en: { type: "string", format: "date-time" } } },
            Indicadores: {
                type: "object",
                properties: {
                    periodo: { type: "object", properties: { desde: { type: "string" }, hasta: { type: "string" }, agrupar: { type: "string" } } },
                    alcance: { type: "string" },
                    resumen: { type: "object", properties: { total: { type: "integer" }, abiertas: { type: "integer" }, resueltas: { type: "integer" }, cerradas: { type: "integer" }, canceladas: { type: "integer" }, tiempo_promedio_resolucion_horas: { type: "number", nullable: true } } },
                    cumplimiento: { type: "object", properties: { resueltas: { type: "integer" }, a_tiempo: { type: "integer" }, fuera_de_plazo: { type: "integer" }, porcentaje: { type: "number", nullable: true } } },
                    vencimientos: { type: "object", properties: { horas_alerta: { type: "integer" }, vencidas: { type: "integer" }, proximas_a_vencer: { type: "integer" }, lista: { type: "array", items: { type: "object" } } } },
                    por_estado: { type: "array", items: { type: "object", properties: { estado: { type: "string" }, total: { type: "integer" } } } },
                    por_prioridad: { type: "array", items: { type: "object", properties: { prioridad: { type: "string" }, plazo_horas: { type: "integer" }, total: { type: "integer" }, resueltas: { type: "integer" }, tiempo_promedio_horas: { type: "number", nullable: true }, cumplimiento_pct: { type: "number", nullable: true } } } },
                    por_categoria: { type: "array", items: { type: "object", properties: { categoria: { type: "string" }, total: { type: "integer" } } } },
                    carga_tecnicos: { type: "array", items: { type: "object", properties: { tecnico_id: { type: "integer" }, tecnico: { type: "string" }, especialidad: { type: "string" }, carga_actual: { type: "integer" }, carga_maxima: { type: "integer" }, utilizacion_pct: { type: "number", nullable: true } } } },
                    evolucion: { type: "array", items: { type: "object", properties: { periodo: { type: "string" }, creadas: { type: "integer" }, resueltas: { type: "integer" } } } },
                },
            },
        },
    },
};
