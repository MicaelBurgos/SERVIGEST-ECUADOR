import { pool } from "../database/pool.js";

export async function crear({ solicitudId, usuarioId, texto }, ej = pool) {
    const { rows } = await ej.query(
        "INSERT INTO comentarios(solicitud_id, usuario_id, texto) VALUES ($1, $2, $3) RETURNING id",
        [solicitudId, usuarioId, texto]
    );
    return rows[0].id;
}

export async function obtenerPorId(id, ej = pool) {
    const { rows } = await ej.query(
        `SELECT c.id, c.solicitud_id, c.texto, c.creado_en, c.usuario_id, u.nombre AS usuario, r.nombre AS rol
         FROM comentarios c
         JOIN usuarios u ON u.id = c.usuario_id
         JOIN roles r ON r.id = u.rol_id
         WHERE c.id = $1`,
        [id]
    );
    return rows[0] ?? null;
}

export async function listarPorSolicitud(solicitudId, ej = pool) {
    const { rows } = await ej.query(
        `SELECT c.id, c.solicitud_id, c.texto, c.creado_en, c.usuario_id, u.nombre AS usuario, r.nombre AS rol
         FROM comentarios c
         JOIN usuarios u ON u.id = c.usuario_id
         JOIN roles r ON r.id = u.rol_id
         WHERE c.solicitud_id = $1
         ORDER BY c.creado_en, c.id`,
        [solicitudId]
    );
    return rows;
}
