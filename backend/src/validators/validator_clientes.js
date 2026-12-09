import {
    exigirObjeto,
    cerrar,
    texto,
    email,
    password,
    ruc,
    booleano,
    leerPaginacion,
    leerTextoConsulta,
    leerBooleanoConsulta,
} from "./comunes.js";
import { ApiError } from "../errors/ApiError.js";

function validarTelefono(valor, errores) {
    const dato = texto(valor, "telefono", errores, { maximo: 20, opcional: true });
    if (dato !== undefined && !/^[0-9+\-\s()]{7,20}$/.test(dato)) {
        errores.push({ campo: "telefono", mensaje: "El teléfono solo puede tener números, espacios, guiones, paréntesis o +" });
        return undefined;
    }
    return dato;
}

export function validarSede(cuerpo, { parcial = false } = {}) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambios = {
        nombre: texto(datos.nombre, "nombre", errores, { maximo: 80, minimo: 2, opcional: parcial }),
        direccion: texto(datos.direccion, "direccion", errores, { maximo: 200, minimo: 5, opcional: parcial }),
        activa: booleano(datos.activa, "activa", errores, { opcional: true }),
    };
    cerrar(errores);
    if (parcial && Object.values(cambios).every((valor) => valor === undefined)) {
        throw new ApiError(400, "VALIDACION", "No se envió ningún campo para actualizar");
    }
    return cambios;
}

export function validarClienteNuevo(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cliente = {
        razonSocial: texto(datos.razon_social, "razon_social", errores, { maximo: 120, minimo: 3 }),
        ruc: ruc(datos.ruc, "ruc", errores),
        telefono: validarTelefono(datos.telefono, errores),
        email: email(datos.email, "email", errores),
        password: password(datos.password, "password", errores),
        sede: undefined,
    };
    if (datos.sede_principal !== undefined && datos.sede_principal !== null) {
        const sedeErrores = [];
        const sede = validarSedeSinLanzar(datos.sede_principal, sedeErrores);
        sedeErrores.forEach((error) => errores.push({ campo: `sede_principal.${error.campo}`, mensaje: error.mensaje }));
        cliente.sede = sede;
    }
    cerrar(errores);
    return cliente;
}

function validarSedeSinLanzar(valor, errores) {
    if (valor === null || typeof valor !== "object" || Array.isArray(valor)) {
        errores.push({ campo: "sede_principal", mensaje: "Debe ser un objeto" });
        return undefined;
    }
    return {
        nombre: texto(valor.nombre, "nombre", errores, { maximo: 80, minimo: 2 }),
        direccion: texto(valor.direccion, "direccion", errores, { maximo: 200, minimo: 5 }),
    };
}

export function validarCambiosCliente(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambios = {
        razon_social: texto(datos.razon_social, "razon_social", errores, { maximo: 120, minimo: 3, opcional: true }),
        ruc: datos.ruc === undefined ? undefined : ruc(datos.ruc, "ruc", errores),
        telefono: validarTelefono(datos.telefono, errores),
        email: email(datos.email, "email", errores, { opcional: true }),
        activo: booleano(datos.activo, "activo", errores, { opcional: true }),
    };
    cerrar(errores);
    if (Object.values(cambios).every((valor) => valor === undefined)) {
        throw new ApiError(400, "VALIDACION", "No se envió ningún campo para actualizar");
    }
    return cambios;
}

export function validarFiltrosClientes(consulta) {
    return {
        ...leerPaginacion(consulta),
        q: leerTextoConsulta(consulta.q, "q", 100),
        activo: leerBooleanoConsulta(consulta.activo, "activo"),
    };
}
