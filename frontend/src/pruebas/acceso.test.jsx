import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ProveedorSesion } from "../contexto/ContextoSesion.jsx";
import { Login, Restablecer } from "../paginas/Acceso.jsx";
import { NuevaSolicitud } from "../paginas/Solicitudes.jsx";
import { guardarSesion } from "../servicios/api.js";

function json(estado, cuerpo) {
    return { ok: estado < 400, status: estado, headers: { get: () => "application/json" }, json: async () => cuerpo };
}

function montarLogin() {
    return render(
        <MemoryRouter initialEntries={["/login"]}>
            <ProveedorSesion>
                <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/" element={<p>panel</p>} />
                </Routes>
            </ProveedorSesion>
        </MemoryRouter>
    );
}

describe("pantalla de login", () => {
    beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
    afterEach(() => vi.unstubAllGlobals());

    it("muestra errores de validación sin llamar a la API", async () => {
        montarLogin();
        await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
        expect(await screen.findByText("El correo es obligatorio")).toBeInTheDocument();
        expect(screen.getByText("La contraseña es obligatoria")).toBeInTheDocument();
        expect(fetch).not.toHaveBeenCalled();
    });

    it("rechaza un correo con formato inválido", async () => {
        montarLogin();
        await userEvent.type(screen.getByLabelText(/Correo/), "no-es-correo");
        await userEvent.type(screen.getByLabelText(/Contraseña/), "algo");
        await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
        expect(await screen.findByText("Ingrese un correo válido")).toBeInTheDocument();
        expect(fetch).not.toHaveBeenCalled();
    });

    it("muestra el mensaje del servidor cuando las credenciales son incorrectas", async () => {
        fetch.mockResolvedValue(json(401, { error: { codigo: "CREDENCIALES_INVALIDAS", mensaje: "Correo o contraseña incorrectos" } }));
        montarLogin();
        await userEvent.type(screen.getByLabelText(/Correo/), "ana@servigest.ec");
        await userEvent.type(screen.getByLabelText(/Contraseña/), "incorrecta");
        await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
        expect(await screen.findByText("Correo o contraseña incorrectos")).toBeInTheDocument();
    });

    it("inicia sesión, guarda el token y navega al panel", async () => {
        fetch.mockResolvedValue(json(200, { token: "jwt", expira_en: "2026-12-06T00:00:00Z", usuario: { id: 1, nombre: "Ana", rol: "tecnico" } }));
        montarLogin();
        await userEvent.type(screen.getByLabelText(/Correo/), "ana@servigest.ec");
        await userEvent.type(screen.getByLabelText(/Contraseña/), "Servigest2026*");
        await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
        expect(await screen.findByText("panel")).toBeInTheDocument();
        expect(JSON.parse(sessionStorage.getItem("servigest_sesion")).token).toBe("jwt");
        const [url, opciones] = fetch.mock.calls[0];
        expect(url).toBe("/api/auth/login");
        expect(opciones.headers.Authorization).toBeUndefined();
    });
});

describe("restablecer contraseña", () => {
    it("valida que las contraseñas coincidan y cumplan la política", async () => {
        render(
            <MemoryRouter initialEntries={["/restablecer?token=abc"]}>
                <ProveedorSesion>
                    <Routes>
                        <Route path="/restablecer" element={<Restablecer />} />
                    </Routes>
                </ProveedorSesion>
            </MemoryRouter>
        );
        expect(screen.getByLabelText(/Código/)).toHaveValue("abc");
        await userEvent.type(screen.getByLabelText("Nueva contraseña *"), "corta");
        await userEvent.type(screen.getByLabelText(/Confirmar/), "distinta1");
        await userEvent.click(screen.getByRole("button", { name: "Guardar contraseña" }));
        expect(await screen.findByText("Debe tener al menos 8 caracteres")).toBeInTheDocument();
        expect(screen.getByText("Las contraseñas no coinciden")).toBeInTheDocument();
    });
});

describe("formulario de nueva solicitud", () => {
    beforeEach(() => {
        guardarSesion({ token: "t", usuario: { id: 8, rol: "cliente", cliente_id: 1, nombre: "Clínica" } });
        vi.stubGlobal(
            "fetch",
            vi.fn(async (url) => {
                if (url.startsWith("/api/categorias")) return json(200, [{ id: 1, nombre: "Eléctrico", activa: true }]);
                if (url.startsWith("/api/prioridades")) return json(200, [{ id: 3, nombre: "alta", plazo_horas: 24, activa: true }]);
                if (url.includes("/sedes")) return json(200, [{ id: 1, nombre: "Matriz", activa: true }]);
                return json(404, { error: { mensaje: "no" } });
            })
        );
    });
    afterEach(() => vi.unstubAllGlobals());

    it("exige los campos obligatorios y una descripción de al menos 10 caracteres", async () => {
        render(
            <MemoryRouter>
                <ProveedorSesion>
                    <NuevaSolicitud />
                </ProveedorSesion>
            </MemoryRouter>
        );
        await screen.findByRole("button", { name: "Registrar solicitud" });
        await userEvent.type(screen.getByLabelText(/Descripción/), "corta");
        await userEvent.click(screen.getByRole("button", { name: "Registrar solicitud" }));
        expect(await screen.findByText("Seleccione la sede")).toBeInTheDocument();
        expect(screen.getByText("Seleccione la categoría")).toBeInTheDocument();
        expect(screen.getByText("Seleccione la prioridad")).toBeInTheDocument();
        expect(screen.getByText(/al menos 10 caracteres/)).toBeInTheDocument();
        const llamadasPost = fetch.mock.calls.filter(([, opciones]) => opciones?.method === "POST");
        expect(llamadasPost).toHaveLength(0);
    });

    it("muestra el plazo de atención al elegir la prioridad", async () => {
        render(
            <MemoryRouter>
                <ProveedorSesion>
                    <NuevaSolicitud />
                </ProveedorSesion>
            </MemoryRouter>
        );
        await screen.findByRole("option", { name: "alta" });
        await userEvent.selectOptions(screen.getByLabelText(/Prioridad/), "3");
        await waitFor(() => expect(screen.getByText("Plazo de atención: 24 horas")).toBeInTheDocument());
    });
});
