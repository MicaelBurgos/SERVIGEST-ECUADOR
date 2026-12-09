import { pool } from "../database/pool.js";
import { armarSet } from "../utils/sql.js";

export async function listarEstados(ej = pool) {
    const { rows } = await ej.query("SELECT id, nombre, es_final FROM estados ORDER BY id");
    return rows;
}

export async function obtenerEstadoPorNombre(nombre, ej = pool) {
    const { rows } = await ej.query("SELECT id, nombre, es_final FROM estados WHERE nombre = $1", [nombre]);
    return rows[0] ?? null;
}

export async function listarEspecialidades({ activa } = {}, ej = pool) {
    const parametros = [];
    let donde = "";
    if (activa !== undefined) {
        parametros.push(activa);
        donde = "WHERE e.activa = $1";
    }
    const { rows } = await ej.query(
        `SELECT e.id, e.nombre, e.activa,
                (SELECT count(*)::int FROM categorias_servicio c WHERE c.especialidad_id = e.id) AS categorias,
                (SELECT count(*)::int FROM tecnicos t WHERE t.especialidad_id = e.id) AS tecnicos
         FROM especialidades e ${donde} ORDER BY e.nombre`,
        parametros
    );
    return rows;
}

export async function obtenerEspecialidad(id, ej = pool) {
    const { rows } = await ej.query("SELECT id, nombre, activa FROM especialidades WHERE id = $1", [id]);
    return rows[0] ?? null;
}

export async function crearEspecialidad({ nombre }, ej = pool) {
    const { rows } = await ej.query(
        "INSERT INTO especialidades(nombre) VALUES ($1) RETURNING id, nombre, activa",
        [nombre]
    );
    return rows[0];
}

export async function actualizarEspecialidad(id, cambios, ej = pool) {
    const { set, valores } = armarSet(cambios, ["nombre", "activa"], 2);
    if (set === "") return obtenerEspecialidad(id, ej);
    const { rows } = await ej.query(
        `UPDATE especialidades SET ${set} WHERE id = $1 RETURNING id, nombre, activa`,
        [id, ...valores]
    );
    return rows[0] ?? null;
}

export async function eliminarEspecialidad(id, ej = pool) {
    const { rowCount } = await ej.query("DELETE FROM especialidades WHERE id = $1", [id]);
    return rowCount > 0;
}

export async function contarDependenciasEspecialidad(id, ej = pool) {
    const { rows } = await ej.query(
        `SELECT (SELECT count(*)::int FROM categorias_servicio WHERE especialidad_id = $1) AS categorias,
                (SELECT count(*)::int FROM tecnicos WHERE especialidad_id = $1) AS tecnicos`,
        [id]
    );
    return rows[0];
}

export async function listarCategorias({ activa, especialidadId } = {}, ej = pool) {
    const condiciones = [];
    const parametros = [];
    if (activa !== undefined) {
        parametros.push(activa);
        condiciones.push(`c.activa = $${parametros.length}`);
    }
    if (especialidadId !== undefined) {
        parametros.push(especialidadId);
        condiciones.push(`c.especialidad_id = $${parametros.length}`);
    }
    const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";
    const { rows } = await ej.query(
        `SELECT c.id, c.nombre, c.activa, c.especialidad_id, e.nombre AS especialidad
         FROM categorias_servicio c JOIN especialidades e ON e.id = c.especialidad_id
         ${donde} ORDER BY c.nombre`,
        parametros
    );
    return rows;
}

export async function obtenerCategoria(id, ej = pool) {
    const { rows } = await ej.query(
        `SELECT c.id, c.nombre, c.activa, c.especialidad_id, e.nombre AS especialidad
         FROM categorias_servicio c JOIN especialidades e ON e.id = c.especialidad_id
         WHERE c.id = $1`,
        [id]
    );
    return rows[0] ?? null;
}

