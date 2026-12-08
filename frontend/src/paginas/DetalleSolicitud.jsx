import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api, descargar } from "../servicios/api.js";
import { useConsulta } from "../hooks/useConsulta.js";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { useNotificaciones } from "../contexto/ContextoNotificaciones.jsx";
import { Aviso, CabeceraPagina, Campo, Confirmar, Estado, Insignia, Modal } from "../componentes/ui.jsx";
import { fechaHora, textoPlazo } from "../utils/formato.js";
import { validarTexto } from "../utils/validaciones.js";

const ETIQUETA_ACCION = {
    aprobada: "Aprobar",
    cancelada: "Cancelar solicitud",
    "en proceso": "Pasar a en proceso",
    "pendiente de información": "Solicitar información",
    resuelta: "Marcar como resuelta",
    cerrada: "Cerrar solicitud",
};

function etiquetaAccion(accion, estadoActual) {
    if (accion.estado === "en proceso" && (estadoActual === "resuelta" || estadoActual === "cerrada")) return "Reabrir";
    if (accion.estado === "en proceso" && estadoActual === "pendiente de información") return "Reanudar atención";
    if (accion.estado === "en proceso") return "Iniciar atención";
    return ETIQUETA_ACCION[accion.estado] ?? accion.estado;
}

