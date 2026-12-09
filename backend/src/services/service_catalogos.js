import { ApiError } from "../errors/ApiError.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";

export async function listarEstados() {
    return repository_catalogos.listarEstados();
}

export async function listarEspecialidades(filtros) {
    return repository_catalogos.listarEspecialidades(filtros);
}

async function especialidadExistente(id) {
    const especialidad = await repository_catalogos.obtenerEspecialidad(id);
    if (!especialidad) {
        throw new ApiError(404, "ESPECIALIDAD_NO_ENCONTRADA", "La especialidad no existe");
    }
    return especialidad;
}

export async function obtenerEspecialidad(id) {
    return especialidadExistente(id);
}

export async function crearEspecialidad(datos) {
    return repository_catalogos.crearEspecialidad(datos);
}

export async function actualizarEspecialidad(id, cambios) {
    const actual = await especialidadExistente(id);
    if (cambios.activa === false && actual.activa) {
        const { tecnicos } = await repository_catalogos.contarDependenciasEspecialidad(id);
        const categoriasActivas = await repository_catalogos.listarCategorias({ activa: true, especialidadId: id });
        if (categoriasActivas.length > 0 || tecnicos > 0) {
            throw new ApiError(
                409,
                "ESPECIALIDAD_EN_USO",
                "La especialidad tiene categorías vigentes o técnicos asociados, no se puede desactivar"
            );
        }
    }
    return repository_catalogos.actualizarEspecialidad(id, cambios);
}

export async function eliminarEspecialidad(id) {
    await especialidadExistente(id);
    const { categorias, tecnicos } = await repository_catalogos.contarDependenciasEspecialidad(id);
    if (categorias > 0 || tecnicos > 0) {
        throw new ApiError(
            409,
            "ESPECIALIDAD_EN_USO",
            `La especialidad tiene ${categorias} categoría(s) y ${tecnicos} técnico(s) asociados`
        );
    }
    await repository_catalogos.eliminarEspecialidad(id);
}

export async function listarCategorias(filtros) {
    return repository_catalogos.listarCategorias(filtros);
}

async function categoriaExistente(id) {
    const categoria = await repository_catalogos.obtenerCategoria(id);
    if (!categoria) {
        throw new ApiError(404, "CATEGORIA_NO_ENCONTRADA", "La categoría no existe");
    }
    return categoria;
}

async function exigirEspecialidadVigente(id) {
    const especialidad = await repository_catalogos.obtenerEspecialidad(id);
    if (!especialidad) {
        throw new ApiError(422, "REFERENCIA_INVALIDA", "La especialidad indicada no existe");
    }
    if (!especialidad.activa) {
        throw new ApiError(422, "ESPECIALIDAD_INACTIVA", "La especialidad indicada no está vigente");
    }
}

export async function obtenerCategoria(id) {
    return categoriaExistente(id);
}

export async function crearCategoria(datos) {
    await exigirEspecialidadVigente(datos.especialidadId);
    return repository_catalogos.crearCategoria(datos);
}

export async function actualizarCategoria(id, cambios) {
    await categoriaExistente(id);
    if (cambios.especialidad_id !== undefined) {
        await exigirEspecialidadVigente(cambios.especialidad_id);
    }
    return repository_catalogos.actualizarCategoria(id, cambios);
}

export async function eliminarCategoria(id) {
    await categoriaExistente(id);
    const solicitudes = await repository_catalogos.contarSolicitudesDeCategoria(id);
    if (solicitudes > 0) {
        throw new ApiError(409, "CATEGORIA_EN_USO", `La categoría tiene ${solicitudes} solicitud(es); desactívala en lugar de eliminarla`);
    }
    await repository_catalogos.eliminarCategoria(id);
}

export async function listarPrioridades(filtros) {
    return repository_catalogos.listarPrioridades(filtros);
}

async function prioridadExistente(id) {
    const prioridad = await repository_catalogos.obtenerPrioridad(id);
    if (!prioridad) {
        throw new ApiError(404, "PRIORIDAD_NO_ENCONTRADA", "La prioridad no existe");
    }
    return prioridad;
}

export async function obtenerPrioridad(id) {
    return prioridadExistente(id);
}

export async function crearPrioridad(datos) {
    return repository_catalogos.crearPrioridad(datos);
}

export async function actualizarPrioridad(id, cambios) {
    await prioridadExistente(id);
    return repository_catalogos.actualizarPrioridad(id, cambios);
}

export async function eliminarPrioridad(id) {
    await prioridadExistente(id);
    const solicitudes = await repository_catalogos.contarSolicitudesDePrioridad(id);
    if (solicitudes > 0) {
        throw new ApiError(409, "PRIORIDAD_EN_USO", `La prioridad tiene ${solicitudes} solicitud(es); desactívala en lugar de eliminarla`);
    }
    await repository_catalogos.eliminarPrioridad(id);
}

export async function listarParametros() {
    return repository_catalogos.listarParametros();
}

export async function actualizarParametro(clave, valor) {
    const actualizado = await repository_catalogos.actualizarParametro(clave, valor);
    if (!actualizado) {
        throw new ApiError(404, "PARAMETRO_NO_ENCONTRADO", "El parámetro operativo no existe");
    }
    return actualizado;
}
