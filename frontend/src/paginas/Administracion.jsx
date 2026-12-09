import { useState } from "react";
import { api } from "../servicios/api.js";
import { useConsulta } from "../hooks/useConsulta.js";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { Aviso, CabeceraPagina, Confirmar, Estado, Insignia, Modal, Paginacion } from "../componentes/ui.jsx";
import { FormularioModal } from "../componentes/FormularioGenerico.jsx";
import { validarEmail, validarEntero, validarPassword, validarRuc, validarSeleccion, validarTelefono, validarTexto } from "../utils/validaciones.js";

function usarAdministracion() {
    const [mensaje, setMensaje] = useState({ tipo: "exito", texto: "" });
    const [confirmacion, setConfirmacion] = useState(null);
    const [ocupado, setOcupado] = useState(false);

    function avisar(texto, tipo = "exito") {
        setMensaje({ tipo, texto });
    }

    async function confirmar() {
        setOcupado(true);
        try {
            await confirmacion.accion();
            avisar(confirmacion.exito);
        } catch (fallo) {
            avisar(fallo.message, "error");
        } finally {
            setOcupado(false);
            setConfirmacion(null);
        }
    }

    return { mensaje, avisar, confirmacion, setConfirmacion, ocupado, confirmar };
}

function Confirmacion({ estado }) {
    if (!estado.confirmacion) return null;
    return <Confirmar titulo={estado.confirmacion.titulo} mensaje={estado.confirmacion.mensaje} textoAccion={estado.confirmacion.boton ?? "Eliminar"} peligro ocupado={estado.ocupado} alConfirmar={estado.confirmar} alCancelar={() => estado.setConfirmacion(null)} />;
}

function EstadoActivo({ activo }) {
    return <Insignia valor={activo ? "Activo" : "Inactivo"} clase={activo ? "activo" : "inactivo"} />;
}

