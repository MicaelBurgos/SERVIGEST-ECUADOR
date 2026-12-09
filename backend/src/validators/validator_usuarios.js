import {
    exigirObjeto,
    cerrar,
    texto,
    email,
    password,
    enumerado,
    booleano,
    leerPaginacion,
    leerTextoConsulta,
    leerEnumConsulta,
    leerBooleanoConsulta,
} from "./comunes.js";
import { ApiError } from "../errors/ApiError.js";
import { ROLES } from "../utils/dominio.js";

const ROLES_INTERNOS = ["administrador", "coordinador"];

export function validarUsuarioNuevo(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const nombre = texto(datos.nombre, "nombre", errores, { maximo: 100, minimo: 3 });
    const correo = email(datos.email, "email", errores);
    const clave = password(datos.password, "password", errores);
    const rol = enumerado(datos.rol, "rol", ROLES_INTERNOS, errores);
    cerrar(errores);
    return { nombre, email: correo, password: clave, rol };
}

export function validarCambiosUsuario(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambios = {
        nombre: texto(datos.nombre, "nombre", errores, { maximo: 100, minimo: 3, opcional: true }),
        email: email(datos.email, "email", errores, { opcional: true }),
        activo: booleano(datos.activo, "activo", errores, { opcional: true }),
        rol: enumerado(datos.rol, "rol", ROLES_INTERNOS, errores, { opcional: true }),
    };
    cerrar(errores);
    if (Object.values(cambios).every((valor) => valor === undefined)) {
        throw new ApiError(400, "VALIDACION", "No se envió ningún campo para actualizar");
    }
    return cambios;
}

export function validarNuevaPassword(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const clave = password(datos.password, "password", errores);
    cerrar(errores);
    return { password: clave };
}

export function validarFiltrosUsuarios(consulta) {
    return {
        ...leerPaginacion(consulta),
        q: leerTextoConsulta(consulta.q, "q", 100),
        rol: leerEnumConsulta(consulta.rol, "rol", ROLES),
        activo: leerBooleanoConsulta(consulta.activo, "activo"),
    };
}
