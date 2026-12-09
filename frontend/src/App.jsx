import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RutaProtegida, RutaPublica } from "./componentes/RutaProtegida.jsx";
import { Disposicion } from "./componentes/Disposicion.jsx";
import { Cargando } from "./componentes/ui.jsx";
import { ProveedorNotificaciones } from "./contexto/ContextoNotificaciones.jsx";
import { Login, Recuperar, Restablecer } from "./paginas/Acceso.jsx";
import { ListaSolicitudes, NuevaSolicitud } from "./paginas/Solicitudes.jsx";
import DetalleSolicitud from "./paginas/DetalleSolicitud.jsx";
import { Clientes, Tecnicos, Usuarios } from "./paginas/Administracion.jsx";
import Catalogos from "./paginas/Catalogos.jsx";
import { NoEncontrada, Notificaciones, Perfil, SinPermiso } from "./paginas/Cuenta.jsx";

const Dashboard = lazy(() => import("./paginas/Dashboard.jsx"));

const INTERNOS = ["administrador", "coordinador"];

export default function App() {
    return (
        <Routes>
            <Route element={<RutaPublica />}>
                <Route path="/login" element={<Login />} />
                <Route path="/recuperar" element={<Recuperar />} />
                <Route path="/restablecer" element={<Restablecer />} />
            </Route>
            <Route element={<RutaProtegida />}>
                <Route
                    element={
                        <ProveedorNotificaciones>
                            <Disposicion />
                        </ProveedorNotificaciones>
                    }
                >
                    <Route
                        index
                        element={
                            <Suspense fallback={<Cargando />}>
                                <Dashboard />
                            </Suspense>
                        }
                    />
                    <Route path="solicitudes" element={<ListaSolicitudes />} />
                    <Route element={<RutaProtegida roles={["cliente", "administrador"]} />}>
                        <Route path="solicitudes/nueva" element={<NuevaSolicitud />} />
                    </Route>
                    <Route path="solicitudes/:id" element={<DetalleSolicitud />} />
                    <Route path="notificaciones" element={<Notificaciones />} />
                    <Route path="perfil" element={<Perfil />} />
                    <Route element={<RutaProtegida roles={INTERNOS} />}>
                        <Route path="clientes" element={<Clientes />} />
                        <Route path="tecnicos" element={<Tecnicos />} />
                        <Route path="catalogos" element={<Catalogos />} />
                    </Route>
                    <Route element={<RutaProtegida roles={["administrador"]} />}>
                        <Route path="usuarios" element={<Usuarios />} />
                    </Route>
                    <Route path="sin-permiso" element={<SinPermiso />} />
                    <Route path="*" element={<NoEncontrada />} />
                </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
