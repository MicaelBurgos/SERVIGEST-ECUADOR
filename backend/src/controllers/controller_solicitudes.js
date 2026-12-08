import { response_success, response_created } from "../responses/response.js";
import { validarId } from "../validators/comunes.js";
import {
    validarSolicitudNueva,
    validarCambioEstado,
    validarFiltrosSolicitudes,
} from "../validators/validator_solicitudes.js";
import * as service_solicitudes from "../services/service_solicitudes.js";

export async function listarSolicitudes(req, res) {
    const filtros = validarFiltrosSolicitudes(req.query);
    return response_success(res, await service_solicitudes.listarSolicitudes(filtros, req.usuario));
}

export async function obtenerSolicitud(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_solicitudes.obtenerSolicitud(id, req.usuario));
}

export async function registrarSolicitud(req, res) {
    const datos = validarSolicitudNueva(req.body);
    const solicitud = await service_solicitudes.registrarSolicitud(datos, req.usuario);
    return response_created(res, solicitud, `/api/solicitudes/${solicitud.id}`);
}

export async function cambiarEstado(req, res) {
    const id = validarId(req.params.id);
    const cambio = validarCambioEstado(req.body);
    return response_success(res, await service_solicitudes.cambiarEstado(id, cambio, req.usuario));
}

export async function consultarHistorial(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_solicitudes.consultarHistorial(id, req.usuario));
}
