import { ApiError } from "../errors/ApiError.js";

export const ENTERO_MAXIMO = 2147483647;
const PATRON_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

export function validarId(valor, nombre = "id") {
    const texto = String(valor);
    if (!/^[1-9]\d{0,9}$/.test(texto) || Number(texto) > ENTERO_MAXIMO) {
        throw new ApiError(400, "ID_INVALIDO", `El ${nombre} debe ser un entero positivo`);
    }
    return Number(texto);
}

export function exigirObjeto(cuerpo) {
    if (cuerpo === null || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
        throw new ApiError(400, "CUERPO_INVALIDO", "El cuerpo debe ser un objeto JSON");
    }
    return cuerpo;
}

export function cerrar(errores) {
    if (errores.length > 0) {
        throw new ApiError(400, "VALIDACION", "Los datos enviados no son válidos", errores);
    }
}

function faltante(valor) {
    return valor === undefined || valor === null;
}

export function texto(valor, campo, errores, { maximo = 255, minimo = 1, opcional = false } = {}) {
    if (faltante(valor)) {
        if (!opcional) errores.push({ campo, mensaje: "Es obligatorio" });
        return undefined;
    }
    if (typeof valor !== "string") {
        errores.push({ campo, mensaje: "Debe ser texto" });
        return undefined;
    }
    const limpio = valor.trim();
    if (limpio === "" && opcional) return undefined;
    if (limpio.length < minimo) {
        errores.push({ campo, mensaje: minimo === 1 ? "Es obligatorio" : `Debe tener al menos ${minimo} caracteres` });
        return undefined;
    }
    if (limpio.length > maximo) {
        errores.push({ campo, mensaje: `No puede superar ${maximo} caracteres` });
        return undefined;
    }
    return limpio;
}

export function entero(valor, campo, errores, { minimo = 1, maximo = ENTERO_MAXIMO, opcional = false } = {}) {
    if (faltante(valor)) {
        if (!opcional) errores.push({ campo, mensaje: "Es obligatorio" });
        return undefined;
    }
    if (typeof valor !== "number" || !Number.isInteger(valor) || valor < minimo || valor > maximo) {
        errores.push({ campo, mensaje: `Debe ser un entero entre ${minimo} y ${maximo}` });
        return undefined;
    }
    return valor;
}

export function booleano(valor, campo, errores, { opcional = false } = {}) {
    if (faltante(valor)) {
        if (!opcional) errores.push({ campo, mensaje: "Es obligatorio" });
        return undefined;
    }
    if (typeof valor !== "boolean") {
        errores.push({ campo, mensaje: "Debe ser verdadero o falso" });
        return undefined;
    }
    return valor;
}

export function email(valor, campo, errores, { opcional = false } = {}) {
    const dato = texto(valor, campo, errores, { maximo: 120, opcional });
    if (dato === undefined) return undefined;
    if (!PATRON_EMAIL.test(dato)) {
        errores.push({ campo, mensaje: "No es un correo electrónico válido" });
        return undefined;
    }
    return dato.toLowerCase();
}

export function enumerado(valor, campo, permitidos, errores, { opcional = false } = {}) {
    if (faltante(valor)) {
        if (!opcional) errores.push({ campo, mensaje: "Es obligatorio" });
        return undefined;
    }
    if (!permitidos.includes(valor)) {
        errores.push({ campo, mensaje: `Debe ser uno de: ${permitidos.join(", ")}` });
        return undefined;
    }
    return valor;
}

export function password(valor, campo, errores) {
    if (typeof valor !== "string" || valor === "") {
        errores.push({ campo, mensaje: "Es obligatorio" });
        return undefined;
    }
    const problemas = [];
    if (valor.length < 8) problemas.push("al menos 8 caracteres");
    if (Buffer.byteLength(valor) > 72) problemas.push("máximo 72 bytes");
    if (!/[a-z]/.test(valor)) problemas.push("una minúscula");
    if (!/[A-Z]/.test(valor)) problemas.push("una mayúscula");
    if (!/\d/.test(valor)) problemas.push("un número");
    if (problemas.length > 0) {
        errores.push({ campo, mensaje: `La contraseña debe tener ${problemas.join(", ")}` });
        return undefined;
    }
    return valor;
}

export function ruc(valor, campo, errores) {
    const dato = texto(valor, campo, errores, { maximo: 13 });
    if (dato === undefined) return undefined;
    if (!/^\d{13}$/.test(dato)) {
        errores.push({ campo, mensaje: "Debe tener exactamente 13 dígitos" });
        return undefined;
    }
    return dato;
}

function enteroDeConsulta(valor, nombre, minimo, maximo) {
    if (typeof valor !== "string" || !/^\d{1,9}$/.test(valor)) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", `El parámetro ${nombre} debe ser un número entero`);
    }
    const numero = Number(valor);
    if (numero < minimo || numero > maximo) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", `El parámetro ${nombre} debe estar entre ${minimo} y ${maximo}`);
    }
    return numero;
}

export function leerPaginacion(consulta, limiteMaximo = 50) {
    const page = consulta.page === undefined ? 1 : enteroDeConsulta(consulta.page, "page", 1, 1000000);
    const limit = consulta.limit === undefined ? 10 : enteroDeConsulta(consulta.limit, "limit", 1, limiteMaximo);
    return { page, limit };
}

export function leerIdConsulta(valor, nombre) {
    if (valor === undefined) return undefined;
    return enteroDeConsulta(valor, nombre, 1, ENTERO_MAXIMO);
}

export function leerBooleanoConsulta(valor, nombre) {
    if (valor === undefined) return undefined;
    if (valor === "true") return true;
    if (valor === "false") return false;
    throw new ApiError(400, "PARAMETRO_INVALIDO", `El parámetro ${nombre} debe ser true o false`);
}

export function leerTextoConsulta(valor, nombre, maximo = 100) {
    if (valor === undefined) return undefined;
    if (typeof valor !== "string" || valor.length > maximo) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", `El parámetro ${nombre} no es válido`);
    }
    const limpio = valor.trim();
    return limpio === "" ? undefined : limpio;
}

export function leerEnumConsulta(valor, nombre, permitidos) {
    if (valor === undefined) return undefined;
    if (!permitidos.includes(valor)) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", `El parámetro ${nombre} debe ser uno de: ${permitidos.join(", ")}`);
    }
    return valor;
}

export function leerFechaConsulta(valor, nombre, { finDeDia = false } = {}) {
    if (valor === undefined || valor === "") return undefined;
    if (typeof valor !== "string" || !PATRON_FECHA.test(valor) || Number.isNaN(Date.parse(valor))) {
        throw new ApiError(400, "PARAMETRO_INVALIDO", `El parámetro ${nombre} debe ser una fecha válida (AAAA-MM-DD)`);
    }
    if (valor.length === 10) {
        return finDeDia ? `${valor}T23:59:59.999-05:00` : `${valor}T00:00:00.000-05:00`;
    }
    return valor;
}

export function armarPaginacion(page, limit, total) {
    return { page, limit, total, paginas: Math.max(1, Math.ceil(total / limit)) };
}
