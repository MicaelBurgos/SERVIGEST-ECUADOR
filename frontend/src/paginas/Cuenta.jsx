import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../servicios/api.js";
import { useConsulta } from "../hooks/useConsulta.js";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { useNotificaciones } from "../contexto/ContextoNotificaciones.jsx";
import { Aviso, CabeceraPagina, Campo, Estado, Paginacion } from "../componentes/ui.jsx";
import { erroresDeApi, hayErrores, validarEmail, validarPassword, validarTexto } from "../utils/validaciones.js";
import { fechaHora } from "../utils/formato.js";

export function Notificaciones() {
    const { marcarLeida, marcarTodas, recargar, suscribir } = useNotificaciones();
    const [pagina, setPagina] = useState(1);
    const [soloNoLeidas, setSoloNoLeidas] = useState(false);
    const [mensaje, setMensaje] = useState("");
    const lista = useConsulta(() => api.get("/api/notificaciones", { page: pagina, limit: 10, leida: soloNoLeidas ? "false" : "" }), [pagina, soloNoLeidas]);

    async function leer(id) {
        try {
            await marcarLeida(id);
            lista.recargar();
        } catch (fallo) {
            setMensaje(fallo.message);
        }
    }

    async function leerTodas() {
        try {
            await marcarTodas();
            lista.recargar();
        } catch (fallo) {
            setMensaje(fallo.message);
        }
    }

    const filas = lista.datos?.datos ?? [];

    return (
        <>
            <CabeceraPagina titulo="Notificaciones" descripcion="Avisos sobre sus solicitudes.">
                <button type="button" className="boton boton-secundario" onClick={leerTodas} disabled={!lista.datos?.no_leidas}>
                    Marcar todas como leídas
                </button>
            </CabeceraPagina>
            <Aviso tipo="error">{mensaje}</Aviso>
            <section className="tarjeta">
                <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                    <input type="checkbox" checked={soloNoLeidas} onChange={(evento) => { setSoloNoLeidas(evento.target.checked); setPagina(1); }} />
                    Mostrar solo no leídas
                </label>
                <Estado cargando={lista.cargando && !lista.datos} error={lista.error && !lista.datos ? lista.error : null} alReintentar={lista.recargar} vacio={!lista.cargando && filas.length === 0} tituloVacio="No hay notificaciones" detalleVacio={soloNoLeidas ? "No tiene notificaciones pendientes de lectura." : "Cuando ocurra algo en sus solicitudes lo verá aquí."}>
                    <ul className="comentarios">
                        {filas.map((fila) => (
                            <li key={fila.id} style={{ borderLeft: fila.leida ? "4px solid transparent" : "4px solid var(--acento)" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                                    <span style={{ fontWeight: fila.leida ? 400 : 600 }}>{fila.mensaje}</span>
                                    <small>{fechaHora(fila.creada_en)}</small>
                                </div>
                                <div className="acciones-fila" style={{ marginTop: 6 }}>
                                    {fila.solicitud_id && (
                                        <Link className="boton boton-secundario boton-pequeno" to={`/solicitudes/${fila.solicitud_id}`}>
                                            Ver solicitud {fila.solicitud_codigo}
                                        </Link>
                                    )}
                                    {!fila.leida && (
                                        <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => leer(fila.id)}>
                                            Marcar como leída
                                        </button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                    <Paginacion paginacion={lista.datos?.paginacion} alCambiar={setPagina} />
                </Estado>
            </section>
        </>
    );
}

export function Perfil() {
    const { usuario, actualizarUsuario } = useSesion();
    const [datos, setDatos] = useState({ nombre: usuario.nombre, email: usuario.email });
    const [erroresDatos, setErroresDatos] = useState({});
    const [avisoDatos, setAvisoDatos] = useState({ tipo: "exito", texto: "" });
    const [clave, setClave] = useState({ password_actual: "", password_nueva: "", confirmacion: "" });
    const [erroresClave, setErroresClave] = useState({});
    const [avisoClave, setAvisoClave] = useState({ tipo: "exito", texto: "" });
    const [guardando, setGuardando] = useState(false);

    async function guardarDatos(evento) {
        evento.preventDefault();
        const nuevos = { nombre: validarTexto(datos.nombre, { etiqueta: "El nombre", minimo: 3, maximo: 100 }), email: validarEmail(datos.email) };
        setErroresDatos(nuevos);
        setAvisoDatos({ tipo: "exito", texto: "" });
        if (hayErrores(nuevos)) return;
        setGuardando(true);
        try {
            const actualizado = await api.patch("/api/auth/perfil", { nombre: datos.nombre.trim(), email: datos.email.trim() });
            actualizarUsuario({ nombre: actualizado.nombre ?? datos.nombre.trim(), email: actualizado.email ?? datos.email.trim() });
            setAvisoDatos({ tipo: "exito", texto: "Perfil actualizado" });
        } catch (fallo) {
            setAvisoDatos({ tipo: "error", texto: fallo.message });
            setErroresDatos(erroresDeApi(fallo));
        } finally {
            setGuardando(false);
        }
    }

    async function cambiarClave(evento) {
        evento.preventDefault();
        const nuevos = {
            password_actual: clave.password_actual ? "" : "Ingrese su contraseña actual",
            password_nueva: validarPassword(clave.password_nueva),
            confirmacion: clave.password_nueva === clave.confirmacion ? "" : "Las contraseñas no coinciden",
        };
        setErroresClave(nuevos);
        setAvisoClave({ tipo: "exito", texto: "" });
        if (hayErrores(nuevos)) return;
        setGuardando(true);
        try {
            await api.post("/api/auth/cambiar-password", { password_actual: clave.password_actual, password_nueva: clave.password_nueva });
            setClave({ password_actual: "", password_nueva: "", confirmacion: "" });
            setAvisoClave({ tipo: "exito", texto: "Contraseña actualizada" });
        } catch (fallo) {
            setAvisoClave({ tipo: "error", texto: fallo.message });
            setErroresClave(erroresDeApi(fallo));
        } finally {
            setGuardando(false);
        }
    }

    return (
        <>
            <CabeceraPagina titulo="Mi perfil" descripcion="Actualice sus datos de contacto y su contraseña." />
            <div className="rejilla rejilla-2" style={{ alignItems: "start" }}>
                <form className="tarjeta formulario" onSubmit={guardarDatos} noValidate>
                    <h2>Datos personales</h2>
                    <Aviso tipo={avisoDatos.tipo}>{avisoDatos.texto}</Aviso>
                    <Campo etiqueta="Nombre" error={erroresDatos.nombre} requerido>
                        {(props) => <input {...props} value={datos.nombre} onChange={(evento) => setDatos({ ...datos, nombre: evento.target.value })} />}
                    </Campo>
                    <Campo etiqueta="Correo electrónico" error={erroresDatos.email} requerido>
                        {(props) => <input {...props} type="email" value={datos.email} onChange={(evento) => setDatos({ ...datos, email: evento.target.value })} />}
                    </Campo>
                    <div className="acciones-formulario">
                        <button type="submit" className="boton boton-primario" disabled={guardando}>
                            Guardar cambios
                        </button>
                    </div>
                </form>
                <form className="tarjeta formulario" onSubmit={cambiarClave} noValidate>
                    <h2>Cambiar contraseña</h2>
                    <Aviso tipo={avisoClave.tipo}>{avisoClave.texto}</Aviso>
                    <Campo etiqueta="Contraseña actual" error={erroresClave.password_actual} requerido>
                        {(props) => <input {...props} type="password" autoComplete="current-password" value={clave.password_actual} onChange={(evento) => setClave({ ...clave, password_actual: evento.target.value })} />}
                    </Campo>
                    <Campo etiqueta="Nueva contraseña" error={erroresClave.password_nueva} requerido>
                        {(props) => <input {...props} type="password" autoComplete="new-password" value={clave.password_nueva} onChange={(evento) => setClave({ ...clave, password_nueva: evento.target.value })} />}
                    </Campo>
                    <Campo etiqueta="Confirmar contraseña" error={erroresClave.confirmacion} requerido>
                        {(props) => <input {...props} type="password" autoComplete="new-password" value={clave.confirmacion} onChange={(evento) => setClave({ ...clave, confirmacion: evento.target.value })} />}
                    </Campo>
                    <div className="acciones-formulario">
                        <button type="submit" className="boton boton-primario" disabled={guardando}>
                            Actualizar contraseña
                        </button>
                    </div>
                </form>
            </div>
        </>
    );
}

export function SinPermiso() {
    return (
        <div className="estado estado-vacio">
            <h1>Acceso denegado</h1>
            <p>Su rol no tiene permiso para ver esta sección.</p>
            <Link className="boton boton-primario" to="/">
                Ir al panel
            </Link>
        </div>
    );
}

export function NoEncontrada() {
    return (
        <div className="estado estado-vacio">
            <h1>Página no encontrada</h1>
            <p>La dirección que intenta abrir no existe.</p>
            <Link className="boton boton-primario" to="/">
                Ir al panel
            </Link>
        </div>
    );
}
