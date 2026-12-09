import { response_success, response_created, response_no_content } from "../responses/response.js";
import { validarId } from "../validators/comunes.js";
import {
    validarUsuarioNuevo,
    validarCambiosUsuario,
    validarNuevaPassword,
    validarFiltrosUsuarios,
} from "../validators/validator_usuarios.js";
import * as service_usuarios from "../services/service_usuarios.js";

export async function listarUsuarios(req, res) {
    const filtros = validarFiltrosUsuarios(req.query);
    return response_success(res, await service_usuarios.listarUsuarios(filtros));
}

export async function obtenerUsuario(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_usuarios.obtenerUsuario(id));
}

export async function crearUsuario(req, res) {
    const datos = validarUsuarioNuevo(req.body);
    const usuario = await service_usuarios.crearUsuario(datos);
    return response_created(res, usuario, `/api/usuarios/${usuario.id}`);
}

export async function actualizarUsuario(req, res) {
    const id = validarId(req.params.id);
    const cambios = validarCambiosUsuario(req.body);
    return response_success(res, await service_usuarios.actualizarUsuario(id, cambios, req.usuario));
}

export async function eliminarUsuario(req, res) {
    const id = validarId(req.params.id);
    await service_usuarios.eliminarUsuario(id, req.usuario);
    return response_no_content(res);
}

export async function restablecerPassword(req, res) {
    const id = validarId(req.params.id);
    const datos = validarNuevaPassword(req.body);
    await service_usuarios.restablecerPasswordDeUsuario(id, datos);
    return response_no_content(res);
}
