import { pool } from "../database/pool.js";
import { armarSet, escaparLike } from "../utils/sql.js";

const COLUMNAS = `u.id, u.nombre, u.email, u.activo, u.creado_en, r.nombre AS rol,
    c.id AS cliente_id, t.id AS tecnico_id`;

const UNIONES = `FROM usuarios u
    JOIN roles r ON r.id = u.rol_id
    LEFT JOIN clientes c ON c.usuario_id = u.id
    LEFT JOIN tecnicos t ON t.usuario_id = u.id`;

export async function obtenerPorId(id, ej = pool) {
    const { rows } = await ej.query(`SELECT ${COLUMNAS} ${UNIONES} WHERE u.id = $1`, [id]);
    return rows[0] ?? null;
}

export async function obtenerCredencialesPorEmail(correo, ej = pool) {
    const { rows } = await ej.query(
        `SELECT u.id, u.nombre, u.email, u.activo, u.password_hash, r.nombre AS rol,
                c.id AS cliente_id, t.id AS tecnico_id
         FROM usuarios u
         JOIN roles r ON r.id = u.rol_id
         LEFT JOIN clientes c ON c.usuario_id = u.id
         LEFT JOIN tecnicos t ON t.usuario_id = u.id
         WHERE u.email = $1`,
        [correo]
    );
    return rows[0] ?? null;
}

export async function obtenerHash(id, ej = pool) {
    const { rows } = await ej.query("SELECT password_hash FROM usuarios WHERE id = $1", [id]);
    return rows[0]?.password_hash ?? null;
}

export async function obtenerIdRol(nombre, ej = pool) {
    const { rows } = await ej.query("SELECT id FROM roles WHERE nombre = $1", [nombre]);
    return rows[0]?.id ?? null;
}

export async function listar({ page, limit, q, rol, activo }, ej = pool) {
    const condiciones = [];
    const parametros = [];

    if (q) {
        parametros.push(`%${escaparLike(q)}%`);
        condiciones.push(`(u.nombre ILIKE $${parametros.length} OR u.email ILIKE $${parametros.length})`);
    }
    if (rol) {
        parametros.push(rol);
        condiciones.push(`r.nombre = $${parametros.length}`);
    }
    if (activo !== undefined) {
        parametros.push(activo);
        condiciones.push(`u.activo = $${parametros.length}`);
    }

    const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";
    const total = await ej.query(`SELECT count(*)::int AS total ${UNIONES} ${donde}`, parametros);

    parametros.push(limit, (page - 1) * limit);
    const { rows } = await ej.query(
        `SELECT ${COLUMNAS} ${UNIONES} ${donde}
         ORDER BY u.nombre, u.id
         LIMIT $${parametros.length - 1} OFFSET $${parametros.length}`,
        parametros
    );

    return { filas: rows, total: total.rows[0].total };
}

export async function crear({ rolId, nombre, email, passwordHash }, ej = pool) {
    const { rows } = await ej.query(
        `INSERT INTO usuarios(rol_id, nombre, email, password_hash)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [rolId, nombre, email, passwordHash]
    );
    return rows[0].id;
}

export async function actualizar(id, cambios, ej = pool) {
    const { set, valores } = armarSet(cambios, ["nombre", "email", "activo", "rol_id"], 2);
    if (set === "") return;
    await ej.query(`UPDATE usuarios SET ${set}, actualizado_en = now() WHERE id = $1`, [id, ...valores]);
}

export async function actualizarPassword(id, hash, ej = pool) {
    await ej.query("UPDATE usuarios SET password_hash = $2, actualizado_en = now() WHERE id = $1", [id, hash]);
}

export async function eliminar(id, ej = pool) {
    const { rowCount } = await ej.query("DELETE FROM usuarios WHERE id = $1", [id]);
    return rowCount > 0;
}

export async function contarAdministradoresActivos(ej = pool) {
    const { rows } = await ej.query(
        `SELECT count(*)::int AS total FROM usuarios u JOIN roles r ON r.id = u.rol_id
         WHERE r.nombre = 'administrador' AND u.activo`
    );
    return rows[0].total;
}

export async function obtenerPorRoles(roles, ej = pool) {
    const { rows } = await ej.query(
        `SELECT u.id FROM usuarios u JOIN roles r ON r.id = u.rol_id
         WHERE r.nombre = ANY($1) AND u.activo`,
        [roles]
    );
    return rows.map((fila) => fila.id);
}
