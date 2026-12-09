import { response_success, response_created, response_no_content } from "../responses/response.js";
import { validarId } from "../validators/comunes.js";
import {
    validarEspecialidadNueva,
    validarCambiosEspecialidad,
    validarCategoriaNueva,
    validarCambiosCategoria,
    validarPrioridadNueva,
    validarCambiosPrioridad,
    validarValorParametro,
    validarClaveParametro,
    validarFiltrosCatalogo,
} from "../validators/validator_catalogos.js";
import * as service_catalogos from "../services/service_catalogos.js";

export async function listarEstados(req, res) {
    return response_success(res, await service_catalogos.listarEstados());
}

export async function listarEspecialidades(req, res) {
    const { activa } = validarFiltrosCatalogo(req.query);
    return response_success(res, await service_catalogos.listarEspecialidades({ activa }));
}

export async function obtenerEspecialidad(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_catalogos.obtenerEspecialidad(id));
}

export async function crearEspecialidad(req, res) {
    const datos = validarEspecialidadNueva(req.body);
    const creada = await service_catalogos.crearEspecialidad(datos);
    return response_created(res, creada, `/api/especialidades/${creada.id}`);
}

export async function actualizarEspecialidad(req, res) {
    const id = validarId(req.params.id);
    const cambios = validarCambiosEspecialidad(req.body);
    return response_success(res, await service_catalogos.actualizarEspecialidad(id, cambios));
}

export async function eliminarEspecialidad(req, res) {
    const id = validarId(req.params.id);
    await service_catalogos.eliminarEspecialidad(id);
    return response_no_content(res);
}

export async function listarCategorias(req, res) {
    const filtros = validarFiltrosCatalogo(req.query);
    return response_success(res, await service_catalogos.listarCategorias(filtros));
}

export async function obtenerCategoria(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_catalogos.obtenerCategoria(id));
}

export async function crearCategoria(req, res) {
    const datos = validarCategoriaNueva(req.body);
    const creada = await service_catalogos.crearCategoria(datos);
    return response_created(res, creada, `/api/categorias/${creada.id}`);
}

export async function actualizarCategoria(req, res) {
    const id = validarId(req.params.id);
    const cambios = validarCambiosCategoria(req.body);
    return response_success(res, await service_catalogos.actualizarCategoria(id, cambios));
}

export async function eliminarCategoria(req, res) {
    const id = validarId(req.params.id);
    await service_catalogos.eliminarCategoria(id);
    return response_no_content(res);
}

export async function listarPrioridades(req, res) {
    const { activa } = validarFiltrosCatalogo(req.query);
    return response_success(res, await service_catalogos.listarPrioridades({ activa }));
}

export async function obtenerPrioridad(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_catalogos.obtenerPrioridad(id));
}

export async function crearPrioridad(req, res) {
    const datos = validarPrioridadNueva(req.body);
    const creada = await service_catalogos.crearPrioridad(datos);
    return response_created(res, creada, `/api/prioridades/${creada.id}`);
}

export async function actualizarPrioridad(req, res) {
    const id = validarId(req.params.id);
    const cambios = validarCambiosPrioridad(req.body);
    return response_success(res, await service_catalogos.actualizarPrioridad(id, cambios));
}

export async function eliminarPrioridad(req, res) {
    const id = validarId(req.params.id);
    await service_catalogos.eliminarPrioridad(id);
    return response_no_content(res);
}

export async function listarParametros(req, res) {
    return response_success(res, await service_catalogos.listarParametros());
}

export async function actualizarParametro(req, res) {
    const clave = validarClaveParametro(req.params.clave);
    const { valor } = validarValorParametro(req.body);
    return response_success(res, await service_catalogos.actualizarParametro(clave, valor));
}
