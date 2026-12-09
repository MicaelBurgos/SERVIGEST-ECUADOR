import {
    exigirObjeto,
    cerrar,
    texto,
    entero,
    booleano,
    leerBooleanoConsulta,
    leerIdConsulta,
} from "./comunes.js";
import { ApiError } from "../errors/ApiError.js";

function exigirCambios(cambios) {
    if (Object.values(cambios).every((valor) => valor === undefined)) {
        throw new ApiError(400, "VALIDACION", "No se envió ningún campo para actualizar");
    }
    return cambios;
}

export function validarEspecialidadNueva(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const nombre = texto(datos.nombre, "nombre", errores, { maximo: 60, minimo: 3 });
    cerrar(errores);
    return { nombre };
}

export function validarCambiosEspecialidad(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambios = {
        nombre: texto(datos.nombre, "nombre", errores, { maximo: 60, minimo: 3, opcional: true }),
        activa: booleano(datos.activa, "activa", errores, { opcional: true }),
    };
    cerrar(errores);
    return exigirCambios(cambios);
}

export function validarCategoriaNueva(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const nombre = texto(datos.nombre, "nombre", errores, { maximo: 80, minimo: 3 });
    const especialidadId = entero(datos.especialidad_id, "especialidad_id", errores);
    cerrar(errores);
    return { nombre, especialidadId };
}

export function validarCambiosCategoria(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambios = {
        nombre: texto(datos.nombre, "nombre", errores, { maximo: 80, minimo: 3, opcional: true }),
        especialidad_id: entero(datos.especialidad_id, "especialidad_id", errores, { opcional: true }),
        activa: booleano(datos.activa, "activa", errores, { opcional: true }),
    };
    cerrar(errores);
    return exigirCambios(cambios);
}

export function validarPrioridadNueva(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const nombre = texto(datos.nombre, "nombre", errores, { maximo: 20, minimo: 3 });
    const plazoHoras = entero(datos.plazo_horas, "plazo_horas", errores, { maximo: 8760 });
    cerrar(errores);
    return { nombre, plazoHoras };
}

export function validarCambiosPrioridad(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambios = {
        nombre: texto(datos.nombre, "nombre", errores, { maximo: 20, minimo: 3, opcional: true }),
        plazo_horas: entero(datos.plazo_horas, "plazo_horas", errores, { maximo: 8760, opcional: true }),
        activa: booleano(datos.activa, "activa", errores, { opcional: true }),
    };
    cerrar(errores);
    return exigirCambios(cambios);
}

export function validarValorParametro(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const valor = entero(datos.valor, "valor", errores, { maximo: 100000 });
    cerrar(errores);
    return { valor };
}

export function validarClaveParametro(clave) {
    if (typeof clave !== "string" || !/^[a-z_]{3,60}$/.test(clave)) {
        throw new ApiError(400, "ID_INVALIDO", "La clave del parámetro no es válida");
    }
    return clave;
}

export function validarFiltrosCatalogo(consulta) {
    return {
        activa: leerBooleanoConsulta(consulta.activa, "activa"),
        especialidadId: leerIdConsulta(consulta.especialidad_id, "especialidad_id"),
    };
}
