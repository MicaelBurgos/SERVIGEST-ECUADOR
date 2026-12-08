import { ApiError } from "../errors/ApiError.js";
import { ejecutarTransaccion } from "../database/pool.js";
import * as repository_solicitudes from "../repositories/repository_solicitudes.js";
import * as repository_asignaciones from "../repositories/repository_asignaciones.js";
import * as repository_historial from "../repositories/repository_historial.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";
import * as repository_tecnicos from "../repositories/repository_tecnicos.js";
import * as service_notificaciones from "./service_notificaciones.js";
import { ESTADOS_ASIGNABLES } from "./service_solicitudes.js";
import { evaluarAsignacion } from "./reglas_asignacion.js";

export async function asignarTecnico(solicitudId, { tecnicoId, justificacion }, usuario) {
    let notificaciones = [];

    const asignacionId = await ejecutarTransaccion(async (tx) => {
        const existe = await repository_solicitudes.bloquear(solicitudId, tx);
        if (!existe) {
            throw new ApiError(404, "SOLICITUD_NO_ENCONTRADA", "La solicitud no existe");
        }

        const solicitud = await repository_solicitudes.obtenerPorId(solicitudId, tx);
        if (!ESTADOS_ASIGNABLES.includes(solicitud.estado)) {
            throw new ApiError(
                409,
                "ESTADO_NO_ASIGNABLE",
                `No se puede asignar un técnico a una solicitud en estado "${solicitud.estado}"`
            );
        }

        const tecnico = await repository_tecnicos.obtenerBloqueado(tecnicoId, tx);
        if (!tecnico) {
            throw new ApiError(404, "TECNICO_NO_ENCONTRADO", "El técnico no existe");
        }

        const vigente = await repository_asignaciones.obtenerVigente(solicitudId, tx);
        const cargaActual = await repository_tecnicos.contarCargaActual(tecnicoId, tx);

        const evaluacion = evaluarAsignacion({
            tecnico,
            especialidadRequerida: solicitud.especialidad_id,
            cargaActual,
            tecnicoVigenteId: vigente?.tecnico_id,
        });
        if (!evaluacion.ok) {
            throw new ApiError(evaluacion.status, evaluacion.codigo, evaluacion.mensaje);
        }

        const esReasignacion = vigente !== null;
        const anterior = esReasignacion
            ? await repository_tecnicos.obtener(vigente.tecnico_id, tx)
            : null;
        const nuevo = await repository_tecnicos.obtener(tecnicoId, tx);

        if (esReasignacion) {
            await repository_asignaciones.finalizarVigente(solicitudId, tx);
        }
        const creadaId = await repository_asignaciones.crear(
            { solicitudId, tecnicoId, asignadoPor: usuario.id, justificacion },
            tx
        );

        const estadoAsignada = await repository_catalogos.obtenerEstadoPorNombre("asignada", tx);
        let estadoNuevoId = solicitud.estado_id;
        if (solicitud.estado === "aprobada") {
            estadoNuevoId = estadoAsignada.id;
            await repository_solicitudes.actualizar(solicitudId, { estado_id: estadoAsignada.id }, tx);
        } else {
            await repository_solicitudes.tocar(solicitudId, tx);
        }

        await repository_historial.registrar(
            {
                solicitudId,
                usuarioId: usuario.id,
                tipo: esReasignacion ? "reasignacion" : "asignacion",
                estadoAnteriorId: solicitud.estado_id,
                estadoNuevoId,
                comentario: esReasignacion
                    ? `Reasignada de ${anterior.nombre} a ${nuevo.nombre}. Motivo: ${justificacion}`
                    : `Asignada a ${nuevo.nombre}. Motivo: ${justificacion}`,
            },
            tx
        );

        const internos = await service_notificaciones.destinatariosInternos(tx);
        const alNuevo = service_notificaciones.armarNotificaciones({
            usuarios: [nuevo.usuario_id],
            solicitudId,
            tipo: esReasignacion ? "reasignacion" : "asignacion",
            mensaje: `Se te asignó la solicitud ${solicitud.codigo}: ${solicitud.categoria}`,
        });
        const alCliente = service_notificaciones.armarNotificaciones({
            usuarios: [solicitud.cliente_usuario_id],
            solicitudId,
            tipo: esReasignacion ? "reasignacion" : "asignacion",
            mensaje: esReasignacion
                ? `La solicitud ${solicitud.codigo} fue reasignada a ${nuevo.nombre}`
                : `Tu solicitud ${solicitud.codigo} fue asignada a ${nuevo.nombre}`,
        });
        const alAnterior = anterior
            ? service_notificaciones.armarNotificaciones({
                usuarios: [anterior.usuario_id],
                solicitudId,
                tipo: "reasignacion",
                mensaje: `La solicitud ${solicitud.codigo} fue reasignada a otro técnico`,
            })
            : [];
        const aInternos = service_notificaciones.armarNotificaciones({
            usuarios: internos,
            excluir: usuario.id,
            solicitudId,
            tipo: esReasignacion ? "reasignacion" : "asignacion",
            mensaje: `${solicitud.codigo} ${esReasignacion ? "reasignada" : "asignada"} a ${nuevo.nombre}`,
        });

        notificaciones = await service_notificaciones.guardar([...alNuevo, ...alCliente, ...alAnterior, ...aInternos], tx);
        return creadaId;
    });

    service_notificaciones.difundir(notificaciones);
    return repository_asignaciones.obtenerPorId(asignacionId);
}

export async function listarAsignaciones(solicitudId) {
    const solicitud = await repository_solicitudes.obtenerPorId(solicitudId);
    if (!solicitud) {
        throw new ApiError(404, "SOLICITUD_NO_ENCONTRADA", "La solicitud no existe");
    }
    return repository_asignaciones.listarPorSolicitud(solicitudId);
}

export async function listarElegibles(solicitudId) {
    const solicitud = await repository_solicitudes.obtenerPorId(solicitudId);
    if (!solicitud) {
        throw new ApiError(404, "SOLICITUD_NO_ENCONTRADA", "La solicitud no existe");
    }
    const tecnicos = await repository_tecnicos.listarElegibles(solicitud.especialidad_id);
    return tecnicos.map((tecnico) => ({
        id: tecnico.id,
        nombre: tecnico.nombre,
        especialidad: tecnico.especialidad,
        carga_actual: tecnico.carga_actual,
        carga_maxima: tecnico.carga_maxima,
        es_actual: tecnico.id === solicitud.tecnico_id,
        con_cupo: tecnico.carga_actual < tecnico.carga_maxima,
    }));
}
