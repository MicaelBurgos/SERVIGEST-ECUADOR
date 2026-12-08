import { ApiError } from "../errors/ApiError.js";
import { ejecutarTransaccion } from "../database/pool.js";
import { armarPaginacion } from "../validators/comunes.js";
import * as repository_solicitudes from "../repositories/repository_solicitudes.js";
import * as repository_asignaciones from "../repositories/repository_asignaciones.js";
import * as repository_historial from "../repositories/repository_historial.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";
import * as repository_clientes from "../repositories/repository_clientes.js";
import * as repository_tecnicos from "../repositories/repository_tecnicos.js";
import * as repository_adjuntos from "../repositories/repository_adjuntos.js";
import * as service_notificaciones from "./service_notificaciones.js";
import { puedeConsultar, esPersonalInterno } from "./permisos_solicitud.js";
import { calcularFechaLimite, describirPlazo } from "./plazos.js";
import {
    existeTransicion,
    rolPuedeTransicionar,
    transicionesParaRol,
    exigeComentario,
    exigeResolucion,
    reingresaACarga,
    esReapertura,
    tipoDeNotificacion,
} from "./maquina_estados.js";

export const ESTADOS_ASIGNABLES = ["aprobada", "asignada", "en proceso", "pendiente de información"];

function recortar(mensaje) {
    return mensaje.length > 250 ? `${mensaje.slice(0, 247)}...` : mensaje;
}

function accionesPara(solicitud, usuario) {
    const rol = usuario.rol;
    if (rol === "cliente" && solicitud.cliente_id !== usuario.cliente_id) return [];
    if (rol === "tecnico" && solicitud.tecnico_id !== usuario.tecnico_id) return [];

    return transicionesParaRol(solicitud.estado, rol).map((estado) => ({
        estado,
        requiere_comentario: exigeComentario(solicitud.estado, estado),
        requiere_resolucion: exigeResolucion(estado),
    }));
}

function presentar(solicitud, usuario, horasAlerta, { detalle = false } = {}) {
    const { cliente_usuario_id, tecnico_usuario_id, ...datos } = solicitud;
    const salida = { ...datos, plazo: describirPlazo(solicitud, horasAlerta) };
    if (detalle) {
        salida.acciones_permitidas = accionesPara(solicitud, usuario);
        salida.puede_asignar = esPersonalInterno(usuario) && ESTADOS_ASIGNABLES.includes(solicitud.estado);
    }
    return salida;
}

export function exigirAcceso(usuario, solicitud) {
    if (!puedeConsultar(usuario, solicitud)) {
        const mensaje = usuario.rol === "cliente"
            ? "Solo puedes consultar las solicitudes de tu organización"
            : "Solo puedes acceder a las solicitudes asignadas a tu cargo";
        throw new ApiError(403, "ACCESO_DENEGADO", mensaje);
    }
}

export async function obtenerConAcceso(id, usuario, ej) {
    const solicitud = await repository_solicitudes.obtenerPorId(id, ej);
    if (!solicitud) {
        throw new ApiError(404, "SOLICITUD_NO_ENCONTRADA", "La solicitud no existe");
    }
    exigirAcceso(usuario, solicitud);
    return solicitud;
}

function leerAlcance(usuario) {
    if (usuario.rol === "cliente") return { clienteId: usuario.cliente_id };
    if (usuario.rol === "tecnico") return { tecnicoId: usuario.tecnico_id };
    return {};
}

export async function listarSolicitudes(filtros, usuario) {
    const horasAlerta = await repository_catalogos.obtenerValorParametro("horas_alerta_vencimiento");
    const { filas, total } = await repository_solicitudes.listar(filtros, leerAlcance(usuario), horasAlerta);
    return {
        datos: filas.map((fila) => presentar(fila, usuario, horasAlerta)),
        paginacion: armarPaginacion(filtros.page, filtros.limit, total),
    };
}

export async function obtenerSolicitud(id, usuario) {
    const horasAlerta = await repository_catalogos.obtenerValorParametro("horas_alerta_vencimiento");
    const solicitud = await obtenerConAcceso(id, usuario);
    const resultado = presentar(solicitud, usuario, horasAlerta, { detalle: true });
    resultado.total_adjuntos = await repository_adjuntos.contarPorSolicitud(id);
    return resultado;
}

