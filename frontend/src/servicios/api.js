const BASE = import.meta.env.VITE_API_URL ?? "";
const CLAVE = "servigest_sesion";

let alExpirar = null;

export function registrarAlExpirar(funcion) {
    alExpirar = funcion;
}

export function leerSesion() {
    try {
        const crudo = sessionStorage.getItem(CLAVE);
        return crudo ? JSON.parse(crudo) : null;
    } catch {
        return null;
    }
}

export function guardarSesion(sesion) {
    try {
        sessionStorage.setItem(CLAVE, JSON.stringify(sesion));
    } catch {
        return;
    }
}

export function borrarSesion() {
    try {
        sessionStorage.removeItem(CLAVE);
    } catch {
        return;
    }
}

export class ErrorApi extends Error {
    constructor(estado, codigo, mensaje, detalles = []) {
        super(mensaje);
        this.estado = estado;
        this.codigo = codigo;
        this.detalles = detalles;
    }
}

function armarConsulta(parametros) {
    const consulta = new URLSearchParams();
    for (const [clave, valor] of Object.entries(parametros ?? {})) {
        if (valor !== "" && valor !== null && valor !== undefined) consulta.set(clave, valor);
    }
    const texto = consulta.toString();
    return texto ? `?${texto}` : "";
}

async function solicitar(metodo, ruta, { cuerpo, parametros, formData, publico } = {}) {
    const cabeceras = {};
    const sesion = leerSesion();
    if (sesion?.token && !publico) cabeceras.Authorization = `Bearer ${sesion.token}`;
    let datos;
    if (formData) {
        datos = formData;
    } else if (cuerpo !== undefined) {
        cabeceras["Content-Type"] = "application/json";
        datos = JSON.stringify(cuerpo);
    }
    let respuesta;
    try {
        respuesta = await fetch(`${BASE}${ruta}${armarConsulta(parametros)}`, { method: metodo, headers: cabeceras, body: datos });
    } catch {
        throw new ErrorApi(0, "SIN_CONEXION", "No se pudo conectar con el servidor. Verifique su conexión e intente de nuevo.");
    }
    if (respuesta.status === 204) return null;
    const tipo = respuesta.headers.get("content-type") ?? "";
    const contenido = tipo.includes("application/json") ? await respuesta.json() : await respuesta.text();
    if (!respuesta.ok) {
        const error = contenido?.error ?? {};
        if (respuesta.status === 401 && !publico && alExpirar) alExpirar();
        throw new ErrorApi(respuesta.status, error.codigo ?? "ERROR", error.mensaje ?? "Ocurrió un error inesperado", error.detalles ?? []);
    }
    return contenido;
}

export const api = {
    get: (ruta, parametros) => solicitar("GET", ruta, { parametros }),
    post: (ruta, cuerpo, opciones = {}) => solicitar("POST", ruta, { cuerpo: cuerpo ?? {}, ...opciones }),
    put: (ruta, cuerpo) => solicitar("PUT", ruta, { cuerpo }),
    patch: (ruta, cuerpo) => solicitar("PATCH", ruta, { cuerpo }),
    delete: (ruta) => solicitar("DELETE", ruta),
    subir: (ruta, formData) => solicitar("POST", ruta, { formData }),
};

export async function descargar(ruta, nombre, parametros) {
    const sesion = leerSesion();
    const respuesta = await fetch(`${BASE}${ruta}${armarConsulta(parametros)}`, {
        headers: sesion?.token ? { Authorization: `Bearer ${sesion.token}` } : {},
    });
    if (!respuesta.ok) {
        let mensaje = "No se pudo descargar el archivo";
        try {
            mensaje = (await respuesta.json()).error.mensaje;
        } catch {
            mensaje = "No se pudo descargar el archivo";
        }
        throw new ErrorApi(respuesta.status, "DESCARGA", mensaje);
    }
    const blob = await respuesta.blob();
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(enlace.href);
}

export function urlBase() {
    return BASE;
}