function DialogoAccion({ accion, estadoActual, alCerrar, alExito, solicitudId }) {
    const [comentario, setComentario] = useState("");
    const [resolucion, setResolucion] = useState("");
    const [errores, setErrores] = useState({});
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);

    async function enviar(evento) {
        evento.preventDefault();
        const nuevos = {
            comentario: accion.requiere_comentario ? validarTexto(comentario, { etiqueta: "El comentario", minimo: 5, maximo: 500 }) : "",
            resolucion: accion.requiere_resolucion ? validarTexto(resolucion, { etiqueta: "La resolución", minimo: 10, maximo: 2000 }) : "",
        };
        setErrores(nuevos);
        if (nuevos.comentario || nuevos.resolucion) return;
        setEnviando(true);
        setMensaje("");
        const cuerpo = { estado: accion.estado };
        if (comentario.trim()) cuerpo.comentario = comentario.trim();
        if (resolucion.trim()) cuerpo.resolucion = resolucion.trim();
        try {
            await api.patch(`/api/solicitudes/${solicitudId}/estado`, cuerpo);
            alExito(`La solicitud pasó a "${accion.estado}"`);
        } catch (fallo) {
            setMensaje(fallo.message);
        } finally {
            setEnviando(false);
        }
    }

    return (
        <Modal titulo={etiquetaAccion(accion, estadoActual)} alCerrar={alCerrar}>
            <form className="formulario" onSubmit={enviar} noValidate>
                <Aviso tipo="error">{mensaje}</Aviso>
                {accion.requiere_resolucion && (
                    <Campo etiqueta="Resolución aplicada" error={errores.resolucion} requerido>
                        {(props) => <textarea {...props} value={resolucion} onChange={(evento) => setResolucion(evento.target.value)} />}
                    </Campo>
                )}
                <Campo etiqueta={accion.requiere_comentario ? "Comentario" : "Comentario (opcional)"} error={errores.comentario} requerido={accion.requiere_comentario}>
                    {(props) => <textarea {...props} value={comentario} onChange={(evento) => setComentario(evento.target.value)} />}
                </Campo>
                <div className="acciones-formulario">
                    <button type="button" className="boton boton-secundario" onClick={alCerrar} disabled={enviando}>
                        Volver
                    </button>
                    <button type="submit" className={`boton ${accion.estado === "cancelada" ? "boton-peligro" : "boton-primario"}`} disabled={enviando}>
                        {enviando ? "Guardando…" : "Confirmar"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

function DialogoAsignar({ solicitudId, alCerrar, alExito }) {
    const elegibles = useConsulta(() => api.get(`/api/solicitudes/${solicitudId}/tecnicos-elegibles`), [solicitudId]);
    const [tecnicoId, setTecnicoId] = useState("");
    const [justificacion, setJustificacion] = useState("");
    const [errores, setErrores] = useState({});
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);

    async function enviar(evento) {
        evento.preventDefault();
        const nuevos = {
            tecnico: tecnicoId ? "" : "Seleccione un técnico",
            justificacion: validarTexto(justificacion, { etiqueta: "La justificación", minimo: 5, maximo: 300 }),
        };
        setErrores(nuevos);
        if (nuevos.tecnico || nuevos.justificacion) return;
        setEnviando(true);
        setMensaje("");
        try {
            await api.post(`/api/solicitudes/${solicitudId}/asignaciones`, { tecnico_id: Number(tecnicoId), justificacion: justificacion.trim() });
            alExito("Técnico asignado correctamente");
        } catch (fallo) {
            setMensaje(fallo.message);
        } finally {
            setEnviando(false);
        }
    }

    const lista = elegibles.datos ?? [];

    return (
        <Modal titulo="Asignar técnico" alCerrar={alCerrar}>
            <Estado cargando={elegibles.cargando} error={elegibles.error} alReintentar={elegibles.recargar} vacio={!elegibles.cargando && lista.length === 0} tituloVacio="Sin técnicos elegibles" detalleVacio="No hay técnicos de la especialidad requerida que estén disponibles.">
                <form className="formulario" onSubmit={enviar} noValidate>
                    <Aviso tipo="error">{mensaje}</Aviso>
                    <Campo etiqueta="Técnico" error={errores.tecnico} requerido>
                        {(props) => (
                            <select {...props} value={tecnicoId} onChange={(evento) => setTecnicoId(evento.target.value)}>
                                <option value="">Seleccione…</option>
                                {lista.map((tecnico) => (
                                    <option key={tecnico.id} value={tecnico.id} disabled={!tecnico.con_cupo}>
                                        {tecnico.nombre} — {tecnico.carga_actual}/{tecnico.carga_maxima}
                                        {tecnico.es_actual ? " (actual)" : ""}
                                        {!tecnico.con_cupo ? " · sin cupo" : ""}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Campo>
                    <Campo etiqueta="Justificación" error={errores.justificacion} requerido>
                        {(props) => <textarea {...props} value={justificacion} onChange={(evento) => setJustificacion(evento.target.value)} />}
                    </Campo>
                    <div className="acciones-formulario">
                        <button type="button" className="boton boton-secundario" onClick={alCerrar} disabled={enviando}>
                            Volver
                        </button>
                        <button type="submit" className="boton boton-primario" disabled={enviando}>
                            {enviando ? "Asignando…" : "Asignar"}
                        </button>
                    </div>
                </form>
            </Estado>
        </Modal>
    );
}

function Comentarios({ solicitudId, puedeComentar }) {
    const { suscribir } = useNotificaciones();
    const lista = useConsulta(() => api.get(`/api/solicitudes/${solicitudId}/comentarios`), [solicitudId]);
    const [texto, setTexto] = useState("");
    const [error, setError] = useState("");
    const [enviando, setEnviando] = useState(false);

    useEffect(() => suscribir(() => lista.recargar()), [suscribir, lista.recargar]);

    async function enviar(evento) {
        evento.preventDefault();
        const problema = validarTexto(texto, { etiqueta: "El comentario", minimo: 2, maximo: 1000 });
        setError(problema);
        if (problema) return;
        setEnviando(true);
        try {
            await api.post(`/api/solicitudes/${solicitudId}/comentarios`, { texto: texto.trim() });
            setTexto("");
            await lista.recargar();
        } catch (fallo) {
            setError(fallo.message);
        } finally {
            setEnviando(false);
        }
    }

    const filas = lista.datos ?? [];

    return (
        <section className="tarjeta">
            <h2>Comentarios</h2>
            <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0 && !puedeComentar} tituloVacio="Sin comentarios">
                {filas.length === 0 && <p className="descripcion">Todavía no hay comentarios.</p>}
                <ul className="comentarios">
                    {filas.map((fila) => (
                        <li key={fila.id}>
                            <strong>{fila.usuario}</strong> <small>· {fila.rol} · {fechaHora(fila.creado_en)}</small>
                            <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>{fila.texto}</p>
                        </li>
                    ))}
                </ul>
                {puedeComentar && (
                    <form className="formulario" onSubmit={enviar} noValidate>
                        <Campo etiqueta="Agregar comentario" error={error}>
                            {(props) => <textarea {...props} value={texto} onChange={(evento) => setTexto(evento.target.value)} />}
                        </Campo>
                        <div className="acciones-formulario">
                            <button type="submit" className="boton boton-primario" disabled={enviando}>
                                {enviando ? "Enviando…" : "Comentar"}
                            </button>
                        </div>
                    </form>
                )}
            </Estado>
        </section>
    );
}

function Adjuntos({ solicitudId, puedeSubir }) {
    const lista = useConsulta(() => api.get(`/api/solicitudes/${solicitudId}/adjuntos`), [solicitudId]);
    const entrada = useRef(null);
    const [mensaje, setMensaje] = useState("");
    const [tipoMensaje, setTipoMensaje] = useState("error");
    const [subiendo, setSubiendo] = useState(false);

    async function subir(evento) {
        const archivo = evento.target.files?.[0];
        evento.target.value = "";
        if (!archivo) return;
        if (archivo.size > 5 * 1024 * 1024) {
            setTipoMensaje("error");
            setMensaje("El archivo supera el tamaño máximo de 5 MB");
            return;
        }
        const datos = new FormData();
        datos.append("archivo", archivo);
        setSubiendo(true);
        setMensaje("");
        try {
            await api.subir(`/api/solicitudes/${solicitudId}/adjuntos`, datos);
            setTipoMensaje("exito");
            setMensaje("Archivo adjuntado");
            await lista.recargar();
        } catch (fallo) {
            setTipoMensaje("error");
            setMensaje(fallo.message);
        } finally {
            setSubiendo(false);
        }
    }

    async function bajar(adjunto) {
        try {
            await descargar(`/api/adjuntos/${adjunto.id}/descargar`, adjunto.nombre_archivo);
        } catch (fallo) {
            setTipoMensaje("error");
            setMensaje(fallo.message);
        }
    }

    const filas = lista.datos ?? [];

    return (
        <section className="tarjeta">
            <h2>Archivos adjuntos</h2>
            <Aviso tipo={tipoMensaje}>{mensaje}</Aviso>
            <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar}>
                {filas.length === 0 && <p className="descripcion">No hay archivos adjuntos.</p>}
                <ul className="comentarios">
                    {filas.map((adjunto) => (
                        <li key={adjunto.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                            <span>
                                {adjunto.nombre_archivo} <small>· {(adjunto.tamano / 1024).toFixed(0)} KB · {adjunto.subido_por_nombre}</small>
                            </span>
                            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => bajar(adjunto)}>
                                Descargar
                            </button>
                        </li>
                    ))}
                </ul>
                {puedeSubir && (
                    <>
                        <input ref={entrada} type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={subir} hidden aria-label="Seleccionar archivo" />
                        <button type="button" className="boton boton-secundario" onClick={() => entrada.current?.click()} disabled={subiendo}>
                            {subiendo ? "Subiendo…" : "Adjuntar archivo (PNG, JPG o PDF, máx. 5 MB)"}
                        </button>
                    </>
                )}
            </Estado>
        </section>
    );
}

export default function DetalleSolicitud() {
    const { id } = useParams();
    const ubicacion = useLocation();
    const { usuario } = useSesion();
    const { suscribir } = useNotificaciones();
    const [accion, setAccion] = useState(null);
    const [asignando, setAsignando] = useState(false);
    const [exito, setExito] = useState(ubicacion.state?.creada ? "Solicitud registrada correctamente" : "");

    const solicitud = useConsulta(() => api.get(`/api/solicitudes/${id}`), [id]);
    const historial = useConsulta(() => api.get(`/api/solicitudes/${id}/historial`), [id]);
    const esInterno = usuario.rol === "administrador" || usuario.rol === "coordinador";
    const asignaciones = useConsulta(() => (esInterno ? api.get(`/api/solicitudes/${id}/asignaciones`) : Promise.resolve([])), [id, esInterno]);

    const recargarTodo = useCallback(() => {
        solicitud.recargar();
        historial.recargar();
        asignaciones.recargar();
    }, [solicitud.recargar, historial.recargar, asignaciones.recargar]);

    useEffect(() => suscribir((notificacion) => notificacion.solicitud_id === Number(id) && recargarTodo()), [suscribir, id, recargarTodo]);

    function terminado(mensaje) {
        setAccion(null);
        setAsignando(false);
        setExito(mensaje);
        recargarTodo();
    }

    if (solicitud.cargando && !solicitud.datos) return <Estado cargando />;
    if (solicitud.error) {
        return (
            <>
                <Estado error={solicitud.error} alReintentar={solicitud.recargar} />
                <p style={{ textAlign: "center" }}>
                    <Link to="/solicitudes">Volver al listado</Link>
                </p>
            </>
        );
    }

    const datos = solicitud.datos;
    const acciones = datos.acciones_permitidas ?? [];
    const puedeAdjuntar = !datos.es_final && (esInterno || usuario.rol === "cliente" || usuario.rol === "tecnico");

    return (
        <>
            <CabeceraPagina titulo={datos.codigo} descripcion={`${datos.categoria} · ${datos.cliente}`}>
                <Link className="boton boton-secundario" to="/solicitudes">
                    Volver
                </Link>
                {datos.puede_asignar && (
                    <button type="button" className="boton boton-primario" onClick={() => setAsignando(true)}>
                        {datos.tecnico_id ? "Reasignar técnico" : "Asignar técnico"}
                    </button>
                )}
                {acciones.map((item) => (
                    <button key={item.estado} type="button" className={`boton ${item.estado === "cancelada" ? "boton-peligro" : "boton-primario"}`} onClick={() => setAccion(item)}>
                        {etiquetaAccion(item, datos.estado)}
                    </button>
                ))}
            </CabeceraPagina>

            <Aviso tipo="exito">{exito}</Aviso>

            <section className="tarjeta">
                <dl className="detalle-datos">
                    <div>
                        <dt>Estado</dt>
                        <dd>
                            <Insignia valor={datos.estado} />
                        </dd>
                    </div>
                    <div>
                        <dt>Prioridad</dt>
                        <dd>
                            <Insignia valor={datos.prioridad} /> <small>({datos.plazo_horas} h)</small>
                        </dd>
                    </div>
                    <div>
                        <dt>Plazo</dt>
                        <dd>
                            <Insignia valor={textoPlazo(datos.plazo)} clase={datos.plazo.estado} />
                        </dd>
                    </div>
                    <div>
                        <dt>Fecha límite</dt>
                        <dd>{fechaHora(datos.fecha_limite)}</dd>
                    </div>
                    <div>
                        <dt>Técnico asignado</dt>
                        <dd>{datos.tecnico ?? "Sin asignar"}</dd>
                    </div>
                    <div>
                        <dt>Especialidad requerida</dt>
                        <dd>{datos.especialidad}</dd>
                    </div>
                    <div>
                        <dt>Sede</dt>
                        <dd>
                            {datos.sede} <small>{datos.sede_direccion}</small>
                        </dd>
                    </div>
                    <div>
                        <dt>Equipo afectado</dt>
                        <dd>{datos.equipo_afectado ?? "—"}</dd>
                    </div>
                    <div>
                        <dt>Creada</dt>
                        <dd>{fechaHora(datos.creada_en)}</dd>
                    </div>
                    <div>
                        <dt>Resuelta</dt>
                        <dd>{fechaHora(datos.resuelta_en)}</dd>
                    </div>
                </dl>
                <h2 style={{ marginTop: 18 }}>Descripción</h2>
                <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{datos.descripcion}</p>
                {datos.resolucion && (
                    <>
                        <h2 style={{ marginTop: 18 }}>Resolución</h2>
                        <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{datos.resolucion}</p>
                    </>
                )}
            </section>

            <div className="rejilla rejilla-2" style={{ marginTop: 16, alignItems: "start" }}>
                <section className="tarjeta" style={{ marginTop: 0 }}>
                    <h2>Historial de estados</h2>
                    <Estado cargando={historial.cargando && !historial.datos} error={historial.error && !historial.datos ? historial.error : null} alReintentar={historial.recargar} vacio={!historial.cargando && (historial.datos ?? []).length === 0} tituloVacio="Sin movimientos">
                        <ol className="linea-tiempo">
                            {(historial.datos ?? []).map((fila) => (
                                <li key={fila.id}>
                                    <div>
                                        {fila.estado_anterior && <Insignia valor={fila.estado_anterior} />} {fila.estado_anterior && "→"} <Insignia valor={fila.estado_nuevo} />
                                    </div>
                                    <small>
                                        {fila.usuario} ({fila.rol}) · {fechaHora(fila.fecha)}
                                    </small>
                                    {fila.comentario && <p style={{ margin: "4px 0 0" }}>{fila.comentario}</p>}
                                </li>
                            ))}
                        </ol>
                    </Estado>
                </section>
                <div>
                    <Comentarios solicitudId={id} puedeComentar={!datos.es_final} />
                    <Adjuntos solicitudId={id} puedeSubir={puedeAdjuntar} />
                </div>
            </div>

            {esInterno && (asignaciones.datos ?? []).length > 0 && (
                <section className="tarjeta">
                    <h2>Historial de asignaciones</h2>
                    <div className="tabla-contenedor">
                        <table className="tabla-tarjetas">
                            <thead>
                                <tr>
                                    <th>Técnico</th>
                                    <th>Asignado por</th>
                                    <th>Justificación</th>
                                    <th>Fecha</th>
                                    <th>Estado</th>
                                </tr>
                            </thead>
                            <tbody>
                                {asignaciones.datos.map((fila) => (
                                    <tr key={fila.id}>
                                        <td data-etiqueta="Técnico">{fila.tecnico}</td>
                                        <td data-etiqueta="Asignado por">{fila.asignado_por_nombre}</td>
                                        <td data-etiqueta="Justificación">{fila.justificacion}</td>
                                        <td data-etiqueta="Fecha">{fechaHora(fila.asignada_en)}</td>
                                        <td data-etiqueta="Estado">
                                            <Insignia valor={fila.vigente ? "Vigente" : "Reemplazada"} clase={fila.vigente ? "activo" : "inactivo"} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {accion && <DialogoAccion accion={accion} estadoActual={datos.estado} solicitudId={id} alCerrar={() => setAccion(null)} alExito={terminado} />}
            {asignando && <DialogoAsignar solicitudId={id} alCerrar={() => setAsignando(false)} alExito={terminado} />}
        </>
    );
}
