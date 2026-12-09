import * as repository_dashboard from "../repositories/repository_dashboard.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";
import { describirPlazo } from "./plazos.js";

function alcanceDe(usuario) {
    if (usuario.rol === "cliente") return { clienteId: usuario.cliente_id };
    if (usuario.rol === "tecnico") return { tecnicoId: usuario.tecnico_id };
    return {};
}

function porcentaje(parte, total) {
    if (!total) return null;
    return Math.round((parte / total) * 1000) / 10;
}

export async function obtenerIndicadores(filtros, usuario) {
    const alcance = alcanceDe(usuario);
    const horasAlerta = await repository_catalogos.obtenerValorParametro("horas_alerta_vencimiento");

    const [totales, estadosFilas, prioridadesFilas, categorias, alertas, vencimientos, carga, evolucion, estados, prioridades] =
        await Promise.all([
            repository_dashboard.totales(alcance, filtros),
            repository_dashboard.porEstado(alcance, filtros),
            repository_dashboard.porPrioridad(alcance, filtros),
            repository_dashboard.porCategoria(alcance, filtros),
            repository_dashboard.alertasDePlazo(alcance, filtros, horasAlerta),
            repository_dashboard.listaDeVencimientos(alcance, filtros, horasAlerta, 10),
            usuario.rol === "cliente" ? [] : repository_dashboard.cargaPorTecnico(alcance, filtros),
            repository_dashboard.evolucion(alcance, filtros),
            repository_catalogos.listarEstados(),
            repository_catalogos.listarPrioridades(),
        ]);

    const porEstado = estados.map((estado) => ({
        estado: estado.nombre,
        total: estadosFilas.find((fila) => fila.estado === estado.nombre)?.total ?? 0,
    }));

    const porPrioridad = prioridades.map((prioridad) => {
        const fila = prioridadesFilas.find((item) => item.prioridad_id === prioridad.id);
        return {
            prioridad: prioridad.nombre,
            plazo_horas: prioridad.plazo_horas,
            total: fila?.total ?? 0,
            resueltas: fila?.resueltas ?? 0,
            tiempo_promedio_horas: fila?.tiempo_promedio_horas ?? null,
            cumplimiento_pct: porcentaje(fila?.resueltas_a_tiempo ?? 0, fila?.resueltas ?? 0),
        };
    });

    return {
        periodo: { desde: filtros.desde, hasta: filtros.hasta, agrupar: filtros.etiquetaAgrupar },
        alcance: usuario.rol,
        resumen: {
            total: totales.total,
            abiertas: totales.abiertas,
            resueltas: totales.resueltas,
            cerradas: totales.cerradas,
            canceladas: totales.canceladas,
            tiempo_promedio_resolucion_horas: totales.tiempo_promedio_horas,
        },
        cumplimiento: {
            resueltas: totales.resueltas,
            a_tiempo: totales.resueltas_a_tiempo,
            fuera_de_plazo: totales.resueltas - totales.resueltas_a_tiempo,
            porcentaje: porcentaje(totales.resueltas_a_tiempo, totales.resueltas),
        },
        vencimientos: {
            horas_alerta: horasAlerta,
            vencidas: alertas.vencidas,
            proximas_a_vencer: alertas.proximas_a_vencer,
            lista: vencimientos.map((fila) => ({
                ...fila,
                plazo: describirPlazo(
                    { estado: fila.estado, fecha_limite: fila.fecha_limite, resuelta_en: null },
                    horasAlerta
                ),
            })),
        },
        por_estado: porEstado,
        por_prioridad: porPrioridad,
        por_categoria: categorias,
        carga_tecnicos: carga.map((fila) => ({
            ...fila,
            utilizacion_pct: porcentaje(fila.carga_actual, fila.carga_maxima),
        })),
        evolucion,
    };
}

function celda(valor) {
    if (valor === null || valor === undefined) return "";
    let texto = valor instanceof Date ? valor.toISOString() : String(valor);
    if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
    return /[",\n\r;]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export async function generarReporteCsv(filtros, usuario) {
    const filas = await repository_dashboard.detalleParaReporte(alcanceDe(usuario), filtros, 5000);
    const cabecera = ["codigo", "cliente", "categoria", "prioridad", "estado", "tecnico", "creada_en", "fecha_limite", "resuelta_en", "cerrada_en"];
    const lineas = [cabecera.join(",")];
    for (const fila of filas) {
        lineas.push(cabecera.map((columna) => celda(fila[columna])).join(","));
    }
    return `﻿${lineas.join("\r\n")}\r\n`;
}
