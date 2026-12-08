import { pool } from "../database/pool.js";

export async function registrar(
    { solicitudId, usuarioId, tipo, estadoAnteriorId, estadoNuevoId, comentario },
    ej = pool
) {
    await ej.query(
        `INSERT INTO historial_estados
            (solicitud_id, usuario_id, tipo, estado_anterior_id, estado_nuevo_id, comentario)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [solicitudId, usuarioId, tipo, estadoAnteriorId ?? null, estadoNuevoId, comentario ?? null]
    );
}

export async function listarPorSolicitud(solicitudId, ej = pool) {
    const { rows } = await ej.query(
        `SELECT h.id, h.tipo, h.fecha, h.comentario,
                h.usuario_id, u.nombre AS usuario, r.nombre AS rol,
                ea.nombre AS estado_anterior, en.nombre AS estado_nuevo
         FROM historial_estados h
         JOIN usuarios u ON u.id = h.usuario_id
         JOIN roles r ON r.id = u.rol_id
         LEFT JOIN estados ea ON ea.id = h.estado_anterior_id
         JOIN estados en ON en.id = h.estado_nuevo_id
         WHERE h.solicitud_id = $1
         ORDER BY h.fecha, h.id`,
        [solicitudId]
    );
    return rows;
}
