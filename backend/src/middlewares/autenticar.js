import { ApiError } from "../errors/ApiError.js";
import { verificarToken } from "../utils/seguridad.js";
import * as repository_usuarios from "../repositories/repository_usuarios.js";
import * as repository_tokens from "../repositories/repository_tokens.js";

export async function autenticar(req, res, next) {
    const cabecera = req.headers.authorization;
    if (!cabecera || !cabecera.startsWith("Bearer ")) {
        throw new ApiError(401, "NO_AUTENTICADO", "Debes iniciar sesión para acceder a este recurso");
    }

    let carga;
    try {
        carga = verificarToken(cabecera.slice(7));
    } catch {
        throw new ApiError(401, "TOKEN_INVALIDO", "La sesión no es válida o expiró");
    }

    if (carga.uso || !carga.jti) {
        throw new ApiError(401, "TOKEN_INVALIDO", "La sesión no es válida o expiró");
    }

    if (await repository_tokens.estaRevocado(carga.jti)) {
        throw new ApiError(401, "SESION_CERRADA", "La sesión fue cerrada, inicia sesión nuevamente");
    }

    const usuario = await repository_usuarios.obtenerPorId(Number(carga.sub));
    if (!usuario || !usuario.activo) {
        throw new ApiError(401, "CUENTA_INACTIVA", "La cuenta no existe o está desactivada");
    }

    req.usuario = { ...usuario, jti: carga.jti, exp: carga.exp };
    next();
}

export function autorizar(...rolesPermitidos) {
    return (req, res, next) => {
        if (!rolesPermitidos.includes(req.usuario.rol)) {
            throw new ApiError(403, "ACCESO_DENEGADO", "Tu rol no tiene permiso para esta operación");
        }
        next();
    };
}
