import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSesion } from "../contexto/ContextoSesion.jsx";

export function RutaProtegida({ roles }) {
    const { autenticado, usuario } = useSesion();
    const ubicacion = useLocation();
    if (!autenticado) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />;
    if (roles && !roles.includes(usuario.rol)) return <Navigate to="/sin-permiso" replace />;
    return <Outlet />;
}

export function RutaPublica() {
    const { autenticado } = useSesion();
    if (autenticado) return <Navigate to="/" replace />;
    return <Outlet />;
}
