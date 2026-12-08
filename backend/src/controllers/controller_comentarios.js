import { response_success, response_created } from "../responses/response.js";
import { validarId } from "../validators/comunes.js";
import { validarComentario } from "../validators/validator_solicitudes.js";
import * as service_comentarios from "../services/service_comentarios.js";

export async function listarComentarios(req, res) {
    const solicitudId = validarId(req.params.id);
    return response_success(res, await service_comentarios.listarComentarios(solicitudId, req.usuario));
}

export async function crearComentario(req, res) {
    const solicitudId = validarId(req.params.id);
    const datos = validarComentario(req.body);
    const comentario = await service_comentarios.crearComentario(solicitudId, datos, req.usuario);
    return response_created(res, comentario);
}
