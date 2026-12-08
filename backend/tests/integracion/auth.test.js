import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, anonimo, como, conToken, USUARIOS, PASSWORD } from "../ayudas.js";

before(prepararBase);
after(cerrarConexiones);

async function iniciar(email, password = PASSWORD) {
    return anonimo().post("/api/auth/login").send({ email, password });
}

test("login correcto devuelve token, expiración y datos públicos del usuario", async () => {
    const respuesta = await iniciar(USUARIOS.coord);
    assert.equal(respuesta.status, 200);
    assert.ok(respuesta.body.token);
    assert.ok(Date.parse(respuesta.body.expira_en) > Date.now());
    assert.equal(respuesta.body.usuario.rol, "coordinador");
    assert.equal(respuesta.body.usuario.password_hash, undefined);
    assert.equal(JSON.stringify(respuesta.body).includes("$2"), false);
});

test("el login de un técnico y de un cliente incluye sus identificadores", async () => {
    const tecnico = await iniciar(USUARIOS.luis);
    assert.equal(tecnico.body.usuario.tecnico_id, 1);
    const cliente = await iniciar(USUARIOS.cg);
    assert.equal(cliente.body.usuario.cliente_id, 1);
});

test("el correo no distingue mayúsculas", async () => {
    const respuesta = await iniciar("ADMIN@ServiGest.EC");
    assert.equal(respuesta.status, 200);
});

test("credenciales incorrectas responden 401 con el mismo mensaje para usuario y contraseña", async () => {
    const claveMala = await iniciar(USUARIOS.coord, "Incorrecta123");
    const usuarioInexistente = await iniciar("nadie@servigest.ec");
    assert.equal(claveMala.status, 401);
    assert.equal(usuarioInexistente.status, 401);
    assert.equal(claveMala.body.error.mensaje, usuarioInexistente.body.error.mensaje);
    assert.equal(claveMala.body.error.codigo, "CREDENCIALES_INVALIDAS");
});

test("login con datos faltantes o mal formados responde 400 con detalles", async () => {
    const vacio = await anonimo().post("/api/auth/login").send({});
    assert.equal(vacio.status, 400);
    assert.equal(vacio.body.error.detalles.length, 2);
    const correoMalo = await iniciar("no-es-correo");
    assert.equal(correoMalo.status, 400);
    const noObjeto = await anonimo().post("/api/auth/login").send([1, 2]);
    assert.equal(noObjeto.status, 400);
});

test("una cuenta desactivada no puede iniciar sesión", async () => {
    const admin = await como("admin");
    const creado = await admin.post("/api/usuarios").send({ nombre: "Usuario Temporal", email: "temporal@servigest.ec", password: PASSWORD, rol: "coordinador" });
    assert.equal(creado.status, 201);
    const desactivado = await admin.patch(`/api/usuarios/${creado.body.id}`).send({ activo: false });
    assert.equal(desactivado.status, 200);
    const intento = await iniciar("temporal@servigest.ec");
    assert.equal(intento.status, 403);
    assert.equal(intento.body.error.codigo, "CUENTA_INACTIVA");
});

test("las rutas protegidas exigen un token válido", async () => {
    const sinToken = await anonimo().get("/api/solicitudes");
    assert.equal(sinToken.status, 401);
    assert.equal(sinToken.body.error.codigo, "NO_AUTENTICADO");
    const tokenFalso = await conToken("esto.no.es.un.token").get("/api/solicitudes");
    assert.equal(tokenFalso.status, 401);
    assert.equal(tokenFalso.body.error.codigo, "TOKEN_INVALIDO");
});

test("un token firmado con otro secreto es rechazado", async () => {
    const jwt = (await import("jsonwebtoken")).default;
    const falso = jwt.sign({ rol: "administrador" }, "otro-secreto", { subject: "1", jwtid: "7b2cf2a0-5d49-4d1a-9fbb-3bd2d8e1c111" });
    const respuesta = await conToken(falso).get("/api/usuarios");
    assert.equal(respuesta.status, 401);
});

test("un ticket del canal en tiempo real no sirve como token de sesión", async () => {
    const api = await como("coord");
    const ticket = await api.post("/api/notificaciones/ticket");
    assert.equal(ticket.status, 200);
    const respuesta = await conToken(ticket.body.ticket).get("/api/solicitudes");
    assert.equal(respuesta.status, 401);
});

test("cerrar sesión revoca el token aunque no haya expirado", async () => {
    const sesion = await iniciar(USUARIOS.ana);
    const api = conToken(sesion.body.token);
    assert.equal((await api.get("/api/auth/perfil")).status, 200);
    const cierre = await api.post("/api/auth/logout");
    assert.equal(cierre.status, 204);
    const despues = await api.get("/api/auth/perfil");
    assert.equal(despues.status, 401);
    assert.equal(despues.body.error.codigo, "SESION_CERRADA");
});

