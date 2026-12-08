import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ErrorApi, guardarSesion, leerSesion, registrarAlExpirar } from "../servicios/api.js";

function respuesta(estado, cuerpo) {
    return {
        ok: estado >= 200 && estado < 300,
        status: estado,
        headers: { get: () => "application/json" },
        json: async () => cuerpo,
    };
}

describe("cliente HTTP", () => {
    beforeEach(() => {
        vi.stubGlobal("fetch", vi.fn());
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        registrarAlExpirar(null);
    });

    it("envía el token y arma la consulta ignorando valores vacíos", async () => {
        guardarSesion({ token: "abc" });
        fetch.mockResolvedValue(respuesta(200, { datos: [] }));
        await api.get("/api/solicitudes", { estado: "cerrada", q: "", page: 2 });
        const [url, opciones] = fetch.mock.calls[0];
        expect(url).toBe("/api/solicitudes?estado=cerrada&page=2");
        expect(opciones.headers.Authorization).toBe("Bearer abc");
    });

    it("serializa el cuerpo JSON en POST", async () => {
        fetch.mockResolvedValue(respuesta(201, { id: 1 }));
        await api.post("/api/solicitudes", { descripcion: "x" });
        const [, opciones] = fetch.mock.calls[0];
        expect(opciones.method).toBe("POST");
        expect(opciones.headers["Content-Type"]).toBe("application/json");
        expect(opciones.body).toBe('{"descripcion":"x"}');
    });

    it("convierte los errores de la API en ErrorApi con detalles", async () => {
        fetch.mockResolvedValue(respuesta(400, { error: { codigo: "VALIDACION", mensaje: "Datos inválidos", detalles: [{ campo: "email", mensaje: "Mal" }] } }));
        const fallo = await api.post("/api/x", {}).catch((error) => error);
        expect(fallo).toBeInstanceOf(ErrorApi);
        expect(fallo.estado).toBe(400);
        expect(fallo.codigo).toBe("VALIDACION");
        expect(fallo.detalles[0].campo).toBe("email");
    });

    it("avisa cuando la sesión expira (401 con sesión)", async () => {
        guardarSesion({ token: "vencido" });
        const alExpirar = vi.fn();
        registrarAlExpirar(alExpirar);
        fetch.mockResolvedValue(respuesta(401, { error: { codigo: "TOKEN_INVALIDO", mensaje: "Sesión inválida" } }));
        await expect(api.get("/api/solicitudes")).rejects.toBeInstanceOf(ErrorApi);
        expect(alExpirar).toHaveBeenCalledOnce();
    });

    it("no dispara la expiración en el login público", async () => {
        const alExpirar = vi.fn();
        registrarAlExpirar(alExpirar);
        fetch.mockResolvedValue(respuesta(401, { error: { codigo: "CREDENCIALES", mensaje: "Credenciales inválidas" } }));
        await expect(api.post("/api/auth/login", {}, { publico: true })).rejects.toThrow("Credenciales inválidas");
        expect(alExpirar).not.toHaveBeenCalled();
    });

    it("informa un error claro cuando no hay conexión", async () => {
        fetch.mockRejectedValue(new TypeError("fallo de red"));
        const fallo = await api.get("/api/solicitudes").catch((error) => error);
        expect(fallo.codigo).toBe("SIN_CONEXION");
        expect(fallo.message).toMatch(/conectar/);
    });

    it("devuelve null en respuestas 204 y lee la sesión guardada", async () => {
        fetch.mockResolvedValue({ ok: true, status: 204, headers: { get: () => null } });
        expect(await api.delete("/api/x/1")).toBeNull();
        guardarSesion({ token: "t", usuario: { id: 1 } });
        expect(leerSesion().usuario.id).toBe(1);
    });
});
