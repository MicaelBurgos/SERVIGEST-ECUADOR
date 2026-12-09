import { ApiError } from "../errors/ApiError.js";
import { ejecutarTransaccion } from "../database/pool.js";
import { generarHash } from "../utils/seguridad.js";
import { armarPaginacion } from "../validators/comunes.js";
import * as repository_usuarios from "../repositories/repository_usuarios.js";
import * as repository_clientes from "../repositories/repository_clientes.js";
import * as repository_tecnicos from "../repositories/repository_tecnicos.js";

async function obtenerExistente(id, ej) {
    const usuario = await repository_usuarios.obtenerPorId(id, ej);
    if (!usuario) {
        throw new ApiError(404, "USUARIO_NO_ENCONTRADO", "El usuario no existe");
    }
    return usuario;
}

async function exigirOtroAdministrador(usuario) {
    if (usuario.rol === "administrador" && usuario.activo) {
        const activos = await repository_usuarios.contarAdministradoresActivos();
        if (activos <= 1) {
            throw new ApiError(409, "ULTIMO_ADMINISTRADOR", "Debe existir al menos un administrador activo");
        }
    }
}

export async function listarUsuarios(filtros) {
    const { filas, total } = await repository_usuarios.listar(filtros);
    return { datos: filas, paginacion: armarPaginacion(filtros.page, filtros.limit, total) };
}

export async function obtenerUsuario(id) {
    return obtenerExistente(id);
}

export async function crearUsuario({ nombre, email, password, rol }) {
    const rolId = await repository_usuarios.obtenerIdRol(rol);
    const passwordHash = await generarHash(password);
    const id = await repository_usuarios.crear({ rolId, nombre, email, passwordHash });
    return repository_usuarios.obtenerPorId(id);
}

export async function actualizarUsuario(id, cambios, actor) {
    const usuario = await obtenerExistente(id);
    const esPropio = actor.id === id;
    const vinculado = usuario.cliente_id !== null || usuario.tecnico_id !== null;

    if (cambios.activo === false && esPropio) {
        throw new ApiError(409, "OPERACION_NO_PERMITIDA", "No puedes desactivar tu propia cuenta");
    }

    if (cambios.rol !== undefined && cambios.rol !== usuario.rol) {
        if (vinculado) {
            throw new ApiError(409, "OPERACION_NO_PERMITIDA", "El rol de un cliente o técnico no se puede cambiar desde aquí");
        }
        if (esPropio) {
            throw new ApiError(409, "OPERACION_NO_PERMITIDA", "No puedes cambiar tu propio rol");
        }
        await exigirOtroAdministrador(usuario);
    }

    if (cambios.activo === false && usuario.activo) {
        await exigirOtroAdministrador(usuario);
        if (usuario.tecnico_id !== null) {
            const carga = await repository_tecnicos.contarCargaActual(usuario.tecnico_id);
            if (carga > 0) {
                throw new ApiError(409, "TECNICO_CON_CARGA", "El técnico tiene solicitudes en curso, reasígnalas antes de desactivarlo");
            }
        }
        if (usuario.cliente_id !== null) {
            const abiertas = await repository_clientes.contarSolicitudesAbiertas(usuario.cliente_id);
            if (abiertas > 0) {
                throw new ApiError(409, "CLIENTE_CON_SOLICITUDES", "El cliente tiene solicitudes abiertas, no se puede desactivar");
            }
        }
    }

    await ejecutarTransaccion(async (tx) => {
        const aplicar = { nombre: cambios.nombre, email: cambios.email, activo: cambios.activo };
        if (cambios.rol !== undefined) {
            aplicar.rol_id = await repository_usuarios.obtenerIdRol(cambios.rol, tx);
        }
        await repository_usuarios.actualizar(id, aplicar, tx);
        if (cambios.activo !== undefined) {
            if (usuario.cliente_id !== null) {
                await repository_clientes.actualizar(usuario.cliente_id, { activo: cambios.activo }, tx);
            }
            if (usuario.tecnico_id !== null) {
                await repository_tecnicos.actualizar(usuario.tecnico_id, { activo: cambios.activo }, tx);
            }
        }
    });

    return repository_usuarios.obtenerPorId(id);
}

export async function eliminarUsuario(id, actor) {
    const usuario = await obtenerExistente(id);

    if (actor.id === id) {
        throw new ApiError(409, "OPERACION_NO_PERMITIDA", "No puedes eliminar tu propia cuenta");
    }
    if (usuario.cliente_id !== null || usuario.tecnico_id !== null) {
        throw new ApiError(409, "USUARIO_VINCULADO", "El usuario pertenece a un cliente o técnico, elimínalo desde su módulo");
    }
    await exigirOtroAdministrador(usuario);

    try {
        await repository_usuarios.eliminar(id);
    } catch (error) {
        if (error.code === "23503") {
            throw new ApiError(409, "RESTRICCION_REFERENCIAL", "El usuario tiene historial o registros asociados, desactívalo en lugar de eliminarlo");
        }
        throw error;
    }
}

export async function restablecerPasswordDeUsuario(id, { password }) {
    await obtenerExistente(id);
    await repository_usuarios.actualizarPassword(id, await generarHash(password));
}
