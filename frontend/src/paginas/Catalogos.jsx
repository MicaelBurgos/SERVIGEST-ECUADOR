import { useState } from "react";
import { api } from "../servicios/api.js";
import { useConsulta } from "../hooks/useConsulta.js";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { Aviso, CabeceraPagina, Confirmar, Estado, Insignia } from "../componentes/ui.jsx";
import { FormularioModal } from "../componentes/FormularioGenerico.jsx";
import { validarEntero, validarSeleccion, validarTexto } from "../utils/validaciones.js";

function Activo({ valor }) {
    return <Insignia valor={valor ? "Activa" : "Inactiva"} clase={valor ? "activo" : "inactivo"} />;
}

function Tabla({ titulo, ruta, columnas, campos, esAdmin, pasarCampos }) {
    const lista = useConsulta(() => api.get(ruta), [ruta]);
    const extra = pasarCampos ? pasarCampos() : null;
    const [formulario, setFormulario] = useState(null);
    const [confirmacion, setConfirmacion] = useState(null);
    const [ocupado, setOcupado] = useState(false);
    const [mensaje, setMensaje] = useState({ tipo: "exito", texto: "" });

    const camposActivos = typeof campos === "function" ? campos(extra) : campos;

    async function guardar(valores) {
        const cuerpo = {};
        for (const campo of camposActivos) {
            const valor = valores[campo.nombre];
            cuerpo[campo.nombre] = campo.numerico ? Number(valor) : typeof valor === "string" ? valor.trim() : valor;
        }
        if (formulario.fila) await api.put(`${ruta}/${formulario.fila.id}`, cuerpo);
        else {
            delete cuerpo.activa;
            await api.post(ruta, cuerpo);
        }
        setMensaje({ tipo: "exito", texto: `${titulo}: registro guardado` });
        setFormulario(null);
        lista.recargar();
    }

    async function eliminar() {
        setOcupado(true);
        try {
            await api.delete(`${ruta}/${confirmacion.id}`);
            setMensaje({ tipo: "exito", texto: `${titulo}: registro eliminado` });
            lista.recargar();
        } catch (fallo) {
            setMensaje({ tipo: "error", texto: fallo.message });
        } finally {
            setOcupado(false);
            setConfirmacion(null);
        }
    }

    const filas = lista.datos ?? [];

    return (
        <section className="tarjeta">
            <div className="cabecera-pagina" style={{ marginBottom: 10 }}>
                <h2>{titulo}</h2>
                {esAdmin && (
                    <button type="button" className="boton boton-primario boton-pequeno" onClick={() => setFormulario({ fila: null })}>
                        Nuevo registro
                    </button>
                )}
            </div>
            <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>
            <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="Sin registros">
                <div className="tabla-contenedor">
                    <table className="tabla-tarjetas">
                        <thead>
                            <tr>
                                {columnas.map((columna) => (
                                    <th key={columna.etiqueta}>{columna.etiqueta}</th>
                                ))}
                                {esAdmin && <th>Acciones</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {filas.map((fila) => (
                                <tr key={fila.id}>
                                    {columnas.map((columna) => (
                                        <td key={columna.etiqueta} data-etiqueta={columna.etiqueta}>
                                            {columna.mostrar ? columna.mostrar(fila) : fila[columna.campo]}
                                        </td>
                                    ))}
                                    {esAdmin && (
                                        <td data-etiqueta="Acciones">
                                            <div className="acciones-fila">
                                                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setFormulario({ fila })}>
                                                    Editar
                                                </button>
                                                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setConfirmacion(fila)}>
                                                    Eliminar
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Estado>
            {formulario && <FormularioModal titulo={`${formulario.fila ? "Editar" : "Nuevo"} registro`} campos={formulario.fila ? camposActivos : camposActivos.filter((campo) => campo.nombre !== "activa")} inicial={formulario.fila ?? undefined} alGuardar={guardar} alCerrar={() => setFormulario(null)} />}
            {confirmacion && <Confirmar titulo="Eliminar registro" mensaje={`¿Eliminar "${confirmacion.nombre}"? Si está en uso se desactivará o la operación será rechazada.`} textoAccion="Eliminar" peligro ocupado={ocupado} alConfirmar={eliminar} alCancelar={() => setConfirmacion(null)} />}
        </section>
    );
}

function Parametros({ esAdmin }) {
    const lista = useConsulta(() => api.get("/api/parametros"), []);
    const [formulario, setFormulario] = useState(null);
    const [mensaje, setMensaje] = useState({ tipo: "exito", texto: "" });
    const filas = lista.datos ?? [];

    return (
        <section className="tarjeta">
            <h2>Parámetros operativos</h2>
            <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>
            <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="Sin parámetros">
                <div className="tabla-contenedor">
                    <table className="tabla-tarjetas">
                        <thead>
                            <tr>
                                <th>Parámetro</th>
                                <th>Descripción</th>
                                <th>Valor</th>
                                {esAdmin && <th>Acciones</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {filas.map((fila) => (
                                <tr key={fila.clave}>
                                    <td data-etiqueta="Parámetro">
                                        <code>{fila.clave}</code>
                                    </td>
                                    <td data-etiqueta="Descripción">{fila.descripcion}</td>
                                    <td data-etiqueta="Valor">{fila.valor}</td>
                                    {esAdmin && (
                                        <td data-etiqueta="Acciones">
                                            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setFormulario(fila)}>
                                                Modificar
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Estado>
            {formulario && (
                <FormularioModal
                    titulo={`Modificar ${formulario.clave}`}
                    campos={[{ nombre: "valor", etiqueta: "Valor", tipo: "number", requerido: true, ayuda: formulario.descripcion, validar: (v) => validarEntero(v, { etiqueta: "El valor", minimo: 1, maximo: 100000 }) }]}
                    inicial={formulario}
                    alGuardar={async (valores) => {
                        await api.put(`/api/parametros/${formulario.clave}`, { valor: Number(valores.valor) });
                        setMensaje({ tipo: "exito", texto: "Parámetro actualizado" });
                        setFormulario(null);
                        lista.recargar();
                    }}
                    alCerrar={() => setFormulario(null)}
                />
            )}
        </section>
    );
}

export default function Catalogos() {
    const { usuario } = useSesion();
    const esAdmin = usuario.rol === "administrador";
    const [pestana, setPestana] = useState("especialidades");
    const especialidades = useConsulta(() => api.get("/api/especialidades"), []);
    const opcionesEspecialidad = (especialidades.datos ?? []).map((e) => ({ valor: e.id, texto: e.nombre }));

    const nombre = (maximo) => ({ nombre: "nombre", etiqueta: "Nombre", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "El nombre", minimo: 3, maximo }) });
    const activa = { nombre: "activa", etiqueta: "Activo", tipo: "checkbox" };

    const secciones = {
        especialidades: { etiqueta: "Especialidades" },
        categorias: { etiqueta: "Categorías" },
        prioridades: { etiqueta: "Prioridades y plazos" },
        parametros: { etiqueta: "Parámetros" },
    };

    return (
        <>
            <CabeceraPagina titulo="Catálogos" descripcion={esAdmin ? "Configure especialidades, categorías, prioridades y parámetros del sistema." : "Consulta de catálogos y parámetros del sistema."} />
            <div className="pestanas" role="tablist">
                {Object.entries(secciones).map(([clave, seccion]) => (
                    <button key={clave} type="button" role="tab" aria-selected={pestana === clave} onClick={() => setPestana(clave)}>
                        {seccion.etiqueta}
                    </button>
                ))}
            </div>
            {pestana === "especialidades" && (
                <Tabla
                    titulo="Especialidades"
                    ruta="/api/especialidades"
                    esAdmin={esAdmin}
                    columnas={[
                        { etiqueta: "Nombre", campo: "nombre" },
                        { etiqueta: "Categorías", campo: "categorias" },
                        { etiqueta: "Técnicos", campo: "tecnicos" },
                        { etiqueta: "Estado", mostrar: (fila) => <Activo valor={fila.activa} /> },
                    ]}
                    campos={[nombre(60), activa]}
                />
            )}
            {pestana === "categorias" && (
                <Tabla
                    titulo="Categorías"
                    ruta="/api/categorias"
                    esAdmin={esAdmin}
                    columnas={[
                        { etiqueta: "Nombre", campo: "nombre" },
                        { etiqueta: "Especialidad", campo: "especialidad" },
                        { etiqueta: "Estado", mostrar: (fila) => <Activo valor={fila.activa} /> },
                    ]}
                    campos={[nombre(80), { nombre: "especialidad_id", etiqueta: "Especialidad", tipo: "select", requerido: true, numerico: true, opciones: opcionesEspecialidad, validar: (v) => validarSeleccion(v, "Seleccione la especialidad") }, activa]}
                />
            )}
            {pestana === "prioridades" && (
                <Tabla
                    titulo="Prioridades"
                    ruta="/api/prioridades"
                    esAdmin={esAdmin}
                    columnas={[
                        { etiqueta: "Nombre", campo: "nombre" },
                        { etiqueta: "Plazo (horas)", campo: "plazo_horas" },
                        { etiqueta: "Estado", mostrar: (fila) => <Activo valor={fila.activa} /> },
                    ]}
                    campos={[nombre(20), { nombre: "plazo_horas", etiqueta: "Plazo de atención (horas)", tipo: "number", requerido: true, numerico: true, validar: (v) => validarEntero(v, { etiqueta: "El plazo", minimo: 1, maximo: 8760 }) }, activa]}
                />
            )}
            {pestana === "parametros" && <Parametros esAdmin={esAdmin} />}
        </>
    );
}
