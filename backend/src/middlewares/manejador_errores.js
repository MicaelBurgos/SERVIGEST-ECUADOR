import { ApiError } from "../errors/ApiError.js";
import { response_error } from "../responses/response.js";

const RESTRICCIONES = {
    "23505": [409, "REGISTRO_DUPLICADO", "Ya existe un registro con esos datos"],
    "23503": [409, "RESTRICCION_REFERENCIAL", "El registro está relacionado con otros datos y no puede modificarse así"],
    "23514": [422, "REGLA_DE_NEGOCIO", "La operación incumple una regla de integridad"],
    "22P02": [400, "VALIDACION", "Alguno de los datos enviados tiene un formato inválido"],
    "42501": [403, "OPERACION_PROHIBIDA", "La operación no está permitida sobre este registro"],
};

const MENSAJES_RESTRICCION = {
    usuarios_email_key: "El correo electrónico ya está registrado",
    clientes_ruc_key: "El RUC ya está registrado",
    especialidades_nombre_key: "Ya existe una especialidad con ese nombre",
    categorias_servicio_nombre_key: "Ya existe una categoría con ese nombre",
    prioridades_nombre_key: "Ya existe una prioridad con ese nombre",
    sedes_cliente_id_nombre_key: "El cliente ya tiene una sede con ese nombre",
    uq_asignacion_vigente: "La solicitud ya tiene una asignación vigente",
};

export function rutaNoEncontrada(req, res) {
    return response_error(res, 404, "RUTA_NO_ENCONTRADA", "La ruta solicitada no existe");
}

export function manejadorErrores(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof ApiError) {
        return response_error(res, error.status, error.codigo, error.message, error.detalles);
    }

    if (error.type === "entity.parse.failed") {
        return response_error(res, 400, "JSON_INVALIDO", "El cuerpo de la petición no es un JSON válido");
    }

    if (error.type === "entity.too.large") {
        return response_error(res, 413, "CUERPO_EXCESIVO", "El cuerpo de la petición es demasiado grande");
    }

    if (error.name === "MulterError") {
        const mensaje = error.code === "LIMIT_FILE_SIZE"
            ? "El archivo supera el tamaño máximo permitido"
            : "No se pudo procesar el archivo enviado";
        return response_error(res, error.code === "LIMIT_FILE_SIZE" ? 413 : 400, "ARCHIVO_INVALIDO", mensaje);
    }

    const restriccion = RESTRICCIONES[error.code];
    if (restriccion) {
        const mensaje = MENSAJES_RESTRICCION[error.constraint] ?? restriccion[2];
        return response_error(res, restriccion[0], restriccion[1], mensaje);
    }

    console.error("Error no controlado:", error.name, error.code ?? "", error.message);
    return response_error(res, 500, "ERROR_INTERNO", "Ocurrió un error inesperado en el servidor");
}
