import test, { after } from "node:test";
import assert from "node:assert/strict";

process.env.LIMITE_LOGIN = "3";

const { default: request } = await import("supertest");
const { default: app } = await import("../../src/app.js");
const { pool } = await import("../../src/database/pool.js");

after(() => pool.end());

test("tras superar el límite de intentos el login responde 429", async () => {
    const intento = () => request(app).post("/api/auth/login").send({ email: "alguien@servigest.ec", password: "Incorrecta123" });
    const respuestas = [];
    for (let i = 0; i < 5; i++) {
        respuestas.push((await intento()).status);
    }
    assert.deepEqual(respuestas, [401, 401, 401, 429, 429]);
    const bloqueada = await intento();
    assert.equal(bloqueada.body.error.codigo, "DEMASIADAS_PETICIONES");
});
