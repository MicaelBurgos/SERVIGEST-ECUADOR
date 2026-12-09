import { pool } from "../database/pool.js";

export async function crearVarias(notificaciones, ej = pool) {
    const creadas = [];
    for (const item of notificaciones) {
        const { rows } = await ej.query(
            `INSERT INTO notificaciones(usuario_id, solicitud_id, tipo, mensaje)
             VALUES ($1, $2, $3, $4)
             RETURNING id, usuario_id, solicitud_id, tipo, mensaje, leida, creada_en`,
            [item.usuarioId, item.solicitudId ?? null, item.tipo, item.mensaje]
        );
        creadas.push(rows[0]);
    }
    return creadas;
}

export async function listar(usuarioId, { page, limit, leida }, ej = pool) {
    const parametros = [usuarioId];
    let extra = "";
    if (leida !== undefined) {
        parametros.push(leida);
        extra = "AND n.leida = $2";
    }
    const total = await ej.query(
        `SELECT count(*)::int AS total FROM notificaciones n WHERE n.usuario_id = $1 ${extra}`,
        parametros
    );
    parametros.push(limit, (page - 1) * limit);
    const { rows } = await ej.query(
        `SELECT n.id, n.solicitud_id, s.codigo AS solicitud_codigo, n.tipo, n.mensaje, n.leida, n.creada_en
         FROM notificaciones n
         LEFT JOIN solicitudes s ON s.id = n.solicitud_id
         WHERE n.usuario_id = $1 ${extra}
         ORDER BY n.creada_en DESC, n.id DESC
         LIMIT $${parametros.length - 1} OFFSET $${parametros.length}`,
        parametros
    );
    return { filas: rows, total: total.rows[0].total };
}

export async function contarNoLeidas(usuarioId, ej = pool) {
    const { rows } = await ej.query(
        "SELECT count(*)::int AS total FROM notificaciones WHERE usuario_id = $1 AND NOT leida",
        [usuarioId]
    );
    return rows[0].total;
}

export async function marcarLeida(id, usuarioId, ej = pool) {
    const { rows } = await ej.query(
        `UPDATE notificaciones SET leida = TRUE WHERE id = $1 AND usuario_id = $2
         RETURNING id, solicitud_id, tipo, mensaje, leida, creada_en`,
        [id, usuarioId]
    );
    return rows[0] ?? null;
}

export async function marcarTodasLeidas(usuarioId, ej = pool) {
    const { rowCount } = await ej.query(
        "UPDATE notificaciones SET leida = TRUE WHERE usuario_id = $1 AND NOT leida",
        [usuarioId]
    );
    return rowCount;
}
