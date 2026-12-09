import { pool } from "../database/pool.js";
import { ESTADOS_SIN_RESOLVER, SQL_CARGA_TECNICO, listaSql } from "../utils/dominio.js";
import { config } from "../config/config.js";

const UNIONES = `
    FROM solicitudes s
    JOIN estados e ON e.id = s.estado_id
    JOIN prioridades p ON p.id = s.prioridad_id
    JOIN categorias_servicio ca ON ca.id = s.categoria_id
    JOIN clientes c ON c.id = s.cliente_id
    LEFT JOIN asignaciones a ON a.solicitud_id = s.id AND a.vigente`;

const SIN_RESOLVER = `s.resuelta_en IS NULL AND e.nombre <> 'cancelada'`;

function armarFiltros(alcance, filtros, { conFechas }) {
    const condiciones = [];
    const parametros = [];
    const agregar = (valor) => {
        parametros.push(valor);
        return `$${parametros.length}`;
    };

    if (alcance.clienteId !== undefined) condiciones.push(`s.cliente_id = ${agregar(alcance.clienteId)}`);
    if (alcance.tecnicoId !== undefined) condiciones.push(`a.tecnico_id = ${agregar(alcance.tecnicoId)}`);
    if (filtros.prioridadId) condiciones.push(`s.prioridad_id = ${agregar(filtros.prioridadId)}`);
    if (filtros.categoriaId) condiciones.push(`s.categoria_id = ${agregar(filtros.categoriaId)}`);
    if (filtros.clienteId) condiciones.push(`s.cliente_id = ${agregar(filtros.clienteId)}`);
    if (filtros.tecnicoId) condiciones.push(`a.tecnico_id = ${agregar(filtros.tecnicoId)}`);
    if (conFechas) {
        condiciones.push(`s.creada_en >= ${agregar(filtros.desde)}`);
        condiciones.push(`s.creada_en <= ${agregar(filtros.hasta)}`);
    }

    return { donde: condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "", parametros };
}

