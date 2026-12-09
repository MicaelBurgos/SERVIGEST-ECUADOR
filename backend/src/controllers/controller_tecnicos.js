import { response_success, response_created, response_no_content } from "../responses/response.js";
import { validarId } from "../validators/comunes.js";
import {
    validarTecnicoNuevo,
    validarCambiosTecnico,
    validarFiltrosTecnicos,
} from "../validators/validator_tecnicos.js";
import * as service_tecnicos from "../services/service_tecnicos.js";

export async function listarTecnicos(req, res) {
    const filtros = validarFiltrosTecnicos(req.query);
    return response_success(res, await service_tecnicos.listarTecnicos(filtros));
}

export async function obtenerTecnico(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_tecnicos.obtenerTecnico(id));
}

export async function crearTecnico(req, res) {
    const datos = validarTecnicoNuevo(req.body);
    const tecnico = await service_tecnicos.crearTecnico(datos);
    return response_created(res, tecnico, `/api/tecnicos/${tecnico.id}`);
}

export async function actualizarTecnico(req, res) {
    const id = validarId(req.params.id);
    const cambios = validarCambiosTecnico(req.body);
    return response_success(res, await service_tecnicos.actualizarTecnico(id, cambios));
}

export async function eliminarTecnico(req, res) {
    const id = validarId(req.params.id);
    await service_tecnicos.eliminarTecnico(id);
    return response_no_content(res);
}
