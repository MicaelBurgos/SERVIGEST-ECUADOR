import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, descargar } from "../servicios/api.js";
import { useConsulta } from "../hooks/useConsulta.js";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { useNotificaciones } from "../contexto/ContextoNotificaciones.jsx";
import { Aviso, CabeceraPagina, Campo, Estado, Insignia } from "../componentes/ui.jsx";
import { fechaHora, hoyISO, restarDias, textoPlazo } from "../utils/formato.js";

const COLORES_ESTADO = {
    registrada: "#8b97a6",
    aprobada: "#3b7bd4",
    asignada: "#7b61d1",
    "en proceso": "#f08a00",
    "pendiente de información": "#d9672b",
    resuelta: "#2e9e63",
    cerrada: "#1b7f4b",
    cancelada: "#b3261e",
};

const COLORES_PRIORIDAD = { baja: "#8b97a6", media: "#3b7bd4", alta: "#f08a00", critica: "#b3261e" };

function Kpi({ titulo, valor, clase = "" }) {
    return (
        <div className={`kpi ${clase}`}>
            <span>{titulo}</span>
            <strong>{valor}</strong>
        </div>
    );
}

export default function Dashboard() {
    const { usuario } = useSesion();
    const { suscribir } = useNotificaciones();
    const esInterno = usuario.rol === "administrador" || usuario.rol === "coordinador";
    const [filtros, setFiltros] = useState({ desde: restarDias(hoyISO(), 30), hasta: hoyISO(), agrupar: "dia", prioridad_id: "", categoria_id: "", cliente_id: "", tecnico_id: "" });
    const [errorFiltro, setErrorFiltro] = useState("");
    const [mensajeDescarga, setMensajeDescarga] = useState("");

    const catalogos = useConsulta(async () => {
        const [prioridades, categorias] = await Promise.all([api.get("/api/prioridades"), api.get("/api/categorias")]);
        let clientes = [];
        let tecnicos = [];
        if (esInterno) {
            const [c, t] = await Promise.all([api.get("/api/clientes", { limit: 50 }), api.get("/api/tecnicos", { limit: 50 })]);
            clientes = c.datos;
            tecnicos = t.datos;
        }
        return { prioridades, categorias, clientes, tecnicos };
    }, [esInterno]);

    const indicadores = useConsulta(() => api.get("/api/dashboard/indicadores", filtros), [filtros]);

    useEffect(() => suscribir(() => indicadores.recargar()), [suscribir, indicadores.recargar]);

    function cambiar(evento) {
        const { name, value } = evento.target;
        const siguiente = { ...filtros, [name]: value };
        if (siguiente.desde && siguiente.hasta && siguiente.desde > siguiente.hasta) {
            setErrorFiltro("La fecha inicial no puede ser posterior a la final");
            setFiltros({ ...siguiente });
            return;
        }
        setErrorFiltro("");
        setFiltros(siguiente);
    }

    const datos = indicadores.datos;
    const grafica = useMemo(() => {
        if (!datos) return null;
        return {
            estados: datos.por_estado.filter((fila) => fila.total > 0),
            prioridades: datos.por_prioridad,
            evolucion: datos.evolucion,
            categorias: datos.por_categoria,
        };
    }, [datos]);

    async function exportar() {
        setMensajeDescarga("");
        try {
            await descargar("/api/dashboard/reporte.csv", "reporte_solicitudes.csv", filtros);
        } catch (error) {
            setMensajeDescarga(error.message);
        }
    }

    const hayDatos = datos && datos.resumen.total > 0;

    return (
        <>
            <CabeceraPagina titulo="Panel de indicadores" descripcion={usuario.rol === "cliente" ? "Resumen de sus solicitudes" : usuario.rol === "tecnico" ? "Resumen de sus asignaciones" : "Operación general del servicio técnico"}>
                {esInterno && (
                    <button type="button" className="boton boton-secundario" onClick={exportar}>
                        Descargar reporte CSV
                    </button>
                )}
            </CabeceraPagina>
            <Aviso tipo="error">{mensajeDescarga}</Aviso>

            <section className="tarjeta" aria-label="Filtros">
                <div className="filtros">
                    <Campo etiqueta="Desde">{(props) => <input {...props} type="date" name="desde" value={filtros.desde} max={filtros.hasta || undefined} onChange={cambiar} />}</Campo>
                    <Campo etiqueta="Hasta">{(props) => <input {...props} type="date" name="hasta" value={filtros.hasta} min={filtros.desde || undefined} onChange={cambiar} />}</Campo>
                    <Campo etiqueta="Agrupar por">
                        {(props) => (
                            <select {...props} name="agrupar" value={filtros.agrupar} onChange={cambiar}>
                                <option value="dia">Día</option>
                                <option value="semana">Semana</option>
                                <option value="mes">Mes</option>
                            </select>
                        )}
                    </Campo>
                    <Campo etiqueta="Prioridad">
                        {(props) => (
                            <select {...props} name="prioridad_id" value={filtros.prioridad_id} onChange={cambiar}>
                                <option value="">Todas</option>
                                {catalogos.datos?.prioridades.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.nombre}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Campo>
                    <Campo etiqueta="Categoría">
                        {(props) => (
                            <select {...props} name="categoria_id" value={filtros.categoria_id} onChange={cambiar}>
                                <option value="">Todas</option>
                                {catalogos.datos?.categorias.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.nombre}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Campo>
                    {esInterno && (
                        <>
                            <Campo etiqueta="Cliente">
                                {(props) => (
                                    <select {...props} name="cliente_id" value={filtros.cliente_id} onChange={cambiar}>
                                        <option value="">Todos</option>
                                        {catalogos.datos?.clientes.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.razon_social}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Campo>
                            <Campo etiqueta="Técnico">
                                {(props) => (
                                    <select {...props} name="tecnico_id" value={filtros.tecnico_id} onChange={cambiar}>
                                        <option value="">Todos</option>
                                        {catalogos.datos?.tecnicos.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {t.nombre}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Campo>
                        </>
                    )}
                </div>
                {errorFiltro && <p className="mensaje-error" role="alert">{errorFiltro}</p>}
            </section>

            <div style={{ marginTop: 16 }}>
                <Estado cargando={indicadores.cargando && !datos} error={indicadores.error && !datos ? indicadores.error : null} alReintentar={indicadores.recargar} vacio={false}>
                    {datos && (
                        <>
                            <div className="rejilla rejilla-kpi">
                                <Kpi titulo="Solicitudes en el periodo" valor={datos.resumen.total} />
                                <Kpi titulo="Abiertas" valor={datos.resumen.abiertas} />
                                <Kpi titulo="Resueltas" valor={datos.resumen.resueltas} />
                                <Kpi titulo="Cumplimiento de plazos" valor={datos.cumplimiento.porcentaje === null ? "—" : `${datos.cumplimiento.porcentaje}%`} />
                                <Kpi titulo="Tiempo medio de resolución" valor={datos.resumen.tiempo_promedio_resolucion_horas === null ? "—" : `${datos.resumen.tiempo_promedio_resolucion_horas} h`} />
                                <Kpi titulo="Vencidas ahora" valor={datos.vencimientos.vencidas} clase={datos.vencimientos.vencidas ? "alerta" : ""} />
                                <Kpi titulo="Próximas a vencer" valor={datos.vencimientos.proximas_a_vencer} clase={datos.vencimientos.proximas_a_vencer ? "advertencia" : ""} />
                            </div>

                            {!hayDatos ? (
                                <div className="tarjeta" style={{ marginTop: 16 }}>
                                    <Estado vacio tituloVacio="Sin solicitudes en el periodo" detalleVacio="Ajuste las fechas o los filtros para ver información." />
                                </div>
                            ) : (
                                <>
                                    <div className="rejilla rejilla-2" style={{ marginTop: 16 }}>
                                        <section className="tarjeta">
                                            <h2>Solicitudes por estado</h2>
                                            <div className="grafico">
                                                <ResponsiveContainer>
                                                    <PieChart>
                                                        <Pie isAnimationActive={false} data={grafica.estados} dataKey="total" nameKey="estado" innerRadius={55} outerRadius={95} paddingAngle={2}>
                                                            {grafica.estados.map((fila) => (
                                                                <Cell key={fila.estado} fill={COLORES_ESTADO[fila.estado]} />
                                                            ))}
                                                        </Pie>
                                                        <Tooltip />
                                                        <Legend />
                                                    </PieChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </section>
                                        <section className="tarjeta">
                                            <h2>Solicitudes por prioridad</h2>
                                            <div className="grafico">
                                                <ResponsiveContainer>
                                                    <BarChart data={grafica.prioridades}>
                                                        <CartesianGrid strokeDasharray="3 3" />
                                                        <XAxis dataKey="prioridad" />
                                                        <YAxis allowDecimals={false} />
                                                        <Tooltip />
                                                        <Bar dataKey="total" name="Solicitudes" radius={[4, 4, 0, 0]}>
                                                            {grafica.prioridades.map((fila) => (
                                                                <Cell key={fila.prioridad} fill={COLORES_PRIORIDAD[fila.prioridad] ?? "#3b7bd4"} />
                                                            ))}
                                                        </Bar>
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </section>
                                    </div>
                                    <section className="tarjeta">
                                        <h2>Evolución en el tiempo</h2>
                                        <div className="grafico">
                                            <ResponsiveContainer>
                                                <LineChart data={grafica.evolucion}>
                                                    <CartesianGrid strokeDasharray="3 3" />
                                                    <XAxis dataKey="periodo" minTickGap={24} />
                                                    <YAxis allowDecimals={false} />
                                                    <Tooltip />
                                                    <Legend />
                                                    <Line type="linear" dataKey="creadas" name="Creadas" stroke="#14407a" strokeWidth={2} dot={false} />
                                                    <Line type="linear" dataKey="resueltas" name="Resueltas" stroke="#2e9e63" strokeWidth={2} dot={false} />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </section>
                                    <section className="tarjeta">
                                        <h2>Solicitudes por categoría</h2>
                                        <div className="grafico">
                                            <ResponsiveContainer>
                                                <BarChart data={grafica.categorias} layout="vertical" margin={{ left: 40 }}>
                                                    <CartesianGrid strokeDasharray="3 3" />
                                                    <XAxis type="number" allowDecimals={false} />
                                                    <YAxis type="category" dataKey="categoria" width={170} />
                                                    <Tooltip />
                                                    <Bar dataKey="total" name="Solicitudes" fill="#14407a" radius={[0, 4, 4, 0]} />
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </section>
                                </>
                            )}

                            {datos.carga_tecnicos.length > 0 && (
                                <section className="tarjeta">
                                    <h2>Carga por técnico</h2>
                                    <div className="tabla-contenedor">
                                        <table className="tabla-tarjetas">
                                            <thead>
                                                <tr>
                                                    <th>Técnico</th>
                                                    <th>Especialidad</th>
                                                    <th>Disponible</th>
                                                    <th>Carga</th>
                                                    <th>Utilización</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {datos.carga_tecnicos.map((fila) => (
                                                    <tr key={fila.tecnico_id}>
                                                        <td data-etiqueta="Técnico">{fila.tecnico}</td>
                                                        <td data-etiqueta="Especialidad">{fila.especialidad}</td>
                                                        <td data-etiqueta="Disponible">
                                                            <Insignia valor={fila.disponible ? "Sí" : "No"} clase={fila.disponible ? "activo" : "inactivo"} />
                                                        </td>
                                                        <td data-etiqueta="Carga">
                                                            {fila.carga_actual} / {fila.carga_maxima}
                                                        </td>
                                                        <td data-etiqueta="Utilización">
                                                            <div className={`barra-progreso ${fila.utilizacion_pct >= 100 ? "llena" : ""}`} role="img" aria-label={`${fila.utilizacion_pct}%`}>
                                                                <span style={{ width: `${Math.min(100, fila.utilizacion_pct)}%` }} />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>
                            )}

                            <section className="tarjeta">
                                <h2>Solicitudes vencidas o próximas a vencer</h2>
                                {datos.vencimientos.lista.length === 0 ? (
                                    <Estado vacio tituloVacio="Sin alertas de vencimiento" detalleVacio="No hay solicitudes vencidas ni por vencer." />
                                ) : (
                                    <div className="tabla-contenedor">
                                        <table className="tabla-tarjetas">
                                            <thead>
                                                <tr>
                                                    <th>Código</th>
                                                    <th>Cliente</th>
                                                    <th>Prioridad</th>
                                                    <th>Estado</th>
                                                    <th>Técnico</th>
                                                    <th>Fecha límite</th>
                                                    <th>Plazo</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {datos.vencimientos.lista.map((fila) => (
                                                    <tr key={fila.id}>
                                                        <td data-etiqueta="Código">
                                                            <Link to={`/solicitudes/${fila.id}`}>{fila.codigo}</Link>
                                                        </td>
                                                        <td data-etiqueta="Cliente">{fila.cliente}</td>
                                                        <td data-etiqueta="Prioridad">
                                                            <Insignia valor={fila.prioridad} />
                                                        </td>
                                                        <td data-etiqueta="Estado">
                                                            <Insignia valor={fila.estado} />
                                                        </td>
                                                        <td data-etiqueta="Técnico">{fila.tecnico ?? "Sin asignar"}</td>
                                                        <td data-etiqueta="Fecha límite">{fechaHora(fila.fecha_limite)}</td>
                                                        <td data-etiqueta="Plazo">
                                                            <Insignia valor={textoPlazo(fila.plazo)} clase={fila.plazo.estado} />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        </>
                    )}
                </Estado>
            </div>
        </>
    );
}
