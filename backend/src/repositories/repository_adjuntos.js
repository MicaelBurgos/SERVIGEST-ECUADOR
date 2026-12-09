import { pool } from "../database/pool.js";

const COLUMNAS = `a.id, a.solicitud_id, a.nombre_archivo, a.tipo_mime, a.tamano, a.subido_en,
    a.subido_por, u.nombre AS subido_por_nombre`;

export async function crear({ solicitudId, subidoPor, nombreArchivo, ruta, tipoMime, tamano }, ej = pool) {
    const { rows } = await ej.query(
        `INSERT INTO adjuntos(solicitud_id, subido_por, nombre_archivo, ruta, tipo_mime, tamano)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [solicitudId, subidoPor, nombreArchivo, ruta, tipoMime, tamano]
    );
    return rows[0].id;
}

export async function listarPorSolicitud(solicitudId, ej = pool) {
    const { rows } = await ej.query(
        `SELECT ${COLUMNAS} FROM adjuntos a JOIN usuarios u ON u.id = a.subido_por
         WHERE a.solicitud_id = $1 ORDER BY a.subido_en, a.id`,
        [solicitudId]
    );
    return rows;
}

export async function obtenerPorId(id, ej = pool) {
    const { rows } = await ej.query(
        `SELECT ${COLUMNAS}, a.ruta FROM adjuntos a JOIN usuarios u ON u.id = a.subido_por WHERE a.id = $1`,
        [id]
    );
    return rows[0] ?? null;
}

export async function contarPorSolicitud(solicitudId, ej = pool) {
    const { rows } = await ej.query("SELECT count(*)::int AS total FROM adjuntos WHERE solicitud_id = $1", [solicitudId]);
    return rows[0].total;
}
