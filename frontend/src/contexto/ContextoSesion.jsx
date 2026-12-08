import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, borrarSesion, guardarSesion, leerSesion, registrarAlExpirar } from "../servicios/api.js";

const Contexto = createContext(null);

export function ProveedorSesion({ children }) {
    const [sesion, setSesion] = useState(() => leerSesion());
    const [aviso, setAviso] = useState("");

    const cerrarLocal = useCallback((mensaje = "") => {
        borrarSesion();
        setSesion(null);
        setAviso(mensaje);
    }, []);

    useEffect(() => {
        registrarAlExpirar(() => {
            if (leerSesion()) cerrarLocal("Su sesión expiró. Inicie sesión nuevamente.");
        });
    }, [cerrarLocal]);

    const iniciar = useCallback(async (email, password) => {
        const respuesta = await api.post("/api/auth/login", { email, password }, { publico: true });
        const nueva = { token: respuesta.token, expira_en: respuesta.expira_en, usuario: respuesta.usuario };
        guardarSesion(nueva);
        setAviso("");
        setSesion(nueva);
        return nueva.usuario;
    }, []);

    const salir = useCallback(async () => {
        try {
            await api.post("/api/auth/logout");
        } catch {
            cerrarLocal();
            return;
        }
        cerrarLocal();
    }, [cerrarLocal]);

    const actualizarUsuario = useCallback((usuario) => {
        setSesion((previa) => {
            const nueva = { ...previa, usuario: { ...previa.usuario, ...usuario } };
            guardarSesion(nueva);
            return nueva;
        });
    }, []);

    const valor = useMemo(
        () => ({ usuario: sesion?.usuario ?? null, autenticado: Boolean(sesion?.token), aviso, iniciar, salir, actualizarUsuario }),
        [sesion, aviso, iniciar, salir, actualizarUsuario]
    );

    return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion() {
    const valor = useContext(Contexto);
    if (!valor) throw new Error("useSesion requiere ProveedorSesion");
    return valor;
}
