import { ApiError } from "../errors/ApiError.js";
import { armarPaginacion } from "../validators/comunes.js";
import { firmarTicketStream } from "../utils/seguridad.js";
import * as repository_notificaciones from "../repositories/repository_notificaciones.js";
import * as repository_usuarios from "../repositories/repository_usuarios.js";
import * as canal from "../realtime/canal.js";

export async function destinatariosInternos(ej) {
    return repository_usuarios.obtenerPorRoles(["administrador", "coordinador"], ej);
}

export function armarNotificaciones({ usuarios, excluir, solicitudId, tipo, mensaje }) {
    const unicos = [...new Set(usuarios.filter((id) => id && id !== excluir))];
    return unicos.map((usuarioId) => ({ usuarioId, solicitudId, tipo, mensaje }));
}

export async function guardar(notificaciones, ej) {
    return repository_notificaciones.crearVarias(notificaciones, ej);
}

export function difundir(notificaciones) {
    for (const notificacion of notificaciones) {
        canal.publicar(notificacion.usuario_id, "notificacion", notificacion);
    }
}

export async function listarNotificaciones(usuarioId, filtros) {
    const { filas, total } = await repository_notificaciones.listar(usuarioId, filtros);
    const noLeidas = await repository_notificaciones.contarNoLeidas(usuarioId);
    return {
        datos: filas,
        no_leidas: noLeidas,
        paginacion: armarPaginacion(filtros.page, filtros.limit, total),
    };
}

export async function marcarLeida(id, usuarioId) {
    const notificacion = await repository_notificaciones.marcarLeida(id, usuarioId);
    if (!notificacion) {
        throw new ApiError(404, "NOTIFICACION_NO_ENCONTRADA", "La notificación no existe");
    }
    return notificacion;
}

export async function marcarTodasLeidas(usuarioId) {
    const total = await repository_notificaciones.marcarTodasLeidas(usuarioId);
    return { marcadas: total };
}

export function emitirTicket(usuarioId) {
    return { ticket: firmarTicketStream(usuarioId), vigencia_segundos: 60 };
}
