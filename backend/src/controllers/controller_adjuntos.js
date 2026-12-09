import { response_success, response_created } from "../responses/response.js";
import { validarId } from "../validators/comunes.js";
import * as service_adjuntos from "../services/service_adjuntos.js";

export async function listarAdjuntos(req, res) {
    const solicitudId = validarId(req.params.id);
    return response_success(res, await service_adjuntos.listarAdjuntos(solicitudId, req.usuario));
}

export async function subirAdjunto(req, res) {
    const solicitudId = validarId(req.params.id);
    const adjunto = await service_adjuntos.subirAdjunto(solicitudId, req.file, req.usuario);
    return response_created(res, adjunto, `/api/adjuntos/${adjunto.id}/descargar`);
}

export async function descargarAdjunto(req, res, next) {
    const id = validarId(req.params.id);
    const { ruta, nombre, tipo } = await service_adjuntos.prepararDescarga(id, req.usuario);
    res.type(tipo);
    res.attachment(nombre);
    res.sendFile(ruta, (error) => {
        if (error) next(error);
    });
}