export function Usuarios() {
    const { usuario } = useSesion();
    const [pagina, setPagina] = useState(1);
    const lista = useConsulta(() => api.get("/api/usuarios", { page: pagina, limit: 10 }), [pagina]);
    const [formulario, setFormulario] = useState(null);
    const [clave, setClave] = useState(null);
    const estado = usarAdministracion();

    const camposNuevo = [
        { nombre: "nombre", etiqueta: "Nombre completo", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "El nombre", minimo: 3, maximo: 100 }) },
        { nombre: "email", etiqueta: "Correo electrónico", tipo: "email", requerido: true, validar: validarEmail },
        { nombre: "rol", etiqueta: "Rol", tipo: "select", requerido: true, opciones: [{ valor: "administrador", texto: "Administrador" }, { valor: "coordinador", texto: "Coordinador" }], validar: (v) => validarSeleccion(v, "Seleccione el rol") },
        { nombre: "password", etiqueta: "Contraseña inicial", tipo: "password", requerido: true, ayuda: "Mínimo 8 caracteres con letras y números", validar: validarPassword },
    ];
    const camposEdicion = [
        { nombre: "nombre", etiqueta: "Nombre completo", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "El nombre", minimo: 3, maximo: 100 }) },
        { nombre: "email", etiqueta: "Correo electrónico", tipo: "email", requerido: true, validar: validarEmail },
        { nombre: "activo", etiqueta: "Usuario activo", tipo: "checkbox" },
    ];

    async function guardar(valores) {
        if (formulario.fila) {
            await api.patch(`/api/usuarios/${formulario.fila.id}`, { nombre: valores.nombre.trim(), email: valores.email.trim(), activo: valores.activo });
            estado.avisar("Usuario actualizado");
        } else {
            await api.post("/api/usuarios", { nombre: valores.nombre.trim(), email: valores.email.trim(), rol: valores.rol, password: valores.password });
            estado.avisar("Usuario creado");
        }
        setFormulario(null);
        lista.recargar();
    }

    const filas = lista.datos?.datos ?? [];

    return (
        <>
            <CabeceraPagina titulo="Usuarios" descripcion="Administre las cuentas del personal interno.">
                <button type="button" className="boton boton-primario" onClick={() => setFormulario({ fila: null })}>
                    Nuevo usuario
                </button>
            </CabeceraPagina>
            <Aviso tipo={estado.mensaje.tipo}>{estado.mensaje.texto}</Aviso>
            <section className="tarjeta">
                <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="No hay usuarios">
                    <div className="tabla-contenedor">
                        <table className="tabla-tarjetas">
                            <thead>
                                <tr>
                                    <th>Nombre</th>
                                    <th>Correo</th>
                                    <th>Rol</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((fila) => (
                                    <tr key={fila.id}>
                                        <td data-etiqueta="Nombre">{fila.nombre}</td>
                                        <td data-etiqueta="Correo">{fila.email}</td>
                                        <td data-etiqueta="Rol">{fila.rol}</td>
                                        <td data-etiqueta="Estado">
                                            <EstadoActivo activo={fila.activo} />
                                        </td>
                                        <td data-etiqueta="Acciones">
                                            <div className="acciones-fila">
                                                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setFormulario({ fila })}>
                                                    Editar
                                                </button>
                                                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setClave(fila)}>
                                                    Contraseña
                                                </button>
                                                {fila.id !== usuario.id && fila.activo && (
                                                    <button
                                                        type="button"
                                                        className="boton boton-secundario boton-pequeno"
                                                        onClick={() => estado.setConfirmacion({ titulo: "Desactivar usuario", mensaje: `¿Desactivar la cuenta de ${fila.nombre}? No podrá iniciar sesión.`, boton: "Desactivar", exito: "Usuario desactivado", accion: async () => { await api.delete(`/api/usuarios/${fila.id}`); lista.recargar(); } })}
                                                    >
                                                        Desactivar
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Paginacion paginacion={lista.datos?.paginacion} alCambiar={setPagina} />
                </Estado>
            </section>
            {formulario && <FormularioModal titulo={formulario.fila ? "Editar usuario" : "Nuevo usuario"} campos={formulario.fila ? camposEdicion : camposNuevo} inicial={formulario.fila} alGuardar={guardar} alCerrar={() => setFormulario(null)} />}
            {clave && (
                <FormularioModal
                    titulo={`Nueva contraseña para ${clave.nombre}`}
                    campos={[{ nombre: "password", etiqueta: "Nueva contraseña", tipo: "password", requerido: true, validar: validarPassword }]}
                    alGuardar={async (valores) => {
                        await api.post(`/api/usuarios/${clave.id}/password`, { password: valores.password });
                        estado.avisar("Contraseña restablecida");
                        setClave(null);
                    }}
                    alCerrar={() => setClave(null)}
                />
            )}
            <Confirmacion estado={estado} />
        </>
    );
}

function Sedes({ cliente, alCerrar }) {
    const lista = useConsulta(() => api.get(`/api/clientes/${cliente.id}/sedes`), [cliente.id]);
    const [formulario, setFormulario] = useState(null);
    const estado = usarAdministracion();
    const campos = [
        { nombre: "nombre", etiqueta: "Nombre de la sede", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "El nombre", minimo: 2, maximo: 80 }) },
        { nombre: "direccion", etiqueta: "Dirección", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "La dirección", minimo: 5, maximo: 200 }) },
        { nombre: "activa", etiqueta: "Sede activa", tipo: "checkbox" },
    ];

    async function guardar(valores) {
        const cuerpo = { nombre: valores.nombre.trim(), direccion: valores.direccion.trim() };
        if (formulario.fila) await api.put(`/api/clientes/${cliente.id}/sedes/${formulario.fila.id}`, { ...cuerpo, activa: valores.activa });
        else await api.post(`/api/clientes/${cliente.id}/sedes`, cuerpo);
        setFormulario(null);
        estado.avisar("Sede guardada");
        lista.recargar();
    }

    const filas = lista.datos ?? [];

    return (
        <Modal titulo={`Sedes de ${cliente.razon_social}`} alCerrar={alCerrar} ancho="720px">
            <Aviso tipo={estado.mensaje.tipo}>{estado.mensaje.texto}</Aviso>
            <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="Sin sedes registradas">
                <div className="tabla-contenedor">
                    <table>
                        <thead>
                            <tr>
                                <th>Sede</th>
                                <th>Dirección</th>
                                <th>Estado</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filas.map((fila) => (
                                <tr key={fila.id}>
                                    <td>{fila.nombre}</td>
                                    <td>{fila.direccion}</td>
                                    <td>
                                        <EstadoActivo activo={fila.activa} />
                                    </td>
                                    <td>
                                        <div className="acciones-fila">
                                            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setFormulario({ fila })}>
                                                Editar
                                            </button>
                                            <button
                                                type="button"
                                                className="boton boton-secundario boton-pequeno"
                                                onClick={() => estado.setConfirmacion({ titulo: "Eliminar sede", mensaje: `¿Eliminar la sede ${fila.nombre}?`, exito: "Sede eliminada", accion: async () => { await api.delete(`/api/clientes/${cliente.id}/sedes/${fila.id}`); lista.recargar(); } })}
                                            >
                                                Eliminar
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Estado>
            <div className="acciones-formulario">
                <button type="button" className="boton boton-primario" onClick={() => setFormulario({ fila: null })}>
                    Nueva sede
                </button>
            </div>
            {formulario && <FormularioModal titulo={formulario.fila ? "Editar sede" : "Nueva sede"} campos={formulario.fila ? campos : campos.slice(0, 2)} inicial={formulario.fila ? { ...formulario.fila } : undefined} alGuardar={guardar} alCerrar={() => setFormulario(null)} />}
            <Confirmacion estado={estado} />
        </Modal>
    );
}

