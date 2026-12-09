import { ApiError } from "../errors/ApiError.js";
import { ejecutarTransaccion } from "../database/pool.js";
import { generarHash } from "../utils/seguridad.js";
import { armarPaginacion } from "../validators/comunes.js";
import * as repository_usuarios from "../repositories/repository_usuarios.js";
import * as repository_clientes from "../repositories/repository_clientes.js";

async function obtenerExistente(id, ej) {
    const cliente = await repository_clientes.obtener(id, ej);
    if (!cliente) {
        throw new ApiError(404, "CLIENTE_NO_ENCONTRADO", "El cliente no existe");
    }
    return cliente;
}

export async function listarClientes(filtros) {
    const { filas, total } = await repository_clientes.listar(filtros);
    return { datos: filas, paginacion: armarPaginacion(filtros.page, filtros.limit, total) };
}

export async function obtenerCliente(id) {
    return obtenerExistente(id);
}

export async function crearCliente(datos) {
    const passwordHash = await generarHash(datos.password);

    const id = await ejecutarTransaccion(async (tx) => {
        const rolId = await repository_usuarios.obtenerIdRol("cliente", tx);
        const usuarioId = await repository_usuarios.crear(
            { rolId, nombre: datos.razonSocial, email: datos.email, passwordHash },
            tx
        );
        const clienteId = await repository_clientes.crear(
            { usuarioId, razonSocial: datos.razonSocial, ruc: datos.ruc, telefono: datos.telefono },
            tx
        );
        if (datos.sede) {
            await repository_clientes.crearSede({ clienteId, ...datos.sede }, tx);
        }
        return clienteId;
    });

    return repository_clientes.obtener(id);
}

export async function actualizarCliente(id, cambios) {
    const cliente = await obtenerExistente(id);

    if (cambios.activo === false && cliente.activo) {
        const abiertas = await repository_clientes.contarSolicitudesAbiertas(id);
        if (abiertas > 0) {
            throw new ApiError(409, "CLIENTE_CON_SOLICITUDES", "El cliente tiene solicitudes abiertas, no se puede desactivar");
        }
    }

    await ejecutarTransaccion(async (tx) => {
        await repository_clientes.actualizar(
            id,
            {
                razon_social: cambios.razon_social,
                ruc: cambios.ruc,
                telefono: cambios.telefono,
                activo: cambios.activo,
            },
            tx
        );
        await repository_usuarios.actualizar(
            cliente.usuario_id,
            { nombre: cambios.razon_social, email: cambios.email, activo: cambios.activo },
            tx
        );
    });

    return repository_clientes.obtener(id);
}

export async function eliminarCliente(id) {
    const cliente = await obtenerExistente(id);
    const solicitudes = await repository_clientes.contarSolicitudes(id);
    if (solicitudes > 0) {
        throw new ApiError(
            409,
            "CLIENTE_CON_SOLICITUDES",
            `El cliente tiene ${solicitudes} solicitud(es) registrada(s); desactívalo en lugar de eliminarlo`
        );
    }

    await ejecutarTransaccion(async (tx) => {
        await repository_clientes.eliminar(id, tx);
        await repository_usuarios.eliminar(cliente.usuario_id, tx);
    });
}

export async function listarSedes(clienteId, filtros, solicitante) {
    if (solicitante.rol === "cliente" && solicitante.cliente_id !== clienteId) {
        throw new ApiError(403, "ACCESO_DENEGADO", "Solo puedes consultar las sedes de tu organización");
    }
    await obtenerExistente(clienteId);
    return repository_clientes.listarSedes(clienteId, filtros);
}

export async function crearSede(clienteId, datos) {
    const cliente = await obtenerExistente(clienteId);
    if (!cliente.activo) {
        throw new ApiError(409, "CLIENTE_INACTIVO", "El cliente está inactivo");
    }
    return repository_clientes.crearSede({ clienteId, nombre: datos.nombre, direccion: datos.direccion });
}

async function obtenerSedeDelCliente(clienteId, sedeId) {
    await obtenerExistente(clienteId);
    const sede = await repository_clientes.obtenerSede(sedeId);
    if (!sede || sede.cliente_id !== clienteId) {
        throw new ApiError(404, "SEDE_NO_ENCONTRADA", "La sede no existe para este cliente");
    }
    return sede;
}

export async function actualizarSede(clienteId, sedeId, cambios) {
    await obtenerSedeDelCliente(clienteId, sedeId);
    return repository_clientes.actualizarSede(sedeId, cambios);
}

export async function eliminarSede(clienteId, sedeId) {
    await obtenerSedeDelCliente(clienteId, sedeId);
    const solicitudes = await repository_clientes.contarSolicitudesDeSede(sedeId);
    if (solicitudes > 0) {
        throw new ApiError(409, "SEDE_CON_SOLICITUDES", "La sede tiene solicitudes registradas; desactívala en lugar de eliminarla");
    }
    await repository_clientes.eliminarSede(sedeId);
}
