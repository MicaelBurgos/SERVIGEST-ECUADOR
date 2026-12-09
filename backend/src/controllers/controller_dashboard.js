import { response_success } from "../responses/response.js";
import { validarFiltrosDashboard } from "../validators/validator_dashboard.js";
import * as service_dashboard from "../services/service_dashboard.js";

export async function obtenerIndicadores(req, res) {
    const filtros = validarFiltrosDashboard(req.query);
    return response_success(res, await service_dashboard.obtenerIndicadores(filtros, req.usuario));
}

export async function descargarReporte(req, res) {
    const filtros = validarFiltrosDashboard(req.query);
    const contenido = await service_dashboard.generarReporteCsv(filtros, req.usuario);
    res.type("text/csv; charset=utf-8");
    res.attachment("reporte_solicitudes.csv");
    return res.status(200).send(contenido);
}