export async function crearCategoria({ nombre, especialidadId }, ej = pool) {
    const { rows } = await ej.query(
        "INSERT INTO categorias_servicio(nombre, especialidad_id) VALUES ($1, $2) RETURNING id",
        [nombre, especialidadId]
    );
    return obtenerCategoria(rows[0].id, ej);
}

export async function actualizarCategoria(id, cambios, ej = pool) {
    const { set, valores } = armarSet(cambios, ["nombre", "especialidad_id", "activa"], 2);
    if (set !== "") {
        await ej.query(`UPDATE categorias_servicio SET ${set} WHERE id = $1`, [id, ...valores]);
    }
    return obtenerCategoria(id, ej);
}

export async function eliminarCategoria(id, ej = pool) {
    const { rowCount } = await ej.query("DELETE FROM categorias_servicio WHERE id = $1", [id]);
    return rowCount > 0;
}

export async function contarSolicitudesDeCategoria(id, ej = pool) {
    const { rows } = await ej.query("SELECT count(*)::int AS total FROM solicitudes WHERE categoria_id = $1", [id]);
    return rows[0].total;
}

export async function listarPrioridades({ activa } = {}, ej = pool) {
    const parametros = [];
    let donde = "";
    if (activa !== undefined) {
        parametros.push(activa);
        donde = "WHERE activa = $1";
    }
    const { rows } = await ej.query(
        `SELECT id, nombre, plazo_horas, activa FROM prioridades ${donde} ORDER BY plazo_horas DESC, id`,
        parametros
    );
    return rows;
}

export async function obtenerPrioridad(id, ej = pool) {
    const { rows } = await ej.query("SELECT id, nombre, plazo_horas, activa FROM prioridades WHERE id = $1", [id]);
    return rows[0] ?? null;
}

export async function crearPrioridad({ nombre, plazoHoras }, ej = pool) {
    const { rows } = await ej.query(
        "INSERT INTO prioridades(nombre, plazo_horas) VALUES ($1, $2) RETURNING id, nombre, plazo_horas, activa",
        [nombre, plazoHoras]
    );
    return rows[0];
}

export async function actualizarPrioridad(id, cambios, ej = pool) {
    const { set, valores } = armarSet(cambios, ["nombre", "plazo_horas", "activa"], 2);
    if (set === "") return obtenerPrioridad(id, ej);
    const { rows } = await ej.query(
        `UPDATE prioridades SET ${set} WHERE id = $1 RETURNING id, nombre, plazo_horas, activa`,
        [id, ...valores]
    );
    return rows[0] ?? null;
}

export async function eliminarPrioridad(id, ej = pool) {
    const { rowCount } = await ej.query("DELETE FROM prioridades WHERE id = $1", [id]);
    return rowCount > 0;
}

export async function contarSolicitudesDePrioridad(id, ej = pool) {
    const { rows } = await ej.query("SELECT count(*)::int AS total FROM solicitudes WHERE prioridad_id = $1", [id]);
    return rows[0].total;
}

export async function listarParametros(ej = pool) {
    const { rows } = await ej.query(
        "SELECT clave, valor, descripcion, actualizado_en FROM parametros_operativos ORDER BY clave"
    );
    return rows;
}

export async function obtenerParametro(clave, ej = pool) {
    const { rows } = await ej.query(
        "SELECT clave, valor, descripcion, actualizado_en FROM parametros_operativos WHERE clave = $1",
        [clave]
    );
    return rows[0] ?? null;
}

export async function obtenerValorParametro(clave, ej = pool) {
    const { rows } = await ej.query("SELECT valor FROM parametros_operativos WHERE clave = $1", [clave]);
    return rows[0]?.valor;
}

export async function actualizarParametro(clave, valor, ej = pool) {
    const { rows } = await ej.query(
        `UPDATE parametros_operativos SET valor = $2, actualizado_en = now()
         WHERE clave = $1 RETURNING clave, valor, descripcion, actualizado_en`,
        [clave, valor]
    );
    return rows[0] ?? null;
}
