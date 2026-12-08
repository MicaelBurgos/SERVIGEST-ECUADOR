import { pool } from "../database/pool.js";

export async function obtenerVigente(solicitudId, ej = pool) {
    const { rows } = await ej.query(
        "SELECT id, solicitud_id, tecnico_id FROM asignaciones WHERE solicitud_id = $1 AND vigente",
        [solicitudId]
    );
    return rows[0] ?? null;
}

export async function finalizarVigente(solicitudId, ej = pool) {
    await ej.query(
        "UPDATE asignaciones SET vigente = FALSE, finalizada_en = now() WHERE solicitud_id = $1 AND vigente",
        [solicitudId]
    );
}

export async function crear({ solicitudId, tecnicoId, asignadoPor, justificacion }, ej = pool) {
    const { rows } = await ej.query(
        `INSERT INTO asignaciones(solicitud_id, tecnico_id, asignado_por, justificacion)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [solicitudId, tecnicoId, asignadoPor, justificacion]
    );
    return rows[0].id;
}

export async function obtenerPorId(id, ej = pool) {
    const { rows } = await ej.query(
        `SELECT a.id, a.solicitud_id, a.tecnico_id, ut.nombre AS tecnico, a.asignado_por,
                ua.nombre AS asignado_por_nombre, a.justificacion, a.vigente, a.asignada_en, a.finalizada_en
         FROM asignaciones a
         JOIN tecnicos t ON t.id = a.tecnico_id
         JOIN usuarios ut ON ut.id = t.usuario_id
         JOIN usuarios ua ON ua.id = a.asignado_por
         WHERE a.id = $1`,
        [id]
    );
    return rows[0] ?? null;
}

export async function listarPorSolicitud(solicitudId, ej = pool) {
    const { rows } = await ej.query(
        `SELECT a.id, a.solicitud_id, a.tecnico_id, ut.nombre AS tecnico, a.asignado_por,
                ua.nombre AS asignado_por_nombre, a.justificacion, a.vigente, a.asignada_en, a.finalizada_en
         FROM asignaciones a
         JOIN tecnicos t ON t.id = a.tecnico_id
         JOIN usuarios ut ON ut.id = t.usuario_id
         JOIN usuarios ua ON ua.id = a.asignado_por
         WHERE a.solicitud_id = $1
         ORDER BY a.asignada_en DESC, a.id DESC`,
        [solicitudId]
    );
    return rows;
}
