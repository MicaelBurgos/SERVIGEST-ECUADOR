import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useSesion } from "../contexto/ContextoSesion.jsx";
import { api } from "../servicios/api.js";
import { Aviso, Campo } from "../componentes/ui.jsx";
import { erroresDeApi, hayErrores, validarEmail, validarPassword } from "../utils/validaciones.js";

function Marco({ titulo, descripcion, children }) {
    return (
        <div className="pantalla-acceso">
            <div className="tarjeta-acceso">
                <h1>{titulo}</h1>
                <p className="descripcion">{descripcion}</p>
                {children}
            </div>
        </div>
    );
}

export function Login() {
    const { iniciar, aviso } = useSesion();
    const navegar = useNavigate();
    const ubicacion = useLocation();
    const [valores, setValores] = useState({ email: "", password: "" });
    const [errores, setErrores] = useState({});
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);

    function cambiar(evento) {
        setValores({ ...valores, [evento.target.name]: evento.target.value });
    }

    async function enviar(evento) {
        evento.preventDefault();
        const nuevos = {
            email: validarEmail(valores.email),
            password: valores.password ? "" : "La contraseña es obligatoria",
        };
        setErrores(nuevos);
        setMensaje("");
        if (hayErrores(nuevos)) return;
        setEnviando(true);
        try {
            await iniciar(valores.email.trim(), valores.password);
            navegar(ubicacion.state?.desde ?? "/", { replace: true });
        } catch (error) {
            setMensaje(error.message);
            setErrores(erroresDeApi(error));
        } finally {
            setEnviando(false);
        }
    }

    return (
        <Marco titulo="ServiGest Ecuador" descripcion="Inicie sesión para gestionar sus solicitudes de servicio técnico.">
            <Aviso tipo="info">{aviso}</Aviso>
            <Aviso tipo="error">{mensaje}</Aviso>
            <form className="formulario" onSubmit={enviar} noValidate>
                <Campo etiqueta="Correo electrónico" error={errores.email} requerido>
                    {(props) => <input {...props} name="email" type="email" autoComplete="username" value={valores.email} onChange={cambiar} />}
                </Campo>
                <Campo etiqueta="Contraseña" error={errores.password} requerido>
                    {(props) => <input {...props} name="password" type="password" autoComplete="current-password" value={valores.password} onChange={cambiar} />}
                </Campo>
                <button type="submit" className="boton boton-primario" disabled={enviando}>
                    {enviando ? "Ingresando…" : "Ingresar"}
                </button>
            </form>
            <p className="enlaces-acceso">
                <Link to="/recuperar">¿Olvidó su contraseña?</Link>
            </p>
        </Marco>
    );
}

export function Recuperar() {
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [token, setToken] = useState("");
    const [enviando, setEnviando] = useState(false);

    async function enviar(evento) {
        evento.preventDefault();
        const problema = validarEmail(email);
        setError(problema);
        setMensaje("");
        if (problema) return;
        setEnviando(true);
        try {
            const respuesta = await api.post("/api/auth/recuperar", { email: email.trim() }, { publico: true });
            setMensaje(respuesta.mensaje);
            setToken(respuesta.token_recuperacion ?? "");
        } catch (fallo) {
            setError(fallo.message);
        } finally {
            setEnviando(false);
        }
    }

    return (
        <Marco titulo="Recuperar contraseña" descripcion="Ingrese su correo y le enviaremos las instrucciones para restablecerla.">
            <Aviso tipo="exito">{mensaje}</Aviso>
            {token && (
                <Aviso tipo="info">
                    Entorno de desarrollo: <Link to={`/restablecer?token=${token}`}>abrir enlace de restablecimiento</Link>
                </Aviso>
            )}
            <form className="formulario" onSubmit={enviar} noValidate>
                <Campo etiqueta="Correo electrónico" error={error} requerido>
                    {(props) => <input {...props} type="email" value={email} onChange={(evento) => setEmail(evento.target.value)} />}
                </Campo>
                <button type="submit" className="boton boton-primario" disabled={enviando}>
                    {enviando ? "Enviando…" : "Enviar instrucciones"}
                </button>
            </form>
            <p className="enlaces-acceso">
                <Link to="/login">Volver a iniciar sesión</Link>
            </p>
        </Marco>
    );
}

export function Restablecer() {
    const [parametros] = useSearchParams();
    const navegar = useNavigate();
    const [valores, setValores] = useState({ token: parametros.get("token") ?? "", password: "", confirmacion: "" });
    const [errores, setErrores] = useState({});
    const [mensaje, setMensaje] = useState("");
    const [exito, setExito] = useState("");
    const [enviando, setEnviando] = useState(false);

    function cambiar(evento) {
        setValores({ ...valores, [evento.target.name]: evento.target.value });
    }

    async function enviar(evento) {
        evento.preventDefault();
        const nuevos = {
            token: valores.token.trim() ? "" : "El código es obligatorio",
            password: validarPassword(valores.password),
            confirmacion: valores.password === valores.confirmacion ? "" : "Las contraseñas no coinciden",
        };
        setErrores(nuevos);
        setMensaje("");
        if (hayErrores(nuevos)) return;
        setEnviando(true);
        try {
            await api.post("/api/auth/restablecer", { token: valores.token.trim(), password_nueva: valores.password }, { publico: true });
            setExito("Contraseña actualizada. Redirigiendo al inicio de sesión…");
            setTimeout(() => navegar("/login"), 1800);
        } catch (fallo) {
            setMensaje(fallo.message);
        } finally {
            setEnviando(false);
        }
    }

    return (
        <Marco titulo="Nueva contraseña" descripcion="Defina una contraseña de al menos 8 caracteres que combine letras y números.">
            <Aviso tipo="error">{mensaje}</Aviso>
            <Aviso tipo="exito">{exito}</Aviso>
            <form className="formulario" onSubmit={enviar} noValidate>
                <Campo etiqueta="Código de recuperación" error={errores.token} requerido>
                    {(props) => <input {...props} name="token" value={valores.token} onChange={cambiar} />}
                </Campo>
                <Campo etiqueta="Nueva contraseña" error={errores.password} requerido>
                    {(props) => <input {...props} name="password" type="password" autoComplete="new-password" value={valores.password} onChange={cambiar} />}
                </Campo>
                <Campo etiqueta="Confirmar contraseña" error={errores.confirmacion} requerido>
                    {(props) => <input {...props} name="confirmacion" type="password" autoComplete="new-password" value={valores.confirmacion} onChange={cambiar} />}
                </Campo>
                <button type="submit" className="boton boton-primario" disabled={enviando || Boolean(exito)}>
                    {enviando ? "Guardando…" : "Guardar contraseña"}
                </button>
            </form>
            <p className="enlaces-acceso">
                <Link to="/login">Volver a iniciar sesión</Link>
            </p>
        </Marco>
    );
}
