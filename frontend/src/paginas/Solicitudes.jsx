import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../servicios/api.js";
import { useConsulta } from "../hooks/useConsulta.js";
import { useRetardo } from "../hooks/useRetardo.js";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { useNotificaciones } from "../contexto/ContextoNotificaciones.jsx";
import { Aviso, CabeceraPagina, Campo, Estado, Insignia, Paginacion } from "../componentes/ui.jsx";
import { erroresDeApi, hayErrores, validarSeleccion, validarTexto } from "../utils/validaciones.js";
import { fechaHora, textoPlazo } from "../utils/formato.js";

const ESTADOS = ["registrada", "aprobada", "asignada", "en proceso", "pendiente de información", "resuelta", "cerrada", "cancelada"];

export function ListaSolicitudes() {
    const { usuario } = useSesion();
    const { suscribir } = useNotificaciones();
    const [parametros, setParametros] = useSearchParams();
    const [busqueda, setBusqueda] = useState(parametros.get("q") ?? "");
    const busquedaRetardada = useRetardo(busqueda);
    const esInterno = usuario.rol === "administrador" || usuario.rol === "coordinador";

    const filtros = {
        page: parametros.get("page") ?? "1",
        limit: 10,
        estado: parametros.get("estado") ?? "",
        prioridad_id: parametros.get("prioridad_id") ?? "",
        plazo: parametros.get("plazo") ?? "",
        desde: parametros.get("desde") ?? "",
        hasta: parametros.get("hasta") ?? "",
        q: parametros.get("q") ?? "",
        orden: parametros.get("orden") ?? "creada_en",
        sentido: parametros.get("sentido") ?? "desc",
    };

    function poner(clave, valor) {
        const siguiente = new URLSearchParams(parametros);
        if (valor) siguiente.set(clave, valor);
        else siguiente.delete(clave);
        if (clave !== "page") siguiente.delete("page");
        setParametros(siguiente, { replace: true });
    }

    useEffect(() => {
        if (busquedaRetardada !== (parametros.get("q") ?? "")) poner("q", busquedaRetardada);
    }, [busquedaRetardada]);

    const prioridades = useConsulta(() => api.get("/api/prioridades"), []);
    const lista = useConsulta(() => api.get("/api/solicitudes", filtros), [parametros.toString()]);

    useEffect(() => suscribir(() => lista.recargar()), [suscribir, lista.recargar]);

    const filas = lista.datos?.datos ?? [];
    const rangoInvalido = filtros.desde && filtros.hasta && filtros.desde > filtros.hasta;
    const hayFiltros = ["estado", "prioridad_id", "plazo", "desde", "hasta", "q"].some((clave) => filtros[clave]);

    function limpiar() {
        setBusqueda("");
        setParametros({}, { replace: true });
    }

    return (
        <>
            <CabeceraPagina titulo={usuario.rol === "tecnico" ? "Mis asignaciones" : "Solicitudes"} descripcion="Consulte y dé seguimiento a las solicitudes de servicio técnico.">
                {(usuario.rol === "cliente" || usuario.rol === "administrador") && (
                    <Link className="boton boton-primario" to="/solicitudes/nueva">
                        Nueva solicitud
                    </Link>
                )}
            </CabeceraPagina>

            <section className="tarjeta" aria-label="Filtros">
                <div className="filtros">
                    <Campo etiqueta="Buscar">{(props) => <input {...props} type="search" placeholder="Código o descripción" value={busqueda} onChange={(evento) => setBusqueda(evento.target.value)} />}</Campo>
                    <Campo etiqueta="Estado">
                        {(props) => (
                            <select {...props} value={filtros.estado} onChange={(evento) => poner("estado", evento.target.value)}>
                                <option value="">Todos</option>
                                {ESTADOS.map((estado) => (
                                    <option key={estado} value={estado}>
                                        {estado}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Campo>
                    <Campo etiqueta="Prioridad">
                        {(props) => (
                            <select {...props} value={filtros.prioridad_id} onChange={(evento) => poner("prioridad_id", evento.target.value)}>
                                <option value="">Todas</option>
                                {prioridades.datos?.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.nombre}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Campo>
                    <Campo etiqueta="Plazo">
                        {(props) => (
                            <select {...props} value={filtros.plazo} onChange={(evento) => poner("plazo", evento.target.value)}>
                                <option value="">Todos</option>
                                <option value="en_plazo">En plazo</option>
                                <option value="proxima_a_vencer">Próxima a vencer</option>
                                <option value="vencida">Vencida</option>
                            </select>
                        )}
                    </Campo>
                    <Campo etiqueta="Creada desde">{(props) => <input {...props} type="date" value={filtros.desde} onChange={(evento) => poner("desde", evento.target.value)} />}</Campo>
                    <Campo etiqueta="Creada hasta" error={rangoInvalido ? "Debe ser posterior a la fecha inicial" : ""}>
                        {(props) => <input {...props} type="date" value={filtros.hasta} onChange={(evento) => poner("hasta", evento.target.value)} />}
                    </Campo>
                    <Campo etiqueta="Ordenar por">
                        {(props) => (
                            <select {...props} value={`${filtros.orden}:${filtros.sentido}`} onChange={(evento) => {
                                const [orden, sentido] = evento.target.value.split(":");
                                const siguiente = new URLSearchParams(parametros);
                                siguiente.set("orden", orden);
                                siguiente.set("sentido", sentido);
                                siguiente.delete("page");
                                setParametros(siguiente, { replace: true });
                            }}>
                                <option value="creada_en:desc">Más recientes</option>
                                <option value="creada_en:asc">Más antiguas</option>
                                <option value="fecha_limite:asc">Vencen primero</option>
                                <option value="prioridad:desc">Mayor prioridad</option>
                            </select>
                        )}
                    </Campo>
                    {hayFiltros && (
                        <button type="button" className="boton boton-secundario" onClick={limpiar}>
                            Limpiar filtros
                        </button>
                    )}
                </div>
            </section>

            <section className="tarjeta" style={{ marginTop: 16 }}>
                <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="No hay solicitudes" detalleVacio={hayFiltros ? "Ninguna solicitud coincide con los filtros aplicados." : "Aún no existen solicitudes para mostrar."}>
                    <div className="tabla-contenedor">
                        <table className="tabla-tarjetas">
                            <thead>
                                <tr>
                                    <th>Código</th>
                                    {esInterno && <th>Cliente</th>}
                                    <th>Categoría</th>
                                    <th>Prioridad</th>
                                    <th>Estado</th>
                                    <th>Técnico</th>
                                    <th>Creada</th>
                                    <th>Plazo</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((fila) => (
                                    <tr key={fila.id}>
                                        <td data-etiqueta="Código">
                                            <Link to={`/solicitudes/${fila.id}`}>{fila.codigo}</Link>
                                        </td>
                                        {esInterno && <td data-etiqueta="Cliente">{fila.cliente}</td>}
                                        <td data-etiqueta="Categoría">{fila.categoria}</td>
                                        <td data-etiqueta="Prioridad">
                                            <Insignia valor={fila.prioridad} />
                                        </td>
                                        <td data-etiqueta="Estado">
                                            <Insignia valor={fila.estado} />
                                        </td>
                                        <td data-etiqueta="Técnico">{fila.tecnico ?? "Sin asignar"}</td>
                                        <td data-etiqueta="Creada">{fechaHora(fila.creada_en)}</td>
                                        <td data-etiqueta="Plazo">
                                            <Insignia valor={textoPlazo(fila.plazo)} clase={fila.plazo.estado} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Paginacion paginacion={lista.datos?.paginacion} alCambiar={(pagina) => poner("page", String(pagina))} />
                </Estado>
            </section>
        </>
    );
}

export function NuevaSolicitud() {
    const { usuario } = useSesion();
    const navegar = useNavigate();
    const esAdmin = usuario.rol === "administrador";
    const [valores, setValores] = useState({ cliente_id: "", sede_id: "", categoria_id: "", prioridad_id: "", equipo_afectado: "", descripcion: "" });
    const [errores, setErrores] = useState({});
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);

    const catalogos = useConsulta(async () => {
        const [categorias, prioridades] = await Promise.all([api.get("/api/categorias"), api.get("/api/prioridades")]);
        const clientes = esAdmin ? (await api.get("/api/clientes", { limit: 50 })).datos : [];
        return { categorias: categorias.filter((c) => c.activa), prioridades: prioridades.filter((p) => p.activa), clientes };
    }, [esAdmin]);

    const clienteId = esAdmin ? valores.cliente_id : usuario.cliente_id;
    const sedes = useConsulta(() => (clienteId ? api.get(`/api/clientes/${clienteId}/sedes`) : Promise.resolve([])), [clienteId]);
    const sedesActivas = (sedes.datos ?? []).filter((sede) => sede.activa);

    function cambiar(evento) {
        const { name, value } = evento.target;
        setValores((previos) => ({ ...previos, [name]: value, ...(name === "cliente_id" ? { sede_id: "" } : {}) }));
    }

    const plazo = catalogos.datos?.prioridades.find((p) => String(p.id) === String(valores.prioridad_id))?.plazo_horas;

    async function enviar(evento) {
        evento.preventDefault();
        const nuevos = {
            cliente_id: esAdmin ? validarSeleccion(valores.cliente_id, "Seleccione el cliente") : "",
            sede_id: validarSeleccion(valores.sede_id, "Seleccione la sede"),
            categoria_id: validarSeleccion(valores.categoria_id, "Seleccione la categoría"),
            prioridad_id: validarSeleccion(valores.prioridad_id, "Seleccione la prioridad"),
            equipo_afectado: valores.equipo_afectado.length > 120 ? "No puede superar 120 caracteres" : "",
            descripcion: validarTexto(valores.descripcion, { etiqueta: "La descripción", minimo: 10, maximo: 2000 }),
        };
        setErrores(nuevos);
        setMensaje("");
        if (hayErrores(nuevos)) return;
        setEnviando(true);
        try {
            const cuerpo = {
                sede_id: Number(valores.sede_id),
                categoria_id: Number(valores.categoria_id),
                prioridad_id: Number(valores.prioridad_id),
                descripcion: valores.descripcion.trim(),
            };
            if (valores.equipo_afectado.trim()) cuerpo.equipo_afectado = valores.equipo_afectado.trim();
            if (esAdmin) cuerpo.cliente_id = Number(valores.cliente_id);
            const creada = await api.post("/api/solicitudes", cuerpo);
            navegar(`/solicitudes/${creada.id}`, { state: { creada: true } });
        } catch (fallo) {
            setMensaje(fallo.message);
            setErrores((previos) => ({ ...previos, ...erroresDeApi(fallo) }));
        } finally {
            setEnviando(false);
        }
    }

    return (
        <>
            <CabeceraPagina titulo="Nueva solicitud" descripcion="Describa el problema. El plazo de atención se calcula según la prioridad elegida." />
            <section className="tarjeta">
                <Estado cargando={catalogos.cargando} error={catalogos.error} alReintentar={catalogos.recargar}>
                    <form className="formulario" onSubmit={enviar} noValidate>
                        <Aviso tipo="error">{mensaje}</Aviso>
                        {esAdmin && (
                            <Campo etiqueta="Cliente" error={errores.cliente_id} requerido>
                                {(props) => (
                                    <select {...props} name="cliente_id" value={valores.cliente_id} onChange={cambiar}>
                                        <option value="">Seleccione…</option>
                                        {catalogos.datos?.clientes.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.razon_social}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Campo>
                        )}
                        <div className="rejilla rejilla-3">
                            <Campo etiqueta="Sede" error={errores.sede_id} requerido>
                                {(props) => (
                                    <select {...props} name="sede_id" value={valores.sede_id} onChange={cambiar} disabled={!clienteId}>
                                        <option value="">Seleccione…</option>
                                        {sedesActivas.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.nombre}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Campo>
                            <Campo etiqueta="Categoría" error={errores.categoria_id} requerido>
                                {(props) => (
                                    <select {...props} name="categoria_id" value={valores.categoria_id} onChange={cambiar}>
                                        <option value="">Seleccione…</option>
                                        {catalogos.datos?.categorias.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.nombre}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Campo>
                            <Campo etiqueta="Prioridad" error={errores.prioridad_id} ayuda={plazo ? `Plazo de atención: ${plazo} horas` : undefined} requerido>
                                {(props) => (
                                    <select {...props} name="prioridad_id" value={valores.prioridad_id} onChange={cambiar}>
                                        <option value="">Seleccione…</option>
                                        {catalogos.datos?.prioridades.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.nombre}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Campo>
                        </div>
                        <Campo etiqueta="Equipo afectado" error={errores.equipo_afectado}>
                            {(props) => <input {...props} name="equipo_afectado" value={valores.equipo_afectado} onChange={cambiar} />}
                        </Campo>
                        <Campo etiqueta="Descripción del problema" error={errores.descripcion} ayuda={`${valores.descripcion.length}/2000 caracteres`} requerido>
                            {(props) => <textarea {...props} name="descripcion" value={valores.descripcion} onChange={cambiar} />}
                        </Campo>
                        <div className="acciones-formulario">
                            <Link className="boton boton-secundario" to="/solicitudes">
                                Cancelar
                            </Link>
                            <button type="submit" className="boton boton-primario" disabled={enviando}>
                                {enviando ? "Registrando…" : "Registrar solicitud"}
                            </button>
                        </div>
                    </form>
                </Estado>
            </section>
        </>
    );
}