test("el perfil devuelve al usuario autenticado y permite cambiar el nombre", async () => {
    const sesion = await iniciar(USUARIOS.jorge);
    const api = conToken(sesion.body.token);
    const perfil = await api.get("/api/auth/perfil");
    assert.equal(perfil.body.email, USUARIOS.jorge);
    const cambio = await api.patch("/api/auth/perfil").send({ nombre: "Jorge Intriago Mejía" });
    assert.equal(cambio.status, 200);
    assert.equal(cambio.body.nombre, "Jorge Intriago Mejía");
    const invalido = await api.patch("/api/auth/perfil").send({ nombre: "ab" });
    assert.equal(invalido.status, 400);
});

test("cambiar la contraseña exige la actual y cumplir la política", async () => {
    const admin = await como("admin");
    const nuevo = await admin.post("/api/usuarios").send({ nombre: "Cambia Clave", email: "cambia@servigest.ec", password: PASSWORD, rol: "coordinador" });
    const sesion = await iniciar("cambia@servigest.ec");
    const api = conToken(sesion.body.token);

    const actualMala = await api.post("/api/auth/cambiar-password").send({ password_actual: "Mala12345", password_nueva: "Nueva2027Clave" });
    assert.equal(actualMala.status, 401);

    const debil = await api.post("/api/auth/cambiar-password").send({ password_actual: PASSWORD, password_nueva: "abc" });
    assert.equal(debil.status, 400);

    const igual = await api.post("/api/auth/cambiar-password").send({ password_actual: PASSWORD, password_nueva: PASSWORD });
    assert.equal(igual.status, 422);

    const correcto = await api.post("/api/auth/cambiar-password").send({ password_actual: PASSWORD, password_nueva: "Nueva2027Clave" });
    assert.equal(correcto.status, 204);
    assert.equal((await iniciar("cambia@servigest.ec")).status, 401);
    assert.equal((await iniciar("cambia@servigest.ec", "Nueva2027Clave")).status, 200);
    assert.ok(nuevo.body.id);
});

test("el restablecimiento genera un token de un solo uso y expira", async () => {
    const admin = await como("admin");
    await admin.post("/api/usuarios").send({ nombre: "Recupera Clave", email: "recupera@servigest.ec", password: PASSWORD, rol: "coordinador" });

    const desconocido = await anonimo().post("/api/auth/recuperar").send({ email: "no.existe@servigest.ec" });
    assert.equal(desconocido.status, 200);
    assert.equal(desconocido.body.token_recuperacion, undefined);

    const solicitud = await anonimo().post("/api/auth/recuperar").send({ email: "recupera@servigest.ec" });
    assert.equal(solicitud.status, 200);
    const token = solicitud.body.token_recuperacion;
    assert.equal(token.length, 64);

    const debil = await anonimo().post("/api/auth/restablecer").send({ token, password_nueva: "corta" });
    assert.equal(debil.status, 400);

    const invalido = await anonimo().post("/api/auth/restablecer").send({ token: "a".repeat(64), password_nueva: "Reinicio2027Ok" });
    assert.equal(invalido.status, 400);
    assert.equal(invalido.body.error.codigo, "TOKEN_RECUPERACION_INVALIDO");

    const bueno = await anonimo().post("/api/auth/restablecer").send({ token, password_nueva: "Reinicio2027Ok" });
    assert.equal(bueno.status, 200);
    assert.equal((await iniciar("recupera@servigest.ec", "Reinicio2027Ok")).status, 200);

    const reuso = await anonimo().post("/api/auth/restablecer").send({ token, password_nueva: "OtraClave2027Ok" });
    assert.equal(reuso.status, 400);
});

test("un nuevo pedido de recuperación invalida el anterior", async () => {
    const primero = await anonimo().post("/api/auth/recuperar").send({ email: USUARIOS.pedro });
    const segundo = await anonimo().post("/api/auth/recuperar").send({ email: USUARIOS.pedro });
    const viejo = await anonimo().post("/api/auth/restablecer").send({ token: primero.body.token_recuperacion, password_nueva: "Reinicio2027Ok" });
    assert.equal(viejo.status, 400);
    const vigente = await anonimo().post("/api/auth/restablecer").send({ token: segundo.body.token_recuperacion, password_nueva: "Reinicio2027Ok" });
    assert.equal(vigente.status, 200);
});

test("un token de recuperación vencido no se acepta", async () => {
    const { pool } = await import("../../src/database/pool.js");
    const solicitud = await anonimo().post("/api/auth/recuperar").send({ email: USUARIOS.maria });
    await pool.query("UPDATE tokens_recuperacion SET expira_en = now() - interval '1 minute'");
    const respuesta = await anonimo().post("/api/auth/restablecer").send({ token: solicitud.body.token_recuperacion, password_nueva: "Reinicio2027Ok" });
    assert.equal(respuesta.status, 400);
});
