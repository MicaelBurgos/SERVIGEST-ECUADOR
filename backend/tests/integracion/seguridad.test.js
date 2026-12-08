import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../../src/app.js";
import { prepararBase, cerrarConexiones, como, anonimo, registrar, IDS } from "../ayudas.js";

before(prepararBase);
after(cerrarConexiones);

test("las cabeceras de seguridad están presentes y no se revela el framework", async () => {
    const respuesta = await request(app).get("/api/salud");
    assert.equal(respuesta.status, 200);
    assert.equal(respuesta.headers["x-powered-by"], undefined);
    assert.equal(respuesta.headers["x-content-type-options"], "nosniff");
    assert.ok(respuesta.headers["content-security-policy"]);
    assert.ok(respuesta.headers["strict-transport-security"]);
    assert.equal(respuesta.headers["x-frame-options"], "SAMEORIGIN");
});

test("las rutas inexistentes responden 404 en formato JSON uniforme", async () => {
    const respuesta = await request(app).get("/api/no-existe");
    assert.equal(respuesta.status, 404);
    assert.equal(respuesta.body.error.codigo, "RUTA_NO_ENCONTRADA");
    const metodo = await request(app).delete("/api/salud");
    assert.equal(metodo.status, 404);
});

test("un JSON mal formado o demasiado grande se rechaza con mensajes seguros", async () => {
    const malo = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{ esto no es json");
    assert.equal(malo.status, 400);
    assert.equal(malo.body.error.codigo, "JSON_INVALIDO");
    assert.equal(JSON.stringify(malo.body).includes("at "), false);
    const grande = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send(JSON.stringify({ email: "a@b.cc", password: "x".repeat(200000) }));
    assert.equal(grande.status, 413);
    assert.equal(grande.body.error.codigo, "CUERPO_EXCESIVO");
});

test("CORS solo permite el origen configurado", async () => {
    const permitido = await request(app).get("/api/salud").set("Origin", "http://localhost:5173");
    assert.equal(permitido.headers["access-control-allow-origin"], "http://localhost:5173");
    const ajeno = await request(app).get("/api/salud").set("Origin", "http://sitio-malicioso.example");
    assert.equal(ajeno.headers["access-control-allow-origin"], undefined);
    const previo = await request(app).options("/api/solicitudes").set("Origin", "http://localhost:5173").set("Access-Control-Request-Method", "PATCH");
    assert.equal(previo.status, 204);
});

test("ninguna respuesta expone hashes de contraseña ni datos internos", async () => {
    const admin = await como("admin");
    const rutas = ["/api/usuarios?limit=50", "/api/clientes", "/api/tecnicos", "/api/auth/perfil", "/api/solicitudes?limit=50", "/api/solicitudes/1", "/api/solicitudes/1/historial", "/api/solicitudes/1/asignaciones", "/api/dashboard/indicadores", "/api/notificaciones"];
    for (const ruta of rutas) {
        const respuesta = await admin.get(ruta);
        assert.equal(respuesta.status, 200, ruta);
        const texto = JSON.stringify(respuesta.body);
        assert.equal(texto.includes("password_hash"), false, ruta);
        assert.equal(texto.includes("$2b$"), false, ruta);
        assert.equal(texto.includes("cliente_usuario_id"), false, ruta);
    }
});

test("los campos no permitidos del cuerpo se ignoran y no alteran datos protegidos", async () => {
    const cliente = await como("cg");
    const solicitud = await cliente.post("/api/solicitudes").send({
        categoria_id: 1,
        prioridad_id: IDS.prioridad.baja,
        sede_id: IDS.sede.cgMatriz,
        descripcion: "Intento de asignar campos protegidos",
        estado_id: 7,
        estado: "cerrada",
        fecha_limite: "2030-01-01T00:00:00Z",
        resolucion: "Ya resuelta por el cliente",
        creada_por: 1,
    });
    assert.equal(solicitud.status, 201);
    assert.equal(solicitud.body.estado, "registrada");
    assert.equal(solicitud.body.resolucion, null);
    assert.notEqual(solicitud.body.fecha_limite, "2030-01-01T00:00:00.000Z");
    assert.ok(Math.abs((Date.parse(solicitud.body.fecha_limite) - Date.parse(solicitud.body.creada_en)) / 3600000 - 72) < 0.01);
});

test("las entradas con SQL o HTML se almacenan como texto y se devuelven escapadas por JSON", async () => {
    const cliente = await como("cg");
    const carga = "'); DROP TABLE solicitudes;-- <img src=x onerror=alert(1)>";
    const registrada = await cliente.post("/api/solicitudes").send({ categoria_id: 1, prioridad_id: 2, sede_id: IDS.sede.cgMatriz, descripcion: carga, equipo_afectado: "<b>x</b>" });
    assert.equal(registrada.status, 201);
    assert.equal(registrada.body.descripcion, carga);
    const lectura = await cliente.get(`/api/solicitudes/${registrada.body.id}`);
    assert.equal(lectura.body.descripcion, carga);
    assert.match(lectura.headers["content-type"], /application\/json/);
    const total = await (await como("coord")).get("/api/solicitudes");
    assert.ok(total.body.paginacion.total > 25);
});

test("los identificadores con formato inválido responden 400 en todos los recursos", async () => {
    const admin = await como("admin");
    for (const ruta of ["/api/solicitudes/1%20OR%201=1", "/api/usuarios/0", "/api/clientes/-1", "/api/tecnicos/1.5", "/api/especialidades/null", "/api/categorias/9999999999999", "/api/prioridades/%27", "/api/adjuntos/abc/descargar", "/api/solicitudes/1/historial/x"]) {
        const respuesta = await admin.get(ruta);
        assert.ok([400, 404].includes(respuesta.status), `${ruta} -> ${respuesta.status}`);
        assert.notEqual(respuesta.status, 500);
    }
    assert.equal((await admin.get("/api/solicitudes/1%20OR%201=1")).status, 400);
});

const MATRIZ = [
    ["get", "/api/usuarios", ["admin"]],
    ["post", "/api/usuarios", ["admin"]],
    ["get", "/api/clientes", ["admin", "coord"]],
    ["post", "/api/clientes", ["admin"]],
    ["get", "/api/tecnicos", ["admin", "coord"]],
    ["post", "/api/tecnicos", ["admin"]],
    ["post", "/api/especialidades", ["admin"]],
    ["delete", "/api/categorias/99999", ["admin"]],
    ["put", "/api/prioridades/99999", ["admin"]],
    ["get", "/api/parametros", ["admin", "coord"]],
    ["put", "/api/parametros/horas_alerta_vencimiento", ["admin"]],
    ["get", "/api/solicitudes", ["admin", "coord", "luis", "cg"]],
    ["post", "/api/solicitudes", ["admin", "cg"]],
    ["get", "/api/solicitudes/1/asignaciones", ["admin", "coord"]],
    ["post", "/api/solicitudes/1/asignaciones", ["admin", "coord"]],
    ["get", "/api/solicitudes/1/tecnicos-elegibles", ["admin", "coord"]],
    ["get", "/api/dashboard/indicadores", ["admin", "coord", "luis", "cg"]],
    ["get", "/api/dashboard/reporte.csv", ["admin", "coord"]],
    ["get", "/api/notificaciones", ["admin", "coord", "luis", "cg"]],
];

test("matriz de autorización por rol: sin sesión 401, rol no permitido 403, rol permitido nunca 401 ni 403 por rol", async () => {
    for (const [metodo, ruta, permitidos] of MATRIZ) {
        const sinSesion = await anonimo()[metodo](ruta).send({});
        assert.equal(sinSesion.status, 401, `${metodo} ${ruta} anónimo`);
        for (const rol of ["admin", "coord", "luis", "cg"]) {
            const api = await como(rol);
            const respuesta = await api[metodo](ruta).send({});
            if (permitidos.includes(rol)) {
                assert.notEqual(respuesta.status, 403, `${metodo} ${ruta} ${rol} debería poder`);
                assert.notEqual(respuesta.status, 401, `${metodo} ${ruta} ${rol} debería poder`);
            } else {
                assert.equal(respuesta.status, 403, `${metodo} ${ruta} ${rol} no debería poder`);
            }
        }
    }
});

test("los datos de un cliente nunca aparecen en las respuestas de otro cliente", async () => {
    const mia = await registrar("cg", { descripcion: "Descripción exclusiva de Clínica Guayas confidencial" });
    const otro = await como("sa");
    const lista = await otro.get("/api/solicitudes?limit=50&q=confidencial");
    assert.equal(lista.body.datos.length, 0);
    const notificaciones = await otro.get("/api/notificaciones?limit=50");
    assert.equal(JSON.stringify(notificaciones.body).includes(mia.codigo), false);
    const dashboard = await otro.get("/api/dashboard/indicadores");
    assert.equal(JSON.stringify(dashboard.body).includes("Clínica Guayas"), false);
});