export async function registrarSolicitud(datos, usuario) {
    let clienteId;
    if (usuario.rol === "cliente") {
        clienteId = usuario.cliente_id;
    } else {
        if (datos.clienteId === undefined) {
            throw new ApiError(422, "CLIENTE_REQUERIDO", "Debes indicar el cliente para el que se registra la solicitud");
        }
        clienteId = datos.clienteId;
    }

    const cliente = await repository_clientes.obtener(clienteId);
    if (!cliente) {
        throw new ApiError(422, "REFERENCIA_INVALIDA", "El cliente indicado no existe");
    }
    if (!cliente.activo) {
        throw new ApiError(422, "CLIENTE_INACTIVO", "El cliente no está vigente");
    }

    const sede = await repository_clientes.obtenerSede(datos.sedeId);
    if (!sede || sede.cliente_id !== clienteId) {
        throw new ApiError(422, "SEDE_INVALIDA", "La sede no existe o no pertenece al cliente");
    }
    if (!sede.activa) {
        throw new ApiError(422, "SEDE_INACTIVA", "La sede no está vigente");
    }

    const categoria = await repository_catalogos.obtenerCategoria(datos.categoriaId);
    if (!categoria) {
        throw new ApiError(422, "REFERENCIA_INVALIDA", "La categoría indicada no existe");
    }
    const especialidad = await repository_catalogos.obtenerEspecialidad(categoria.especialidad_id);
    if (!categoria.activa || !especialidad.activa) {
        throw new ApiError(422, "CATEGORIA_INACTIVA", "La categoría de servicio no está vigente");
    }

    const prioridad = await repository_catalogos.obtenerPrioridad(datos.prioridadId);
    if (!prioridad) {
        throw new ApiError(422, "REFERENCIA_INVALIDA", "La prioridad indicada no existe");
    }
    if (!prioridad.activa) {
        throw new ApiError(422, "PRIORIDAD_INACTIVA", "La prioridad no está vigente");
    }

    const estadoInicial = await repository_catalogos.obtenerEstadoPorNombre("registrada");
    const horasAlerta = await repository_catalogos.obtenerValorParametro("horas_alerta_vencimiento");
    const fechaLimite = calcularFechaLimite(new Date(), prioridad.plazo_horas);

    let notificaciones = [];
    const id = await ejecutarTransaccion(async (tx) => {
        const nuevoId = await repository_solicitudes.crear(
            {
                clienteId,
                sedeId: datos.sedeId,
                categoriaId: datos.categoriaId,
                prioridadId: datos.prioridadId,
                estadoId: estadoInicial.id,
                creadaPor: usuario.id,
                descripcion: datos.descripcion,
                equipoAfectado: datos.equipoAfectado,
                fechaLimite,
            },
            tx
        );
        const creada = await repository_solicitudes.obtenerPorId(nuevoId, tx);

        await repository_historial.registrar(
            {
                solicitudId: nuevoId,
                usuarioId: usuario.id,
                tipo: "registro",
                estadoAnteriorId: null,
                estadoNuevoId: estadoInicial.id,
                comentario: "Solicitud registrada",
            },
            tx
        );

        const internos = await service_notificaciones.destinatariosInternos(tx);
        const aInternos = service_notificaciones.armarNotificaciones({
            usuarios: internos,
            excluir: usuario.id,
            solicitudId: nuevoId,
            tipo: "registro",
            mensaje: recortar(`Nueva solicitud ${creada.codigo} de ${creada.cliente}: ${creada.categoria} (${creada.prioridad})`),
        });
        const alCliente = service_notificaciones.armarNotificaciones({
            usuarios: [creada.cliente_usuario_id],
            solicitudId: nuevoId,
            tipo: "registro",
            mensaje: `Tu solicitud ${creada.codigo} fue registrada y está pendiente de aprobación`,
        });
        notificaciones = await service_notificaciones.guardar([...aInternos, ...alCliente], tx);
        return nuevoId;
    });

    service_notificaciones.difundir(notificaciones);
    const registrada = await repository_solicitudes.obtenerPorId(id);
    return presentar(registrada, usuario, horasAlerta, { detalle: true });
}

function redactarMensaje(solicitud, desde, hacia, comentario) {
    const codigo = solicitud.codigo;
    if (hacia === "aprobada") return `La solicitud ${codigo} fue aprobada`;
    if (hacia === "pendiente de información") {
        return recortar(`La solicitud ${codigo} requiere más información: ${comentario}`);
    }
    if (hacia === "resuelta") return `La solicitud ${codigo} fue marcada como resuelta`;
    if (hacia === "cerrada") return `La solicitud ${codigo} fue cerrada`;
    if (esReapertura(desde, hacia)) return `La solicitud ${codigo} fue reabierta`;
    return `La solicitud ${codigo} cambió de "${desde}" a "${hacia}"`;
}

