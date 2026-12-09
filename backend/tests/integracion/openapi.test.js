import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import SwaggerParser from "@apidevtools/swagger-parser";
import app from "../../src/app.js";
import { especificacion } from "../../src/docs/openapi.js";
import { prepararBase, cerrarConexiones, como } from "../ayudas.js";

before(prepararBase);
after(cerrarConexiones);

test("la especificación OpenAPI es válida y cubre los contratos mínimos del enunciado", async () => {
    const api = await SwaggerParser.validate(structuredClone(especificacion));
    assert.equal(api.openapi, "3.0.3");
    const minimos = [
        ["post", "/api/auth/login"],
        ["get", "/api/solicitudes"],
        ["post", "/api/solicitudes"],
        ["get", "/api/solicitudes/{id}"],
        ["patch", "/api/solicitudes/{id}/estado"],
        ["post", "/api/solicitudes/{id}/asignaciones"],
        ["get", "/api/solicitudes/{id}/historial"],
        ["get", "/api/dashboard/indicadores"],
    ];
    for (const [metodo, ruta] of minimos) {
        assert.ok(api.paths[ruta]?.[metodo], `${metodo.toUpperCase()} ${ruta}`);
    }
});

test("cada operación protegida documenta seguridad, respuestas de error y al menos una respuesta exitosa", () => {
    for (const [ruta, operaciones] of Object.entries(especificacion.paths)) {
        for (const [metodo, operacion] of Object.entries(operaciones)) {
            const etiqueta = `${metodo.toUpperCase()} ${ruta}`;
            const codigos = Object.keys(operacion.responses);
            assert.ok(codigos.some((codigo) => codigo.startsWith("2")), `${etiqueta} sin respuesta exitosa`);
            assert.ok(codigos.includes("500"), `${etiqueta} sin 500`);
            const publica = !operacion.security;
            if (!publica) assert.ok(codigos.includes("401"), `${etiqueta} sin 401`);
            assert.ok(operacion.summary, `${etiqueta} sin resumen`);
            assert.ok(operacion.tags?.length, `${etiqueta} sin etiqueta`);
        }
    }
});

test("los ejemplos JSON del contrato de solicitudes están documentados", () => {
    const registrar = especificacion.paths["/api/solicitudes"].post.requestBody.content["application/json"];
    assert.ok(registrar.example.descripcion);
    const estado = especificacion.paths["/api/solicitudes/{id}/estado"].patch.requestBody.content["application/json"];
    assert.equal(estado.example.estado, "resuelta");
    const login = especificacion.paths["/api/auth/login"].post.responses["200"].content["application/json"];
    assert.ok(login.example.token);
});

test("la especificación y la interfaz de Swagger se sirven desde la API", async () => {
    const json = await request(app).get("/api/docs.json");
    assert.equal(json.status, 200);
    assert.equal(json.body.info.title, "ServiGest Ecuador API");
    const interfaz = await request(app).get("/api/docs/");
    assert.equal(interfaz.status, 200);
    assert.match(interfaz.text, /swagger-ui/i);
});

test("toda ruta documentada existe en el servidor", async () => {
    const admin = await como("admin");
    const reemplazos = { id: "1", sedeId: "1", clave: "horas_alerta_vencimiento" };
    for (const [ruta, operaciones] of Object.entries(especificacion.paths)) {
        const concreta = ruta.replace(/\{(\w+)\}/g, (_, nombre) => reemplazos[nombre]);
        if (concreta.includes("/stream") || concreta.includes("/docs") || concreta.endsWith("/logout")) continue;
        for (const metodo of Object.keys(operaciones)) {
            if (metodo === "delete") continue;
            const respuesta = await admin[metodo](concreta).send({});
            assert.notEqual(respuesta.body?.error?.codigo, "RUTA_NO_ENCONTRADA", `${metodo.toUpperCase()} ${concreta}`);
        }
    }
});

test("las respuestas reales cumplen la forma de error documentada", async () => {
    const admin = await como("admin");
    const respuesta = await admin.get("/api/solicitudes/99999");
    assert.equal(respuesta.status, 404);
    assert.deepEqual(Object.keys(respuesta.body), ["error"]);
    assert.ok(respuesta.body.error.codigo);
    assert.ok(respuesta.body.error.mensaje);
    const invalido = await admin.post("/api/solicitudes").send({});
    assert.equal(invalido.status, 400);
    assert.ok(Array.isArray(invalido.body.error.detalles));
    assert.ok(invalido.body.error.detalles.every((detalle) => detalle.campo && detalle.mensaje));
});
