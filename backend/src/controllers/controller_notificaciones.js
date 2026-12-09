import { response_success } from "../responses/response.js";
import { ApiError } from "../errors/ApiError.js";
import { validarId, leerPaginacion, leerBooleanoConsulta } from "../validators/comunes.js";
import { verificarToken } from "../utils/seguridad.js";
import * as service_notificaciones from "../services/service_notificaciones.js";
import * as repository_usuarios from "../repositories/repository_usuarios.js";
import * as canal from "../realtime/canal.js";

export async function listarNotificaciones(req, res) {
    const filtros = {
        ...leerPaginacion(req.query),
        leida: leerBooleanoConsulta(req.query.leida, "leida"),
    };
    return response_success(res, await service_notificaciones.listarNotificaciones(req.usuario.id, filtros));
}

export async function marcarLeida(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_notificaciones.marcarLeida(id, req.usuario.id));
}

export async function marcarTodasLeidas(req, res) {
    return response_success(res, await service_notificaciones.marcarTodasLeidas(req.usuario.id));
}

export async function emitirTicket(req, res) {
    return response_success(res, service_notificaciones.emitirTicket(req.usuario.id));
}

export async function abrirStream(req, res) {
    let carga;
    try {
        carga = verificarToken(String(req.query.ticket ?? ""));
    } catch {
        throw new ApiError(401, "TICKET_INVALIDO", "El ticket del canal en tiempo real no es válido o expiró");
    }
    if (carga.uso !== "stream") {
        throw new ApiError(401, "TICKET_INVALIDO", "El ticket del canal en tiempo real no es válido o expiró");
    }

    const usuarioId = Number(carga.sub);
    const usuario = await repository_usuarios.obtenerPorId(usuarioId);
    if (!usuario || !usuario.activo) {
        throw new ApiError(401, "CUENTA_INACTIVA", "La cuenta no existe o está desactivada");
    }

    res.set({
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    res.write("retry: 5000\n\n");
    res.write(`event: conectado\ndata: ${JSON.stringify({ usuario_id: usuarioId })}\n\n`);

    canal.registrar(usuarioId, res);
    req.on("close", () => canal.quitar(usuarioId, res));
}
