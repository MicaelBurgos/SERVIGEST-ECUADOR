import {
    exigirObjeto,
    cerrar,
    texto,
    entero,
    enumerado,
    leerPaginacion,
    leerIdConsulta,
    leerTextoConsulta,
    leerEnumConsulta,
    leerFechaConsulta,
} from "./comunes.js";
import { ApiError } from "../errors/ApiError.js";
import { NOMBRES_ESTADOS } from "../services/maquina_estados.js";

export const PLAZOS = ["vencida", "proxima_a_vencer", "en_plazo"];

export function validarSolicitudNueva(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const solicitud = {
        categoriaId: entero(datos.categoria_id, "categoria_id", errores),
        prioridadId: entero(datos.prioridad_id, "prioridad_id", errores),
        sedeId: entero(datos.sede_id, "sede_id", errores),
        descripcion: texto(datos.descripcion, "descripcion", errores, { maximo: 2000, minimo: 10 }),
        equipoAfectado: texto(datos.equipo_afectado, "equipo_afectado", errores, { maximo: 120, opcional: true }),
        clienteId: entero(datos.cliente_id, "cliente_id", errores, { opcional: true }),
    };
    cerrar(errores);
    return solicitud;
}

export function validarCambioEstado(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambio = {
        estado: enumerado(datos.estado, "estado", NOMBRES_ESTADOS, errores),
        comentario: texto(datos.comentario, "comentario", errores, { maximo: 1000, minimo: 5, opcional: true }),
        resolucion: texto(datos.resolucion, "resolucion", errores, { maximo: 2000, minimo: 10, opcional: true }),
    };
    cerrar(errores);
    return cambio;
}

export function validarAsignacion(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const asignacion = {
        tecnicoId: entero(datos.tecnico_id, "tecnico_id", errores),
        justificacion: texto(datos.justificacion, "justificacion", errores, { maximo: 500, minimo: 5 }),
    };
    cerrar(errores);
    return asignacion;
}

export function validarComentario(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const texto_ = texto(datos.texto, "texto", errores, { maximo: 1000, minimo: 2 });
    cerrar(errores);
    return { texto: texto_ };
}

export function validarFiltrosSolicitudes(consulta) {
    const filtros = {
        ...leerPaginacion(consulta),
        estado: leerEnumConsulta(consulta.estado, "estado", NOMBRES_ESTADOS),
        prioridadId: leerIdConsulta(consulta.prioridad_id, "prioridad_id"),
        categoriaId: leerIdConsulta(consulta.categoria_id, "categoria_id"),
        clienteId: leerIdConsulta(consulta.cliente_id, "cliente_id"),
        tecnicoId: leerIdConsulta(consulta.tecnico_id, "tecnico_id"),
        desde: leerFechaConsulta(consulta.desde, "desde"),
        hasta: leerFechaConsulta(consulta.hasta, "hasta", { finDeDia: true }),
        q: leerTextoConsulta(consulta.q, "q", 100),
        plazo: leerEnumConsulta(consulta.plazo, "plazo", PLAZOS),
        orden: leerEnumConsulta(consulta.orden, "orden", ["creada_en", "fecha_limite", "prioridad", "codigo"]),
        sentido: leerEnumConsulta(consulta.sentido, "sentido", ["asc", "desc"]),
    };
    if (filtros.desde && filtros.hasta && new Date(filtros.desde) > new Date(filtros.hasta)) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", "La fecha desde no puede ser posterior a la fecha hasta");
    }
    return filtros;
}
