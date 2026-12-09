import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Campo, Estado, Insignia, Paginacion } from "../componentes/ui.jsx";
import { RutaProtegida } from "../componentes/RutaProtegida.jsx";
import { ProveedorSesion } from "../contexto/ContextoSesion.jsx";
import { guardarSesion } from "../servicios/api.js";
import { useConsulta } from "../hooks/useConsulta.js";

describe("componentes de estado", () => {
    it("muestra cargando, error con reintento y vacío", async () => {
        const reintentar = vi.fn();
        const { rerender } = render(<Estado cargando />);
        expect(screen.getByRole("status")).toHaveTextContent("Cargando");
        rerender(<Estado error={new Error("Falló el servidor")} alReintentar={reintentar} />);
        expect(screen.getByRole("alert")).toHaveTextContent("Falló el servidor");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        expect(reintentar).toHaveBeenCalled();
        rerender(<Estado vacio tituloVacio="Sin datos" detalleVacio="Nada por mostrar" />);
        expect(screen.getByText("Sin datos")).toBeInTheDocument();
        rerender(<Estado>contenido</Estado>);
        expect(screen.getByText("contenido")).toBeInTheDocument();
    });

    it("renderiza insignias capitalizadas", () => {
        render(<Insignia valor="pendiente de información" />);
        expect(screen.getByText("Pendiente de información")).toHaveClass("insignia-pendiente-de-informacion");
    });

    it("el campo asocia etiqueta y mensaje de error accesible", () => {
        render(<Campo etiqueta="Correo" error="Obligatorio" requerido>{(props) => <input {...props} />}</Campo>);
        const entrada = screen.getByLabelText(/Correo/);
        expect(entrada).toHaveAttribute("aria-invalid", "true");
        expect(screen.getByRole("alert")).toHaveTextContent("Obligatorio");
    });

    it("la paginación deshabilita los extremos y emite la página", async () => {
        const cambiar = vi.fn();
        render(<Paginacion paginacion={{ page: 1, paginas: 3, total: 25 }} alCambiar={cambiar} />);
        expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
        await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
        expect(cambiar).toHaveBeenCalledWith(2);
    });

    it("no muestra paginación con una sola página", () => {
        const { container } = render(<Paginacion paginacion={{ page: 1, paginas: 1, total: 3 }} alCambiar={() => {}} />);
        expect(container).toBeEmptyDOMElement();
    });
});

function Prueba({ funcion }) {
    const { datos, error, cargando } = useConsulta(funcion, []);
    if (cargando) return <p>cargando</p>;
    if (error) return <p>error: {error.message}</p>;
    return <p>datos: {datos.valor}</p>;
}

describe("hook useConsulta", () => {
    it("pasa de cargando a datos", async () => {
        render(<Prueba funcion={async () => ({ valor: 42 })} />);
        expect(screen.getByText("cargando")).toBeInTheDocument();
        expect(await screen.findByText("datos: 42")).toBeInTheDocument();
    });

    it("expone el error cuando la consulta falla", async () => {
        render(<Prueba funcion={async () => { throw new Error("sin servicio"); }} />);
        expect(await screen.findByText("error: sin servicio")).toBeInTheDocument();
    });
});

function montar(ruta, roles) {
    return render(
        <MemoryRouter initialEntries={[ruta]}>
            <ProveedorSesion>
                <Routes>
                    <Route path="/login" element={<p>pantalla login</p>} />
                    <Route path="/sin-permiso" element={<p>sin permiso</p>} />
                    <Route element={<RutaProtegida roles={roles} />}>
                        <Route path="/usuarios" element={<p>zona privada</p>} />
                    </Route>
                </Routes>
            </ProveedorSesion>
        </MemoryRouter>
    );
}

describe("rutas protegidas", () => {
    it("redirige al login sin sesión", async () => {
        montar("/usuarios", ["administrador"]);
        expect(await screen.findByText("pantalla login")).toBeInTheDocument();
    });

    it("bloquea a un rol sin permiso", async () => {
        guardarSesion({ token: "t", usuario: { id: 1, rol: "cliente" } });
        montar("/usuarios", ["administrador"]);
        expect(await screen.findByText("sin permiso")).toBeInTheDocument();
    });

    it("permite el acceso al rol autorizado", async () => {
        guardarSesion({ token: "t", usuario: { id: 1, rol: "administrador" } });
        montar("/usuarios", ["administrador"]);
        await waitFor(() => expect(screen.getByText("zona privada")).toBeInTheDocument());
    });
});
