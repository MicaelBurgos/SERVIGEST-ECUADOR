import { ApiError } from "../errors/ApiError.js";
import { ejecutarTransaccion } from "../database/pool.js";
import { generarHash } from "../utils/seguridad.js";
import { armarPaginacion } from "../validators/comunes.js";
import * as repository_usuarios from "../repositories/repository_usuarios.js";
import * as repository_tecnicos from "../repositories/repository_tecnicos.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";

async function obtenerExistente(id, ej) {
    const tecnico = await repository_tecnicos.obtener(id, ej);
    if (!tecnico) {
        throw new ApiError(404, "TECNICO_NO_ENCONTRADO", "El técnico no existe");
    }
    return tecnico;
}

async function exigirEspecialidadVigente(especialidadId) {
    const especialidad = await repository_catalogos.obtenerEspecialidad(especialidadId);
    if (!especialidad) {
        throw new ApiError(422, "REFERENCIA_INVALIDA", "La especialidad indicada no existe");
    }
    if (!especialidad.activa) {
        throw new ApiError(422, "ESPECIALIDAD_INACTIVA", "La especialidad indicada no está vigente");
    }
}

export async function listarTecnicos(filtros) {
    const { filas, total } = await repository_tecnicos.listar(filtros);
    return { datos: filas, paginacion: armarPaginacion(filtros.page, filtros.limit, total) };
}

export async function obtenerTecnico(id) {
    return obtenerExistente(id);
}

export async function crearTecnico(datos) {
    await exigirEspecialidadVigente(datos.especialidadId);
    const cargaPorDefecto = await repository_catalogos.obtenerValorParametro("carga_maxima_defecto");
    const passwordHash = await generarHash(datos.password);

    const id = await ejecutarTransaccion(async (tx) => {
        const rolId = await repository_usuarios.obtenerIdRol("tecnico", tx);
        const usuarioId = await repository_usuarios.crear(
            { rolId, nombre: datos.nombre, email: datos.email, passwordHash },
            tx
        );
        return repository_tecnicos.crear(
            {
                usuarioId,
                especialidadId: datos.especialidadId,
                cargaMaxima: datos.cargaMaxima ?? cargaPorDefecto,
                disponible: datos.disponible ?? true,
            },
            tx
        );
    });

    return repository_tecnicos.obtener(id);
}

export async function actualizarTecnico(id, cambios) {
    const tecnico = await obtenerExistente(id);
    const carga = tecnico.carga_actual;

    if (cambios.especialidad_id !== undefined && cambios.especialidad_id !== tecnico.especialidad_id) {
        await exigirEspecialidadVigente(cambios.especialidad_id);
        if (carga > 0) {
            throw new ApiError(409, "TECNICO_CON_CARGA", "El técnico tiene solicitudes en curso, no se puede cambiar su especialidad");
        }
    }

    if (cambios.activo === false && tecnico.activo && carga > 0) {
        throw new ApiError(409, "TECNICO_CON_CARGA", "El técnico tiene solicitudes en curso, reasígnalas antes de desactivarlo");
    }

    if (cambios.carga_maxima !== undefined && cambios.carga_maxima < carga) {
        throw new ApiError(422, "REGLA_DE_NEGOCIO", `La carga máxima no puede ser menor a la carga actual (${carga})`);
    }

    await ejecutarTransaccion(async (tx) => {
        await repository_tecnicos.actualizar(
            id,
            {
                especialidad_id: cambios.especialidad_id,
                carga_maxima: cambios.carga_maxima,
                disponible: cambios.disponible,
                activo: cambios.activo,
            },
            tx
        );
        await repository_usuarios.actualizar(
            tecnico.usuario_id,
            { nombre: cambios.nombre, email: cambios.email, activo: cambios.activo },
            tx
        );
    });

    return repository_tecnicos.obtener(id);
}

export async function eliminarTecnico(id) {
    const tecnico = await obtenerExistente(id);
    const asignaciones = await repository_tecnicos.contarAsignaciones(id);
    if (asignaciones > 0) {
        throw new ApiError(
            409,
            "TECNICO_CON_ASIGNACIONES",
            "El técnico tiene asignaciones registradas; desactívalo en lugar de eliminarlo"
        );
    }

    await ejecutarTransaccion(async (tx) => {
        await repository_tecnicos.eliminar(id, tx);
        await repository_usuarios.eliminar(tecnico.usuario_id, tx);
    });
}
