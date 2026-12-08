import { response_success, response_created } from "../responses/response.js";
import { validarId } from "../validators/comunes.js";
import { validarAsignacion } from "../validators/validator_solicitudes.js";
import * as service_asignaciones from "../services/service_asignaciones.js";

export async function asignarTecnico(req, res) {
    const solicitudId = validarId(req.params.id);
    const datos = validarAsignacion(req.body);
    const asignacion = await service_asignaciones.asignarTecnico(solicitudId, datos, req.usuario);
    return response_created(res, asignacion, `/api/solicitudes/${solicitudId}/asignaciones`);
}

export async function listarAsignaciones(req, res) {
    const solicitudId = validarId(req.params.id);
    return response_success(res, await service_asignaciones.listarAsignaciones(solicitudId));
}

export async function listarElegibles(req, res) {
    const solicitudId = validarId(req.params.id);
    return response_success(res, await service_asignaciones.listarElegibles(solicitudId));
}
