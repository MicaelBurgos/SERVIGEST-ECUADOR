import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { useNotificaciones } from "../contexto/ContextoNotificaciones.jsx";
import { fechaHora } from "../utils/formato.js";

const ETIQUETA_ROL = { administrador: "Administrador", coordinador: "Coordinador", tecnico: "Técnico", cliente: "Cliente" };

function opcionesMenu(rol) {
    const comunes = [
        { a: "/", texto: "Panel", fin: true },
        { a: "/solicitudes", texto: rol === "tecnico" ? "Mis asignaciones" : "Solicitudes" },
    ];
    if (rol === "cliente") comunes.push({ a: "/solicitudes/nueva", texto: "Nueva solicitud" });
    if (rol === "administrador" || rol === "coordinador") {
        comunes.push({ a: "/clientes", texto: "Clientes" }, { a: "/tecnicos", texto: "Técnicos" });
    }
    if (rol === "administrador") {
        comunes.push({ a: "/usuarios", texto: "Usuarios" }, { a: "/catalogos", texto: "Catálogos" });
    }
    if (rol === "coordinador") comunes.push({ a: "/catalogos", texto: "Catálogos" });
    comunes.push({ a: "/notificaciones", texto: "Notificaciones" }, { a: "/perfil", texto: "Mi perfil" });
    return comunes;
}

function Campana() {
    const { recientes, noLeidas, conectado, marcarLeida, marcarTodas } = useNotificaciones();
    const [abierta, setAbierta] = useState(false);
    const contenedor = useRef(null);
    const navegar = useNavigate();

    useEffect(() => {
        if (!abierta) return undefined;
        const fuera = (evento) => {
            if (contenedor.current && !contenedor.current.contains(evento.target)) setAbierta(false);
        };
        document.addEventListener("mousedown", fuera);
        return () => document.removeEventListener("mousedown", fuera);
    }, [abierta]);

    async function abrir(notificacion) {
        setAbierta(false);
        if (!notificacion.leida) {
            try {
                await marcarLeida(notificacion.id);
            } catch {
                navegar(`/solicitudes/${notificacion.solicitud_id}`);
                return;
            }
        }
        if (notificacion.solicitud_id) navegar(`/solicitudes/${notificacion.solicitud_id}`);
    }

    return (
        <div className="campana" ref={contenedor}>
            <button type="button" className="boton-campana" onClick={() => setAbierta(!abierta)} aria-label={`Notificaciones, ${noLeidas} sin leer`} aria-expanded={abierta}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z" />
                </svg>
                {noLeidas > 0 && <span className="contador">{noLeidas > 99 ? "99+" : noLeidas}</span>}
                <span className={`punto-conexion ${conectado ? "en-linea" : ""}`} title={conectado ? "Tiempo real activo" : "Reconectando…"} />
            </button>
            {abierta && (
                <div className="panel-campana">
                    <div className="panel-campana-cabecera">
                        <strong>Notificaciones</strong>
                        <button type="button" className="enlace" onClick={() => marcarTodas().catch(() => {})} disabled={noLeidas === 0}>
                            Marcar todas
                        </button>
                    </div>
                    {recientes.length === 0 ? (
                        <p className="vacio-campana">No tiene notificaciones</p>
                    ) : (
                        <ul>
                            {recientes.map((notificacion) => (
                                <li key={notificacion.id}>
                                    <button type="button" className={`item-notificacion ${notificacion.leida ? "" : "no-leida"}`} onClick={() => abrir(notificacion)}>
                                        <span>{notificacion.mensaje}</span>
                                        <small>{fechaHora(notificacion.creada_en)}</small>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <Link to="/notificaciones" className="ver-todas" onClick={() => setAbierta(false)}>
                        Ver todas
                    </Link>
                </div>
            )}
        </div>
    );
}

export function Disposicion() {
    const { usuario, salir } = useSesion();
    const { toast, cerrarToast } = useNotificaciones();
    const [menuAbierto, setMenuAbierto] = useState(false);
    const ubicacion = useLocation();
    const navegar = useNavigate();

    useEffect(() => {
        setMenuAbierto(false);
    }, [ubicacion.pathname]);

    return (
        <div className="aplicacion">
            <a className="saltar" href="#contenido">
                Saltar al contenido
            </a>
            <header className="barra-superior">
                <button type="button" className="boton-menu" onClick={() => setMenuAbierto(!menuAbierto)} aria-label="Abrir menú" aria-expanded={menuAbierto}>
                    <span />
                    <span />
                    <span />
                </button>
                <Link to="/" className="marca">
                    ServiGest <small>Ecuador</small>
                </Link>
                <div className="barra-derecha">
                    <Campana />
                    <div className="usuario-barra">
                        <strong>{usuario.nombre}</strong>
                        <small>{ETIQUETA_ROL[usuario.rol]}</small>
                    </div>
                    <button type="button" className="boton boton-secundario" onClick={() => salir().then(() => navegar("/login"))}>
                        Salir
                    </button>
                </div>
            </header>
            <div className="cuerpo-aplicacion">
                <nav className={`menu-lateral ${menuAbierto ? "abierto" : ""}`} aria-label="Principal">
                    {opcionesMenu(usuario.rol).map((opcion) => (
                        <NavLink key={opcion.a} to={opcion.a} end={opcion.fin ?? opcion.a === "/solicitudes"} className={({ isActive }) => (isActive ? "activo" : "")}>
                            {opcion.texto}
                        </NavLink>
                    ))}
                </nav>
                {menuAbierto && <div className="menu-fondo" onClick={() => setMenuAbierto(false)} />}
                <main id="contenido" className="contenido" tabIndex={-1}>
                    <Outlet />
                </main>
            </div>
            {toast && (
                <div className="toast" role="status">
                    <div>
                        <strong>Nueva notificación</strong>
                        <p>{toast.mensaje}</p>
                    </div>
                    <button type="button" className="boton-icono" onClick={cerrarToast} aria-label="Cerrar aviso">
                        ×
                    </button>
                </div>
            )}
        </div>
    );
}