export async function totales(alcance, filtros, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: true });
    const { rows } = await ej.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE e.nombre IN (${listaSql(ESTADOS_SIN_RESOLVER)}))::int AS abiertas,
                count(*) FILTER (WHERE s.resuelta_en IS NOT NULL)::int AS resueltas,
                count(*) FILTER (WHERE e.nombre = 'cerrada')::int AS cerradas,
                count(*) FILTER (WHERE e.nombre = 'cancelada')::int AS canceladas,
                count(*) FILTER (WHERE s.resuelta_en IS NOT NULL AND s.resuelta_en <= s.fecha_limite)::int AS resueltas_a_tiempo,
                round((avg(extract(epoch FROM (s.resuelta_en - s.creada_en)) / 3600)
                    FILTER (WHERE s.resuelta_en IS NOT NULL))::numeric, 1)::float AS tiempo_promedio_horas
         ${UNIONES} ${donde}`,
        parametros
    );
    return rows[0];
}

export async function porEstado(alcance, filtros, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: true });
    const { rows } = await ej.query(
        `SELECT e.nombre AS estado, count(*)::int AS total ${UNIONES} ${donde} GROUP BY e.nombre`,
        parametros
    );
    return rows;
}

export async function porPrioridad(alcance, filtros, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: true });
    const { rows } = await ej.query(
        `SELECT p.id AS prioridad_id, p.nombre AS prioridad, count(*)::int AS total,
                count(*) FILTER (WHERE s.resuelta_en IS NOT NULL)::int AS resueltas,
                count(*) FILTER (WHERE s.resuelta_en IS NOT NULL AND s.resuelta_en <= s.fecha_limite)::int AS resueltas_a_tiempo,
                round((avg(extract(epoch FROM (s.resuelta_en - s.creada_en)) / 3600)
                    FILTER (WHERE s.resuelta_en IS NOT NULL))::numeric, 1)::float AS tiempo_promedio_horas
         ${UNIONES} ${donde} GROUP BY p.id, p.nombre`,
        parametros
    );
    return rows;
}

export async function porCategoria(alcance, filtros, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: true });
    const { rows } = await ej.query(
        `SELECT ca.id AS categoria_id, ca.nombre AS categoria, count(*)::int AS total
         ${UNIONES} ${donde} GROUP BY ca.id, ca.nombre ORDER BY total DESC, ca.nombre`,
        parametros
    );
    return rows;
}

export async function alertasDePlazo(alcance, filtros, horasAlerta, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: false });
    parametros.push(horasAlerta);
    const horas = `$${parametros.length}`;
    const prefijo = donde === "" ? "WHERE" : `${donde} AND`;
    const { rows } = await ej.query(
        `SELECT count(*) FILTER (WHERE s.fecha_limite < now())::int AS vencidas,
                count(*) FILTER (WHERE s.fecha_limite >= now()
                    AND s.fecha_limite < now() + make_interval(hours => ${horas}))::int AS proximas_a_vencer
         ${UNIONES} ${prefijo} ${SIN_RESOLVER}`,
        parametros
    );
    return rows[0];
}

export async function listaDeVencimientos(alcance, filtros, horasAlerta, limite, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: false });
    parametros.push(horasAlerta, limite);
    const horas = `$${parametros.length - 1}`;
    const tope = `$${parametros.length}`;
    const prefijo = donde === "" ? "WHERE" : `${donde} AND`;
    const { rows } = await ej.query(
        `SELECT s.id, s.codigo, c.razon_social AS cliente, p.nombre AS prioridad, e.nombre AS estado,
                s.fecha_limite, ut.nombre AS tecnico,
                (s.fecha_limite < now()) AS vencida
         ${UNIONES}
         LEFT JOIN tecnicos t ON t.id = a.tecnico_id
         LEFT JOIN usuarios ut ON ut.id = t.usuario_id
         ${prefijo} ${SIN_RESOLVER}
           AND s.fecha_limite < now() + make_interval(hours => ${horas})
         ORDER BY s.fecha_limite ASC, s.id
         LIMIT ${tope}`,
        parametros
    );
    return rows;
}

export async function cargaPorTecnico(alcance, filtros, ej = pool) {
    const condiciones = ["t.activo"];
    const parametros = [];
    if (alcance.tecnicoId !== undefined) {
        parametros.push(alcance.tecnicoId);
        condiciones.push(`t.id = $${parametros.length}`);
    }
    if (filtros.tecnicoId) {
        parametros.push(filtros.tecnicoId);
        condiciones.push(`t.id = $${parametros.length}`);
    }
    const { rows } = await ej.query(
        `SELECT t.id AS tecnico_id, u.nombre AS tecnico, es.nombre AS especialidad, t.disponible,
                t.carga_maxima, ${SQL_CARGA_TECNICO} AS carga_actual
         FROM tecnicos t
         JOIN usuarios u ON u.id = t.usuario_id
         JOIN especialidades es ON es.id = t.especialidad_id
         WHERE ${condiciones.join(" AND ")}
         ORDER BY u.nombre`,
        parametros
    );
    return rows;
}

export async function evolucion(alcance, filtros, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: false });
    const unidad = filtros.agrupar;
    const zona = config.zonaHoraria;
    parametros.push(filtros.desde, filtros.hasta);
    const desde = `$${parametros.length - 1}`;
    const hasta = `$${parametros.length}`;
    const { rows } = await ej.query(
        `WITH base AS (
            SELECT s.creada_en, s.resuelta_en ${UNIONES} ${donde}
         ),
         serie AS (
            SELECT generate_series(
                date_trunc('${unidad}', ${desde}::timestamptz AT TIME ZONE '${zona}'),
                date_trunc('${unidad}', ${hasta}::timestamptz AT TIME ZONE '${zona}'),
                '1 ${unidad}'::interval
            ) AS periodo
         )
         SELECT to_char(serie.periodo, 'YYYY-MM-DD') AS periodo,
                (SELECT count(*)::int FROM base b
                  WHERE b.creada_en >= ${desde}::timestamptz AND b.creada_en <= ${hasta}::timestamptz
                    AND date_trunc('${unidad}', b.creada_en AT TIME ZONE '${zona}') = serie.periodo) AS creadas,
                (SELECT count(*)::int FROM base b
                  WHERE b.resuelta_en IS NOT NULL
                    AND b.resuelta_en >= ${desde}::timestamptz AND b.resuelta_en <= ${hasta}::timestamptz
                    AND date_trunc('${unidad}', b.resuelta_en AT TIME ZONE '${zona}') = serie.periodo) AS resueltas
         FROM serie ORDER BY serie.periodo`,
        parametros
    );
    return rows;
}

export async function detalleParaReporte(alcance, filtros, limite, ej = pool) {
    const { donde, parametros } = armarFiltros(alcance, filtros, { conFechas: true });
    parametros.push(limite);
    const { rows } = await ej.query(
        `SELECT s.codigo, c.razon_social AS cliente, ca.nombre AS categoria, p.nombre AS prioridad,
                e.nombre AS estado, ut.nombre AS tecnico, s.creada_en, s.fecha_limite, s.resuelta_en, s.cerrada_en
         ${UNIONES}
         LEFT JOIN tecnicos t ON t.id = a.tecnico_id
         LEFT JOIN usuarios ut ON ut.id = t.usuario_id
         ${donde}
         ORDER BY s.creada_en DESC, s.id DESC
         LIMIT $${parametros.length}`,
        parametros
    );
    return rows;
}