export async function cambiarEstado(id, { estado: hacia, comentario, resolucion }, usuario) {
    let notificaciones = [];

    await ejecutarTransaccion(async (tx) => {
        const existe = await repository_solicitudes.bloquear(id, tx);
        if (!existe) {
            throw new ApiError(404, "SOLICITUD_NO_ENCONTRADA", "La solicitud no existe");
        }

        const solicitud = await repository_solicitudes.obtenerPorId(id, tx);
        exigirAcceso(usuario, solicitud);
        const desde = solicitud.estado;

        if (hacia === "asignada") {
            throw new ApiError(409, "USAR_ASIGNACION", "El estado asignada se alcanza asignando un técnico en /asignaciones");
        }

        if (!existeTransicion(desde, hacia)) {
            const mensaje = desde === "cerrada"
                ? "Una solicitud cerrada solo puede reabrirse a 'en proceso' con autorización y motivo"
                : `No se puede pasar de "${desde}" a "${hacia}"`;
            throw new ApiError(409, "TRANSICION_NO_PERMITIDA", mensaje);
        }

        if (!rolPuedeTransicionar(desde, hacia, usuario.rol)) {
            throw new ApiError(403, "TRANSICION_NO_AUTORIZADA", `Tu rol no puede cambiar la solicitud de "${desde}" a "${hacia}"`);
        }

        if (exigeComentario(desde, hacia) && !comentario) {
            throw new ApiError(422, "COMENTARIO_REQUERIDO", `Debes indicar un comentario para pasar a "${hacia}"`);
        }

        let resolucionFinal = solicitud.resolucion;
        if (exigeResolucion(hacia)) {
            if (!resolucion) {
                throw new ApiError(422, "RESOLUCION_REQUERIDA", "RN-01: debes documentar la resolución antes de resolver la solicitud");
            }
            resolucionFinal = resolucion;
        }
        if (hacia === "cerrada") {
            resolucionFinal = solicitud.resolucion || resolucion;
            if (!resolucionFinal) {
                throw new ApiError(422, "RESOLUCION_REQUERIDA", "RN-01: no se puede cerrar una solicitud sin resolución documentada");
            }
        }

        if (reingresaACarga(desde, hacia)) {
            const vigente = await repository_asignaciones.obtenerVigente(id, tx);
            const tecnico = vigente ? await repository_tecnicos.obtenerBloqueado(vigente.tecnico_id, tx) : null;
            if (!tecnico || !tecnico.activo) {
                throw new ApiError(409, "TECNICO_INACTIVO", "El técnico asignado ya no está activo, reasigna la solicitud");
            }
            const carga = await repository_tecnicos.contarCargaActual(tecnico.id, tx);
            if (carga >= tecnico.carga_maxima) {
                throw new ApiError(409, "CARGA_MAXIMA_ALCANZADA", "El técnico asignado alcanzó su carga máxima, reasigna la solicitud");
            }
        }

        const nuevoEstado = await repository_catalogos.obtenerEstadoPorNombre(hacia, tx);
        const ahora = new Date();
        const cambios = { estado_id: nuevoEstado.id, resolucion: resolucionFinal };

        if (hacia === "resuelta") {
            cambios.resuelta_en = ahora;
        } else if (hacia === "cerrada") {
            cambios.cerrada_en = ahora;
        } else if (reingresaACarga(desde, hacia)) {
            cambios.resuelta_en = null;
            cambios.cerrada_en = null;
            cambios.alerta_vencimiento_enviada = false;
        }

        await repository_solicitudes.actualizar(id, cambios, tx);

        await repository_historial.registrar(
            {
                solicitudId: id,
                usuarioId: usuario.id,
                tipo: esReapertura(desde, hacia) ? "reapertura" : "estado",
                estadoAnteriorId: solicitud.estado_id,
                estadoNuevoId: nuevoEstado.id,
                comentario: comentario ?? (hacia === "resuelta" ? resolucion : null),
            },
            tx
        );

        const internos = await service_notificaciones.destinatariosInternos(tx);
        const aviso = service_notificaciones.armarNotificaciones({
            usuarios: [solicitud.cliente_usuario_id, solicitud.tecnico_usuario_id, ...internos],
            excluir: usuario.id,
            solicitudId: id,
            tipo: tipoDeNotificacion(desde, hacia),
            mensaje: redactarMensaje(solicitud, desde, hacia, comentario),
        });
        notificaciones = await service_notificaciones.guardar(aviso, tx);
    });

    service_notificaciones.difundir(notificaciones);
    return obtenerSolicitud(id, usuario);
}

export async function consultarHistorial(id, usuario) {
    await obtenerConAcceso(id, usuario);
    return repository_historial.listarPorSolicitud(id);
}
