import { ApiError } from "../errors/ApiError.js";
import { leerIdConsulta, leerEnumConsulta, leerFechaConsulta } from "./comunes.js";

const MS_DIA = 86400000;
const UNIDADES = { dia: "day", semana: "week", mes: "month" };

export function validarFiltrosDashboard(consulta, ahora = new Date()) {
    const etiqueta = leerEnumConsulta(consulta.agrupar, "agrupar", Object.keys(UNIDADES)) ?? "dia";
    const agrupar = UNIDADES[etiqueta];
    let hasta = leerFechaConsulta(consulta.hasta, "hasta", { finDeDia: true });
    let desde = leerFechaConsulta(consulta.desde, "desde");

    if (!hasta) hasta = ahora.toISOString();
    if (!desde) desde = new Date(new Date(hasta).getTime() - 30 * MS_DIA).toISOString();

    const dias = (new Date(hasta) - new Date(desde)) / MS_DIA;
    if (dias < 0) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", "La fecha desde no puede ser posterior a la fecha hasta");
    }
    if (dias > 800) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", "El rango de fechas no puede superar 800 días");
    }
    if (etiqueta === "dia" && dias > 120) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", "Para rangos de más de 120 días agrupa por semana o mes");
    }

    return {
        desde,
        hasta,
        agrupar,
        etiquetaAgrupar: etiqueta,
        prioridadId: leerIdConsulta(consulta.prioridad_id, "prioridad_id"),
        categoriaId: leerIdConsulta(consulta.categoria_id, "categoria_id"),
        clienteId: leerIdConsulta(consulta.cliente_id, "cliente_id"),
        tecnicoId: leerIdConsulta(consulta.tecnico_id, "tecnico_id"),
    };
}
