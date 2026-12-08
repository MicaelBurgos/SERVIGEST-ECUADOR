import { ApiError } from "../errors/ApiError.js";
import { ejecutarTransaccion } from "../database/pool.js";
import * as repository_comentarios from "../repositories/repository_comentarios.js";
import * as service_notificaciones from "./service_notificaciones.js";
import { obtenerConAcceso } from "./service_solicitudes.js";

export async function listarComentarios(solicitudId, usuario) {
    await obtenerConAcceso(solicitudId, usuario);
    return repository_comentarios.listarPorSolicitud(solicitudId);
}

export async function crearComentario(solicitudId, { texto }, usuario) {
    let notificaciones = [];

    const comentarioId = await ejecutarTransaccion(async (tx) => {
        const solicitud = await obtenerConAcceso(solicitudId, usuario, tx);
        if (solicitud.estado === "cerrada" || solicitud.estado === "cancelada") {
            throw new ApiError(409, "SOLICITUD_FINALIZADA", "No se pueden agregar comentarios a una solicitud cerrada o cancelada");
        }

        const id = await repository_comentarios.crear({ solicitudId, usuarioId: usuario.id, texto }, tx);
        const internos = await service_notificaciones.destinatariosInternos(tx);
        const resumen = texto.length > 120 ? `${texto.slice(0, 117)}...` : texto;
        const aviso = service_notificaciones.armarNotificaciones({
            usuarios: [solicitud.cliente_usuario_id, solicitud.tecnico_usuario_id, ...internos],
            excluir: usuario.id,
            solicitudId,
            tipo: "comentario",
            mensaje: `${usuario.nombre} comentó en ${solicitud.codigo}: ${resumen}`,
        });
        notificaciones = await service_notificaciones.guardar(aviso, tx);
        return id;
    });

    service_notificaciones.difundir(notificaciones);
    return repository_comentarios.obtenerPorId(comentarioId);
}
