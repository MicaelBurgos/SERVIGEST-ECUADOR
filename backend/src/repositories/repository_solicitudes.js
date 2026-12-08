import { pool } from "../database/pool.js";
import { armarSet, escaparLike } from "../utils/sql.js";

const SELECCION = `
    s.id, s.codigo, s.descripcion, s.equipo_afectado, s.fecha_limite, s.resolucion,
    s.resuelta_en, s.cerrada_en, s.creada_en, s.actualizada_en,
    s.cliente_id, c.razon_social AS cliente, c.usuario_id AS cliente_usuario_id,
    s.sede_id, sd.nombre AS sede, sd.direccion AS sede_direccion,
    s.categoria_id, ca.nombre AS categoria, ca.especialidad_id, es.nombre AS especialidad,
    s.prioridad_id, p.nombre AS prioridad, p.plazo_horas,
    s.estado_id, e.nombre AS estado, e.es_final,
    a.id AS asignacion_id, a.tecnico_id, t.usuario_id AS tecnico_usuario_id, ut.nombre AS tecnico`;

const UNIONES = `
    FROM solicitudes s
    JOIN clientes c ON c.id = s.cliente_id
    JOIN sedes sd ON sd.id = s.sede_id
    JOIN categorias_servicio ca ON ca.id = s.categoria_id
    JOIN especialidades es ON es.id = ca.especialidad_id
    JOIN prioridades p ON p.id = s.prioridad_id
    JOIN estados e ON e.id = s.estado_id
    LEFT JOIN asignaciones a ON a.solicitud_id = s.id AND a.vigente
    LEFT JOIN tecnicos t ON t.id = a.tecnico_id
    LEFT JOIN usuarios ut ON ut.id = t.usuario_id`;

const ORDENES = {
    creada_en: "s.creada_en",
    fecha_limite: "s.fecha_limite",
    prioridad: "p.plazo_horas",
    codigo: "s.codigo",
};

export async function obtenerPorId(id, ej = pool) {
    const { rows } = await ej.query(`SELECT ${SELECCION} ${UNIONES} WHERE s.id = $1`, [id]);
    return rows[0] ?? null;
}

export async function bloquear(id, ej) {
    const { rows } = await ej.query("SELECT id FROM solicitudes WHERE id = $1 FOR UPDATE", [id]);
    return rows.length > 0;
}

export async function listar(filtros, alcance, horasAlerta, ej = pool) {
    const condiciones = [];
    const parametros = [];
    const agregar = (valor) => {
        parametros.push(valor);
        return `$${parametros.length}`;
    };

    if (alcance.clienteId !== undefined) {
        condiciones.push(`s.cliente_id = ${agregar(alcance.clienteId)}`);
    }
    if (alcance.tecnicoId !== undefined) {
        condiciones.push(`a.tecnico_id = ${agregar(alcance.tecnicoId)}`);
    }
    if (filtros.estado) condiciones.push(`e.nombre = ${agregar(filtros.estado)}`);
    if (filtros.prioridadId) condiciones.push(`s.prioridad_id = ${agregar(filtros.prioridadId)}`);
    if (filtros.categoriaId) condiciones.push(`s.categoria_id = ${agregar(filtros.categoriaId)}`);
    if (filtros.clienteId) condiciones.push(`s.cliente_id = ${agregar(filtros.clienteId)}`);
    if (filtros.tecnicoId) condiciones.push(`a.tecnico_id = ${agregar(filtros.tecnicoId)}`);
    if (filtros.desde) condiciones.push(`s.creada_en >= ${agregar(filtros.desde)}`);
    if (filtros.hasta) condiciones.push(`s.creada_en <= ${agregar(filtros.hasta)}`);
    if (filtros.q) {
        const patron = agregar(`%${escaparLike(filtros.q)}%`);
        condiciones.push(
            `(s.codigo ILIKE ${patron} OR s.descripcion ILIKE ${patron} OR s.equipo_afectado ILIKE ${patron} OR c.razon_social ILIKE ${patron})`
        );
    }
    if (filtros.plazo) {
        const base = "s.resuelta_en IS NULL AND e.nombre <> 'cancelada'";
        if (filtros.plazo === "vencida") {
            condiciones.push(`(${base} AND s.fecha_limite < now())`);
        } else if (filtros.plazo === "proxima_a_vencer") {
            const horas = agregar(horasAlerta);
            condiciones.push(
                `(${base} AND s.fecha_limite >= now() AND s.fecha_limite < now() + make_interval(hours => ${horas}))`
            );
        } else {
            const horas = agregar(horasAlerta);
            condiciones.push(`(${base} AND s.fecha_limite >= now() + make_interval(hours => ${horas}))`);
        }
    }

    const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";
    const total = await ej.query(`SELECT count(*)::int AS total ${UNIONES} ${donde}`, parametros);

    const columna = ORDENES[filtros.orden] ?? ORDENES.creada_en;
    const sentido = filtros.sentido === "asc" ? "ASC" : "DESC";
    const desempate = filtros.orden === "prioridad" ? ", s.fecha_limite ASC" : "";

    const limite = agregar(filtros.limit);
    const desplazamiento = agregar((filtros.page - 1) * filtros.limit);
    const { rows } = await ej.query(
        `SELECT ${SELECCION} ${UNIONES} ${donde}
         ORDER BY ${columna} ${sentido}${desempate}, s.id DESC
         LIMIT ${limite} OFFSET ${desplazamiento}`,
        parametros
    );

    return { filas: rows, total: total.rows[0].total };
}

export async function crear(datos, ej = pool) {
    const { rows } = await ej.query(
        `INSERT INTO solicitudes
            (codigo, cliente_id, sede_id, categoria_id, prioridad_id, estado_id, creada_por,
             descripcion, equipo_afectado, fecha_limite)
         VALUES (
            'SOL-' || to_char(now() AT TIME ZONE 'America/Guayaquil', 'YYYY') || '-' ||
                lpad(nextval('seq_codigo_solicitud')::text, 4, '0'),
            $1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
            datos.clienteId,
            datos.sedeId,
            datos.categoriaId,
            datos.prioridadId,
            datos.estadoId,
            datos.creadaPor,
            datos.descripcion,
            datos.equipoAfectado ?? null,
            datos.fechaLimite,
        ]
    );
    return rows[0].id;
}

export async function actualizar(id, cambios, ej = pool) {
    const { set, valores } = armarSet(
        cambios,
        ["estado_id", "resolucion", "resuelta_en", "cerrada_en", "alerta_vencimiento_enviada"],
        2
    );
    if (set === "") return;
    await ej.query(`UPDATE solicitudes SET ${set}, actualizada_en = now() WHERE id = $1`, [id, ...valores]);
}

export async function tocar(id, ej = pool) {
    await ej.query("UPDATE solicitudes SET actualizada_en = now() WHERE id = $1", [id]);
}

export async function buscarParaAlertaDeVencimiento(horasAlerta, ej = pool) {
    const { rows } = await ej.query(
        `SELECT ${SELECCION} ${UNIONES}
         WHERE NOT s.alerta_vencimiento_enviada
           AND s.resuelta_en IS NULL
           AND e.nombre <> 'cancelada'
           AND s.fecha_limite < now() + make_interval(hours => $1)
         FOR UPDATE OF s SKIP LOCKED`,
        [horasAlerta]
    );
    return rows;
}
