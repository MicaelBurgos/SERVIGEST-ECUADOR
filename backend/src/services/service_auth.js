import { ApiError } from "../errors/ApiError.js";
import { ejecutarTransaccion } from "../database/pool.js";
import * as repository_usuarios from "../repositories/repository_usuarios.js";
import * as repository_tokens from "../repositories/repository_tokens.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";
import {
    generarHash,
    compararClave,
    firmarToken,
    generarTokenAleatorio,
    resumir,
} from "../utils/seguridad.js";
import { config } from "../config/config.js";

function datosPublicos(usuario) {
    return {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        cliente_id: usuario.cliente_id ?? null,
        tecnico_id: usuario.tecnico_id ?? null,
    };
}

export async function iniciarSesion({ email, password }) {
    const usuario = await repository_usuarios.obtenerCredencialesPorEmail(email);
    const coincide = await compararClave(password, usuario?.password_hash);

    if (!usuario || !coincide) {
        throw new ApiError(401, "CREDENCIALES_INVALIDAS", "El correo o la contraseña son incorrectos");
    }

    if (!usuario.activo) {
        throw new ApiError(403, "CUENTA_INACTIVA", "La cuenta está desactivada, contacta al administrador");
    }

    const sesion = firmarToken(usuario);
    return { ...sesion, usuario: datosPublicos(usuario) };
}

export async function cerrarSesion(usuario) {
    await repository_tokens.revocar(usuario.jti, new Date(usuario.exp * 1000));
}

export async function obtenerPerfil(usuarioId) {
    const usuario = await repository_usuarios.obtenerPorId(usuarioId);
    return datosPublicos(usuario);
}

export async function actualizarPerfil(usuarioId, { nombre }) {
    await repository_usuarios.actualizar(usuarioId, { nombre });
    return obtenerPerfil(usuarioId);
}

export async function cambiarPassword(usuarioId, { passwordActual, passwordNueva }) {
    const hashActual = await repository_usuarios.obtenerHash(usuarioId);
    if (!(await compararClave(passwordActual, hashActual))) {
        throw new ApiError(401, "CREDENCIALES_INVALIDAS", "La contraseña actual es incorrecta");
    }
    if (passwordActual === passwordNueva) {
        throw new ApiError(422, "REGLA_DE_NEGOCIO", "La contraseña nueva debe ser distinta a la actual");
    }
    await repository_usuarios.actualizarPassword(usuarioId, await generarHash(passwordNueva));
}

export async function solicitarRecuperacion({ email }) {
    const respuesta = {
        mensaje: "Si el correo está registrado, se generó un enlace de restablecimiento con vigencia limitada",
    };

    const usuario = await repository_usuarios.obtenerCredencialesPorEmail(email);
    if (!usuario || !usuario.activo) {
        return respuesta;
    }

    const minutos = await repository_catalogos.obtenerValorParametro("minutos_vigencia_recuperacion");
    const token = generarTokenAleatorio();

    await ejecutarTransaccion(async (tx) => {
        await repository_tokens.invalidarRecuperacionesPrevias(usuario.id, tx);
        await repository_tokens.crearRecuperacion(usuario.id, resumir(token), minutos, tx);
    });

    if (config.mostrarTokenRecuperacion) {
        respuesta.token_recuperacion = token;
    }

    return respuesta;
}

export async function restablecerPassword({ token, passwordNueva }) {
    const hash = await generarHash(passwordNueva);

    await ejecutarTransaccion(async (tx) => {
        const registro = await repository_tokens.bloquearRecuperacionValida(resumir(token), tx);
        if (!registro) {
            throw new ApiError(400, "TOKEN_RECUPERACION_INVALIDO", "El enlace de restablecimiento no es válido o ya expiró");
        }
        await repository_usuarios.actualizarPassword(registro.usuario_id, hash, tx);
        await repository_tokens.marcarRecuperacionUsada(registro.id, tx);
    });
}
