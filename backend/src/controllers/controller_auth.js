import { response_success, response_no_content } from "../responses/response.js";
import {
    validarLogin,
    validarRecuperar,
    validarRestablecer,
    validarCambioPassword,
    validarPerfil,
} from "../validators/validator_auth.js";
import * as service_auth from "../services/service_auth.js";

export async function login(req, res) {
    const datos = validarLogin(req.body);
    const sesion = await service_auth.iniciarSesion(datos);
    return response_success(res, sesion);
}

export async function logout(req, res) {
    await service_auth.cerrarSesion(req.usuario);
    return response_no_content(res);
}

export async function obtenerPerfil(req, res) {
    const perfil = await service_auth.obtenerPerfil(req.usuario.id);
    return response_success(res, perfil);
}

export async function actualizarPerfil(req, res) {
    const datos = validarPerfil(req.body);
    const perfil = await service_auth.actualizarPerfil(req.usuario.id, datos);
    return response_success(res, perfil);
}

export async function cambiarPassword(req, res) {
    const datos = validarCambioPassword(req.body);
    await service_auth.cambiarPassword(req.usuario.id, datos);
    return response_no_content(res);
}

export async function recuperar(req, res) {
    const datos = validarRecuperar(req.body);
    const resultado = await service_auth.solicitarRecuperacion(datos);
    return response_success(res, resultado);
}

export async function restablecer(req, res) {
    const datos = validarRestablecer(req.body);
    await service_auth.restablecerPassword(datos);
    return response_success(res, { mensaje: "La contraseña fue actualizada, ya puedes iniciar sesión" });
}
