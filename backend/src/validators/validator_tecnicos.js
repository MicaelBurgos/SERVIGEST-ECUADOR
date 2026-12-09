import {
    exigirObjeto,
    cerrar,
    texto,
    entero,
    email,
    password,
    booleano,
    leerPaginacion,
    leerTextoConsulta,
    leerBooleanoConsulta,
    leerIdConsulta,
} from "./comunes.js";
import { ApiError } from "../errors/ApiError.js";

export function validarTecnicoNuevo(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const tecnico = {
        nombre: texto(datos.nombre, "nombre", errores, { maximo: 100, minimo: 3 }),
        email: email(datos.email, "email", errores),
        password: password(datos.password, "password", errores),
        especialidadId: entero(datos.especialidad_id, "especialidad_id", errores),
        cargaMaxima: entero(datos.carga_maxima, "carga_maxima", errores, { maximo: 50, opcional: true }),
        disponible: booleano(datos.disponible, "disponible", errores, { opcional: true }),
    };
    cerrar(errores);
    return tecnico;
}

export function validarCambiosTecnico(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const cambios = {
        nombre: texto(datos.nombre, "nombre", errores, { maximo: 100, minimo: 3, opcional: true }),
        email: email(datos.email, "email", errores, { opcional: true }),
        especialidad_id: entero(datos.especialidad_id, "especialidad_id", errores, { opcional: true }),
        carga_maxima: entero(datos.carga_maxima, "carga_maxima", errores, { maximo: 50, opcional: true }),
        disponible: booleano(datos.disponible, "disponible", errores, { opcional: true }),
        activo: booleano(datos.activo, "activo", errores, { opcional: true }),
    };
    cerrar(errores);
    if (Object.values(cambios).every((valor) => valor === undefined)) {
        throw new ApiError(400, "VALIDACION", "No se envió ningún campo para actualizar");
    }
    return cambios;
}

export function validarFiltrosTecnicos(consulta) {
    return {
        ...leerPaginacion(consulta),
        q: leerTextoConsulta(consulta.q, "q", 100),
        especialidadId: leerIdConsulta(consulta.especialidad_id, "especialidad_id"),
        disponible: leerBooleanoConsulta(consulta.disponible, "disponible"),
        activo: leerBooleanoConsulta(consulta.activo, "activo"),
    };
}
