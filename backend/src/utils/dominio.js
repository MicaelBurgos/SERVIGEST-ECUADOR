export const ROLES = ["administrador", "coordinador", "tecnico", "cliente"];

export const ESTADOS_CARGA = ["asignada", "en proceso", "pendiente de información"];

export const ESTADOS_SIN_RESOLVER = ["registrada", "aprobada", "asignada", "en proceso", "pendiente de información"];

export function listaSql(valores) {
    return valores.map((valor) => `'${valor.replace(/'/g, "''")}'`).join(", ");
}

export const SQL_CARGA_TECNICO = `(
    SELECT count(*)::int FROM asignaciones a
    JOIN solicitudes s ON s.id = a.solicitud_id
    JOIN estados e ON e.id = s.estado_id
    WHERE a.tecnico_id = t.id AND a.vigente AND e.nombre IN (${listaSql(ESTADOS_CARGA)})
)`;
