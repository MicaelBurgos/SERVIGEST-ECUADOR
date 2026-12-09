import { pool } from "../database/pool.js";
import { armarSet, escaparLike } from "../utils/sql.js";
import { ESTADOS_SIN_RESOLVER, listaSql } from "../utils/dominio.js";

const COLUMNAS = `c.id, c.usuario_id, c.razon_social, c.ruc, c.telefono, c.activo,
    u.email, (SELECT count(*)::int FROM sedes s WHERE s.cliente_id = c.id) AS sedes,
    (SELECT count(*)::int FROM solicitudes so WHERE so.cliente_id = c.id) AS solicitudes`;

const UNIONES = "FROM clientes c JOIN usuarios u ON u.id = c.usuario_id";

export async function listar({ page, limit, q, activo }, ej = pool) {
    const condiciones = [];
    const parametros = [];

    if (q) {
        parametros.push(`%${escaparLike(q)}%`);
        condiciones.push(`(c.razon_social ILIKE $${parametros.length} OR c.ruc ILIKE $${parametros.length} OR u.email ILIKE $${parametros.length})`);
    }
    if (activo !== undefined) {
        parametros.push(activo);
        condiciones.push(`c.activo = $${parametros.length}`);
    }

    const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";
    const total = await ej.query(`SELECT count(*)::int AS total ${UNIONES} ${donde}`, parametros);

    parametros.push(limit, (page - 1) * limit);
    const { rows } = await ej.query(
        `SELECT ${COLUMNAS} ${UNIONES} ${donde}
         ORDER BY c.razon_social, c.id
         LIMIT $${parametros.length - 1} OFFSET $${parametros.length}`,
        parametros
    );
    return { filas: rows, total: total.rows[0].total };
}

export async function obtener(id, ej = pool) {
    const { rows } = await ej.query(`SELECT ${COLUMNAS} ${UNIONES} WHERE c.id = $1`, [id]);
    return rows[0] ?? null;
}

export async function crear({ usuarioId, razonSocial, ruc, telefono }, ej = pool) {
    const { rows } = await ej.query(
        `INSERT INTO clientes(usuario_id, razon_social, ruc, telefono)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [usuarioId, razonSocial, ruc, telefono ?? null]
    );
    return rows[0].id;
}

export async function actualizar(id, cambios, ej = pool) {
    const { set, valores } = armarSet(cambios, ["razon_social", "ruc", "telefono", "activo"], 2);
    if (set === "") return;
    await ej.query(`UPDATE clientes SET ${set} WHERE id = $1`, [id, ...valores]);
}

export async function eliminar(id, ej = pool) {
    await ej.query("DELETE FROM sedes WHERE cliente_id = $1", [id]);
    const { rowCount } = await ej.query("DELETE FROM clientes WHERE id = $1", [id]);
    return rowCount > 0;
}

export async function contarSolicitudes(id, ej = pool) {
    const { rows } = await ej.query("SELECT count(*)::int AS total FROM solicitudes WHERE cliente_id = $1", [id]);
    return rows[0].total;
}

export async function contarSolicitudesAbiertas(id, ej = pool) {
    const { rows } = await ej.query(
        `SELECT count(*)::int AS total FROM solicitudes s JOIN estados e ON e.id = s.estado_id
         WHERE s.cliente_id = $1 AND e.nombre IN (${listaSql(ESTADOS_SIN_RESOLVER)})`,
        [id]
    );
    return rows[0].total;
}

export async function listarSedes(clienteId, { activa } = {}, ej = pool) {
    const parametros = [clienteId];
    let extra = "";
    if (activa !== undefined) {
        parametros.push(activa);
        extra = "AND activa = $2";
    }
    const { rows } = await ej.query(
        `SELECT id, cliente_id, nombre, direccion, activa FROM sedes
         WHERE cliente_id = $1 ${extra} ORDER BY nombre`,
        parametros
    );
    return rows;
}

export async function obtenerSede(id, ej = pool) {
    const { rows } = await ej.query(
        "SELECT id, cliente_id, nombre, direccion, activa FROM sedes WHERE id = $1",
        [id]
    );
    return rows[0] ?? null;
}

export async function crearSede({ clienteId, nombre, direccion }, ej = pool) {
    const { rows } = await ej.query(
        `INSERT INTO sedes(cliente_id, nombre, direccion) VALUES ($1, $2, $3)
         RETURNING id, cliente_id, nombre, direccion, activa`,
        [clienteId, nombre, direccion]
    );
    return rows[0];
}

export async function actualizarSede(id, cambios, ej = pool) {
    const { set, valores } = armarSet(cambios, ["nombre", "direccion", "activa"], 2);
    if (set === "") return obtenerSede(id, ej);
    const { rows } = await ej.query(
        `UPDATE sedes SET ${set} WHERE id = $1 RETURNING id, cliente_id, nombre, direccion, activa`,
        [id, ...valores]
    );
    return rows[0] ?? null;
}

export async function eliminarSede(id, ej = pool) {
    const { rowCount } = await ej.query("DELETE FROM sedes WHERE id = $1", [id]);
    return rowCount > 0;
}

export async function contarSolicitudesDeSede(id, ej = pool) {
    const { rows } = await ej.query("SELECT count(*)::int AS total FROM solicitudes WHERE sede_id = $1", [id]);
    return rows[0].total;
}