export function Clientes() {
    const { usuario } = useSesion();
    const esAdmin = usuario.rol === "administrador";
    const [pagina, setPagina] = useState(1);
    const lista = useConsulta(() => api.get("/api/clientes", { page: pagina, limit: 10 }), [pagina]);
    const [formulario, setFormulario] = useState(null);
    const [sedes, setSedes] = useState(null);
    const estado = usarAdministracion();

    const campos = (nuevo) => [
        { nombre: "razon_social", etiqueta: "Razón social", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "La razón social", minimo: 3, maximo: 120 }) },
        { nombre: "ruc", etiqueta: "RUC", requerido: true, ayuda: "13 dígitos terminados en 001", validar: validarRuc },
        { nombre: "telefono", etiqueta: "Teléfono", validar: validarTelefono },
        { nombre: "email", etiqueta: "Correo de acceso", tipo: "email", requerido: true, validar: validarEmail },
        ...(nuevo
            ? [
                  { nombre: "password", etiqueta: "Contraseña inicial", tipo: "password", requerido: true, validar: validarPassword },
                  { nombre: "sede_nombre", etiqueta: "Sede principal", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "El nombre de la sede", minimo: 2, maximo: 80 }) },
                  { nombre: "sede_direccion", etiqueta: "Dirección de la sede", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "La dirección", minimo: 5, maximo: 200 }) },
              ]
            : [{ nombre: "activo", etiqueta: "Cliente activo", tipo: "checkbox" }]),
    ];

    async function guardar(valores) {
        const base = { razon_social: valores.razon_social.trim(), ruc: valores.ruc.trim(), email: valores.email.trim() };
        if (valores.telefono.trim()) base.telefono = valores.telefono.trim();
        if (formulario.fila) {
            await api.put(`/api/clientes/${formulario.fila.id}`, { ...base, activo: valores.activo });
            estado.avisar("Cliente actualizado");
        } else {
            await api.post("/api/clientes", { ...base, password: valores.password, sede_principal: { nombre: valores.sede_nombre.trim(), direccion: valores.sede_direccion.trim() } });
            estado.avisar("Cliente registrado");
        }
        setFormulario(null);
        lista.recargar();
    }

    const filas = lista.datos?.datos ?? [];

    return (
        <>
            <CabeceraPagina titulo="Clientes" descripcion="Empresas e instituciones que solicitan servicio técnico.">
                {esAdmin && (
                    <button type="button" className="boton boton-primario" onClick={() => setFormulario({ fila: null })}>
                        Nuevo cliente
                    </button>
                )}
            </CabeceraPagina>
            <Aviso tipo={estado.mensaje.tipo}>{estado.mensaje.texto}</Aviso>
            <section className="tarjeta">
                <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="No hay clientes">
                    <div className="tabla-contenedor">
                        <table className="tabla-tarjetas">
                            <thead>
                                <tr>
                                    <th>Razón social</th>
                                    <th>RUC</th>
                                    <th>Correo</th>
                                    <th>Sedes</th>
                                    <th>Solicitudes</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((fila) => (
                                    <tr key={fila.id}>
                                        <td data-etiqueta="Razón social">{fila.razon_social}</td>
                                        <td data-etiqueta="RUC">{fila.ruc}</td>
                                        <td data-etiqueta="Correo">{fila.email}</td>
                                        <td data-etiqueta="Sedes">{fila.sedes}</td>
                                        <td data-etiqueta="Solicitudes">{fila.solicitudes}</td>
                                        <td data-etiqueta="Estado">
                                            <EstadoActivo activo={fila.activo} />
                                        </td>
                                        <td data-etiqueta="Acciones">
                                            <div className="acciones-fila">
                                                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setSedes(fila)}>
                                                    Sedes
                                                </button>
                                                {esAdmin && (
                                                    <>
                                                        <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setFormulario({ fila })}>
                                                            Editar
                                                        </button>
                                                        {fila.activo && (
                                                            <button
                                                                type="button"
                                                                className="boton boton-secundario boton-pequeno"
                                                                onClick={() => estado.setConfirmacion({ titulo: "Desactivar cliente", mensaje: `¿Desactivar a ${fila.razon_social}? No podrá registrar solicitudes.`, boton: "Desactivar", exito: "Cliente desactivado", accion: async () => { await api.delete(`/api/clientes/${fila.id}`); lista.recargar(); } })}
                                                            >
                                                                Desactivar
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Paginacion paginacion={lista.datos?.paginacion} alCambiar={setPagina} />
                </Estado>
            </section>
            {formulario && <FormularioModal titulo={formulario.fila ? "Editar cliente" : "Nuevo cliente"} campos={campos(!formulario.fila)} inicial={formulario.fila} alGuardar={guardar} alCerrar={() => setFormulario(null)} />}
            {sedes && <Sedes cliente={sedes} alCerrar={() => setSedes(null)} />}
            <Confirmacion estado={estado} />
        </>
    );
}

export function Tecnicos() {
    const { usuario } = useSesion();
    const esAdmin = usuario.rol === "administrador";
    const [pagina, setPagina] = useState(1);
    const lista = useConsulta(() => api.get("/api/tecnicos", { page: pagina, limit: 10 }), [pagina]);
    const especialidades = useConsulta(() => api.get("/api/especialidades"), []);
    const parametros = useConsulta(() => (esAdmin ? api.get("/api/parametros") : Promise.resolve([])), [esAdmin]);
    const [formulario, setFormulario] = useState(null);
    const estado = usarAdministracion();

    const opciones = (especialidades.datos ?? []).filter((e) => e.activa).map((e) => ({ valor: e.id, texto: e.nombre }));
    const cargaPorDefecto = (parametros.datos ?? []).find((p) => p.clave === "carga_maxima_defecto")?.valor ?? 5;

    const campos = (nuevo) => [
        { nombre: "nombre", etiqueta: "Nombre completo", requerido: true, validar: (v) => validarTexto(v, { etiqueta: "El nombre", minimo: 3, maximo: 100 }) },
        { nombre: "email", etiqueta: "Correo electrónico", tipo: "email", requerido: true, validar: validarEmail },
        ...(nuevo ? [{ nombre: "password", etiqueta: "Contraseña inicial", tipo: "password", requerido: true, validar: validarPassword }] : []),
        { nombre: "especialidad_id", etiqueta: "Especialidad", tipo: "select", requerido: true, opciones, validar: (v) => validarSeleccion(v, "Seleccione la especialidad") },
        { nombre: "carga_maxima", etiqueta: "Carga máxima simultánea", tipo: "number", requerido: true, porDefecto: String(cargaPorDefecto), validar: (v) => validarEntero(v, { etiqueta: "La carga máxima", minimo: 1, maximo: 50 }) },
        { nombre: "disponible", etiqueta: "Disponible para asignaciones", tipo: "checkbox" },
        ...(nuevo ? [] : [{ nombre: "activo", etiqueta: "Técnico activo", tipo: "checkbox" }]),
    ];

    async function guardar(valores) {
        const cuerpo = {
            nombre: valores.nombre.trim(),
            email: valores.email.trim(),
            especialidad_id: Number(valores.especialidad_id),
            carga_maxima: Number(valores.carga_maxima),
            disponible: valores.disponible,
        };
        if (formulario.fila) {
            await api.put(`/api/tecnicos/${formulario.fila.id}`, { ...cuerpo, activo: valores.activo });
            estado.avisar("Técnico actualizado");
        } else {
            await api.post("/api/tecnicos", { ...cuerpo, password: valores.password });
            estado.avisar("Técnico registrado");
        }
        setFormulario(null);
        lista.recargar();
    }

    async function alternarDisponible(fila) {
        try {
            await api.put(`/api/tecnicos/${fila.id}`, { disponible: !fila.disponible });
            estado.avisar(fila.disponible ? "Técnico marcado como no disponible" : "Técnico marcado como disponible");
            lista.recargar();
        } catch (fallo) {
            estado.avisar(fallo.message, "error");
        }
    }

    const filas = lista.datos?.datos ?? [];

    return (
        <>
            <CabeceraPagina titulo="Técnicos" descripcion="Personal técnico, especialidad, disponibilidad y carga de trabajo.">
                {esAdmin && (
                    <button type="button" className="boton boton-primario" onClick={() => setFormulario({ fila: null })} disabled={especialidades.cargando}>
                        Nuevo técnico
                    </button>
                )}
            </CabeceraPagina>
            <Aviso tipo={estado.mensaje.tipo}>{estado.mensaje.texto}</Aviso>
            <section className="tarjeta">
                <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="No hay técnicos">
                    <div className="tabla-contenedor">
                        <table className="tabla-tarjetas">
                            <thead>
                                <tr>
                                    <th>Técnico</th>
                                    <th>Especialidad</th>
                                    <th>Carga</th>
                                    <th>Disponible</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((fila) => (
                                    <tr key={fila.id}>
                                        <td data-etiqueta="Técnico">
                                            {fila.nombre}
                                            <br />
                                            <small>{fila.email}</small>
                                        </td>
                                        <td data-etiqueta="Especialidad">{fila.especialidad}</td>
                                        <td data-etiqueta="Carga">
                                            {fila.carga_actual} / {fila.carga_maxima}
                                        </td>
                                        <td data-etiqueta="Disponible">
                                            <Insignia valor={fila.disponible ? "Sí" : "No"} clase={fila.disponible ? "activo" : "inactivo"} />
                                        </td>
                                        <td data-etiqueta="Estado">
                                            <EstadoActivo activo={fila.activo} />
                                        </td>
                                        <td data-etiqueta="Acciones">
                                            {esAdmin && (
                                                <div className="acciones-fila">
                                                    <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setFormulario({ fila: { ...fila, especialidad_id: fila.especialidad_id } })}>
                                                        Editar
                                                    </button>
                                                    <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => alternarDisponible(fila)}>
                                                        {fila.disponible ? "Marcar no disponible" : "Marcar disponible"}
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Paginacion paginacion={lista.datos?.paginacion} alCambiar={setPagina} />
                </Estado>
            </section>
            {formulario && <FormularioModal titulo={formulario.fila ? "Editar técnico" : "Nuevo técnico"} campos={campos(!formulario.fila)} inicial={formulario.fila ?? { disponible: true }} alGuardar={guardar} alCerrar={() => setFormulario(null)} />}
        </>
    );
}
