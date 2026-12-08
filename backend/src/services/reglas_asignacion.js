export function evaluarAsignacion({ tecnico, especialidadRequerida, cargaActual, tecnicoVigenteId }) {
    if (tecnicoVigenteId !== undefined && tecnicoVigenteId === tecnico.id) {
        return { ok: false, status: 409, codigo: "TECNICO_YA_ASIGNADO", mensaje: "La solicitud ya está asignada a ese técnico" };
    }
    if (!tecnico.activo) {
        return { ok: false, status: 422, codigo: "TECNICO_INACTIVO", mensaje: "El técnico no está activo" };
    }
    if (!tecnico.disponible) {
        return { ok: false, status: 422, codigo: "TECNICO_NO_DISPONIBLE", mensaje: "El técnico no está disponible" };
    }
    if (tecnico.especialidad_id !== especialidadRequerida) {
        return {
            ok: false,
            status: 422,
            codigo: "ESPECIALIDAD_NO_COINCIDE",
            mensaje: "La especialidad del técnico no corresponde a la categoría de la solicitud",
        };
    }
    if (cargaActual >= tecnico.carga_maxima) {
        return {
            ok: false,
            status: 422,
            codigo: "CARGA_MAXIMA_ALCANZADA",
            mensaje: `El técnico ya tiene ${cargaActual} solicitudes en curso y su máximo es ${tecnico.carga_maxima}`,
        };
    }
    return { ok: true };
}
