import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../servicios/api.js";
import { abrirCanalNotificaciones } from "../servicios/tiempo_real.js";
import { useSesion } from "./ContextoSesion.jsx";

const Contexto = createContext(null);

export function ProveedorNotificaciones({ children }) {
    const { autenticado } = useSesion();
    const [recientes, setRecientes] = useState([]);
    const [noLeidas, setNoLeidas] = useState(0);
    const [conectado, setConectado] = useState(false);
    const [toast, setToast] = useState(null);
    const suscriptores = useRef(new Set());

    const cargar = useCallback(async () => {
        try {
            const respuesta = await api.get("/api/notificaciones", { limit: 8 });
            setRecientes(respuesta.datos);
            setNoLeidas(respuesta.no_leidas);
        } catch {
            return;
        }
    }, []);

    useEffect(() => {
        if (!autenticado) return undefined;
        cargar();
        let cerrar = () => {};
        let activo = true;
        abrirCanalNotificaciones({
            alEstado: setConectado,
            alNotificar: (notificacion) => {
                setRecientes((previas) => [notificacion, ...previas.filter((n) => n.id !== notificacion.id)].slice(0, 8));
                setNoLeidas((cantidad) => cantidad + 1);
                setToast(notificacion);
                suscriptores.current.forEach((funcion) => funcion(notificacion));
            },
        }).then((cierre) => {
            if (activo) cerrar = cierre;
            else cierre();
        });
        return () => {
            activo = false;
            cerrar();
            setConectado(false);
        };
    }, [autenticado, cargar]);

    useEffect(() => {
        if (!toast) return undefined;
        const temporizador = setTimeout(() => setToast(null), 6000);
        return () => clearTimeout(temporizador);
    }, [toast]);

    const marcarLeida = useCallback(async (id) => {
        await api.patch(`/api/notificaciones/${id}/leida`);
        setRecientes((previas) => previas.map((n) => (n.id === id ? { ...n, leida: true } : n)));
        setNoLeidas((cantidad) => Math.max(0, cantidad - 1));
    }, []);

    const marcarTodas = useCallback(async () => {
        await api.post("/api/notificaciones/leer-todas");
        setRecientes((previas) => previas.map((n) => ({ ...n, leida: true })));
        setNoLeidas(0);
    }, []);

    const suscribir = useCallback((funcion) => {
        suscriptores.current.add(funcion);
        return () => suscriptores.current.delete(funcion);
    }, []);

    const valor = useMemo(
        () => ({ recientes, noLeidas, conectado, toast, cerrarToast: () => setToast(null), marcarLeida, marcarTodas, recargar: cargar, suscribir }),
        [recientes, noLeidas, conectado, toast, marcarLeida, marcarTodas, cargar, suscribir]
    );

    return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useNotificaciones() {
    const valor = useContext(Contexto);
    if (!valor) throw new Error("useNotificaciones requiere ProveedorNotificaciones");
    return valor;
}
