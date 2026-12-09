import { pool } from "../database/pool.js";
import { armarSet, escaparLike } from "../utils/sql.js";
import { SQL_CARGA_TECNICO } from "../utils/dominio.js";

const COLUMNAS = `t.id, t.usuario_id, t.especialidad_id, t.disponible, t.carga_maxima, t.activo,
    u.nombre, u.email, e.nombre AS especialidad, ${SQL_CARGA_TECNICO} AS carga_actual`;

const UNIONES = `FROM tecnicos t
    JOIN usuarios u ON u.id = t.usuario_id
    JOIN especialidades e ON e.id = t.especialidad_id`;

export async function listar({ page, limit, q, especialidadId, disponible, activo }, ej = pool) {
    const condiciones = [];
    const parametros = [];

    if (q) {
        parametros.push(`%${escaparLike(q)}%`);
        condiciones.push(`(u.nombre ILIKE $${parametros.length} OR u.email ILIKE $${parametros.length})`);
    }
    if (especialidadId !== undefined) {
        parametros.push(especialidadId);
        condiciones.push(`t.especialidad_id = $${parametros.length}`);
    }
    if (disponible !== undefined) {
        parametros.push(disponible);
        condiciones.push(`t.disponible = $${parametros.length}`);
    }
    if (activo !== undefined) {
        parametros.push(activo);
        condiciones.push(`t.activo = $${parametros.length}`);
    }

    const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";
    const total = await ej.query(`SELECT count(*)::int AS total ${UNIONES} ${donde}`, parametros);

    parametros.push(limit, (page - 1) * limit);
    const { rows } = await ej.query(
        `SELECT ${COLUMNAS} ${UNIONES} ${donde}
         ORDER BY u.nombre, t.id
         LIMIT $${parametros.length - 1} OFFSET $${parametros.length}`,
        parametros
    );
    return { filas: rows, total: total.rows[0].total };
}

export async function obtener(id, ej = pool) {
    const { rows } = await ej.query(`SELECT ${COLUMNAS} ${UNIONES} WHERE t.id = $1`, [id]);
    return rows[0] ?? null;
}

export async function obtenerBloqueado(id, ej) {
    const { rows } = await ej.query(
        `SELECT t.id, t.usuario_id, t.especialidad_id, t.disponible, t.carga_maxima, t.activo
         FROM tecnicos t WHERE t.id = $1 FOR UPDATE`,
        [id]
    );
    return rows[0] ?? null;
}

export async function contarCargaActual(id, ej = pool) {
    const { rows } = await ej.query(
        `SELECT ${SQL_CARGA_TECNICO} AS carga FROM tecnicos t WHERE t.id = $1`,
        [id]
    );
    return rows[0]?.carga ?? 0;
}

export async function crear({ usuarioId, especialidadId, cargaMaxima, disponible }, ej = pool) {
    const { rows } = await ej.query(
        `INSERT INTO tecnicos(usuario_id, especialidad_id, carga_maxima, disponible)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [usuarioId, especialidadId, cargaMaxima, disponible]
    );
    return rows[0].id;
}

export async function actualizar(id, cambios, ej = pool) {
    const { set, valores } = armarSet(cambios, ["especialidad_id", "carga_maxima", "disponible", "activo"], 2);
    if (set === "") return;
    await ej.query(`UPDATE tecnicos SET ${set} WHERE id = $1`, [id, ...valores]);
}

export async function eliminar(id, ej = pool) {
    const { rowCount } = await ej.query("DELETE FROM tecnicos WHERE id = $1", [id]);
    return rowCount > 0;
}

export async function contarAsignaciones(id, ej = pool) {
    const { rows } = await ej.query("SELECT count(*)::int AS total FROM asignaciones WHERE tecnico_id = $1", [id]);
    return rows[0].total;
}

export async function listarElegibles(especialidadId, ej = pool) {
    const { rows } = await ej.query(
        `SELECT ${COLUMNAS} ${UNIONES}
         WHERE t.especialidad_id = $1 AND t.activo AND t.disponible
         ORDER BY ${SQL_CARGA_TECNICO}, u.nombre`,
        [especialidadId]
    );
    return rows;
}
