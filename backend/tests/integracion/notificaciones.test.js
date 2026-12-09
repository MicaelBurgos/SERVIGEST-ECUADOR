import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import app from "../../src/app.js";
import * as canal from "../../src/realtime/canal.js";
import { revisarVencimientos } from "../../src/services/service_vencimientos.js";
import { pool } from "../../src/database/pool.js";
import { prepararBase, cerrarConexiones, ampliarCapacidad, como, registrar, avanzar, IDS } from "../ayudas.js";

let servidor;
let base;

before(async () => {
    await prepararBase();
    await ampliarCapacidad(IDS.tecnico.luis);
    servidor = app.listen(0);
    base = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
    canal.cerrarTodas();
    await new Promise((resolver) => servidor.close(resolver));
    await cerrarConexiones();
});

async function abrirCanal(clave) {
    const api = await como(clave);
    const { body } = await api.post("/api/notificaciones/ticket");
    const controlador = new AbortController();
    const respuesta = await fetch(`${base}/api/notificaciones/stream?ticket=${body.ticket}`, { signal: controlador.signal });
    const lector = respuesta.body.getReader();
    const decodificador = new TextDecoder();
    const eventos = [];
    let pendiente = "";
    const bucle = (async () => {
        try {
            while (true) {
                const { value, done } = await lector.read();
                if (done) break;
                pendiente += decodificador.decode(value, { stream: true });
                let corte;
                while ((corte = pendiente.indexOf("\n\n")) >= 0) {
                    const bloque = pendiente.slice(0, corte);
                    pendiente = pendiente.slice(corte + 2);
                    const evento = /event: (.+)/.exec(bloque)?.[1];
                    const datos = /data: (.+)/.exec(bloque)?.[1];
                    if (evento) eventos.push({ evento, datos: JSON.parse(datos) });
                }
            }
        } catch {
        }
    })();
    return {
        respuesta,
        eventos,
        cerrar: async () => {
            controlador.abort();
            await bucle;
        },
    };
}

async function esperar(condicion, ms = 3000) {
    const limite = Date.now() + ms;
    while (Date.now() < limite) {
        if (condicion()) return true;
        await new Promise((resolver) => setTimeout(resolver, 25));
    }
    return false;
}

test("el registro de una solicitud notifica al personal interno y confirma al cliente", async () => {
    const solicitud = await registrar("cg");
    const coord = await como("coord");
    const cliente = await como("cg");
    const deCoord = await coord.get("/api/notificaciones?limit=50");
    const aviso = deCoord.body.datos.find((fila) => fila.solicitud_id === solicitud.id);
    assert.equal(aviso.tipo, "registro");
    assert.match(aviso.mensaje, new RegExp(solicitud.codigo));
    assert.equal(aviso.leida, false);
    const deCliente = await cliente.get("/api/notificaciones?limit=50");
    assert.ok(deCliente.body.datos.some((fila) => fila.solicitud_id === solicitud.id && fila.tipo === "registro"));
    const tecnico = await (await como("luis")).get("/api/notificaciones?limit=50");
    assert.equal(tecnico.body.datos.some((fila) => fila.solicitud_id === solicitud.id), false);
});

test("quien ejecuta la acción no se notifica a sí mismo y los demás sí", async () => {
    const solicitud = await registrar("cg");
    const coord = await como("coord");
    await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });
    const propias = await coord.get("/api/notificaciones?limit=50");
    assert.equal(propias.body.datos.some((fila) => fila.solicitud_id === solicitud.id && fila.tipo === "aprobacion"), false);
    const delCliente = await (await como("cg")).get("/api/notificaciones?limit=50");
    assert.ok(delCliente.body.datos.some((fila) => fila.solicitud_id === solicitud.id && fila.tipo === "aprobacion"));
    const delAdmin = await (await como("admin")).get("/api/notificaciones?limit=50");
    assert.ok(delAdmin.body.datos.some((fila) => fila.solicitud_id === solicitud.id && fila.tipo === "aprobacion"));
});

test("asignar notifica al técnico, al cliente y a los internos; reasignar avisa también al anterior", async () => {
    const solicitud = await registrar("cg", { categoria_id: IDS.categoria.wifi });
    const coord = await como("coord");
    await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });
    await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.ana, justificacion: "Primera asignación" });
    const deAna = await (await como("ana")).get("/api/notificaciones?limit=50");
    assert.ok(deAna.body.datos.some((fila) => fila.solicitud_id === solicitud.id && fila.tipo === "asignacion"));
    await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.jorge, justificacion: "Reasignación por agenda" });
    const deAnaDespues = await (await como("ana")).get("/api/notificaciones?limit=50");
    assert.ok(deAnaDespues.body.datos.some((fila) => fila.solicitud_id === solicitud.id && fila.tipo === "reasignacion"));
    const deJorge = await (await como("jorge")).get("/api/notificaciones?limit=50");
    assert.ok(deJorge.body.datos.some((fila) => fila.solicitud_id === solicitud.id && fila.tipo === "reasignacion"));
});

test("pedir información, resolver y cerrar generan los tipos de notificación correspondientes", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "en proceso");
    const luis = await como("luis");
    await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "pendiente de información", comentario: "¿Desde cuándo falla?" });
    await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso" });
    await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "resuelta", resolucion: "Se reemplazó el breaker principal" });
    const cliente = await como("cg");
    await cliente.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "cerrada" });

    const delCliente = (await cliente.get("/api/notificaciones?limit=50")).body.datos.filter((fila) => fila.solicitud_id === solicitud.id).map((fila) => fila.tipo);
    assert.ok(delCliente.includes("solicitud_informacion"));
    assert.ok(delCliente.includes("cambio_estado"));
    const deLuis = (await luis.get("/api/notificaciones?limit=50")).body.datos.filter((fila) => fila.solicitud_id === solicitud.id).map((fila) => fila.tipo);
    assert.ok(deLuis.includes("cierre"));
    const informacion = (await cliente.get("/api/notificaciones?limit=50")).body.datos.find((fila) => fila.tipo === "solicitud_informacion" && fila.solicitud_id === solicitud.id);
    assert.match(informacion.mensaje, /Desde cuándo falla/);
});

test("las notificaciones se paginan, se filtran por lectura y solo las ve su dueño", async () => {
    const cliente = await como("cg");
    const lista = await cliente.get("/api/notificaciones?limit=3");
    assert.equal(lista.body.datos.length, 3);
    assert.ok(lista.body.no_leidas > 0);
    assert.ok(lista.body.paginacion.total >= 3);
    const noLeidas = await cliente.get("/api/notificaciones?leida=false&limit=50");
    assert.ok(noLeidas.body.datos.every((fila) => fila.leida === false));
    assert.equal((await cliente.get("/api/notificaciones?leida=quizas")).status, 400);

    const ajena = (await (await como("sa")).get("/api/notificaciones?limit=1")).body.datos[0];
    const intento = await cliente.patch(`/api/notificaciones/${ajena.id}/leida`);
    assert.equal(intento.status, 404);
});

test("marcar una notificación como leída reduce el contador y marcar todas lo deja en cero", async () => {
    const cliente = await como("sa");
    const antes = await cliente.get("/api/notificaciones?leida=false&limit=50");
    assert.ok(antes.body.datos.length > 1);
    const una = await cliente.patch(`/api/notificaciones/${antes.body.datos[0].id}/leida`);
    assert.equal(una.status, 200);
    assert.equal(una.body.leida, true);
    const medio = await cliente.get("/api/notificaciones?limit=1");
    assert.equal(medio.body.no_leidas, antes.body.no_leidas - 1);
    const todas = await cliente.post("/api/notificaciones/leer-todas");
    assert.equal(todas.body.marcadas, antes.body.no_leidas - 1);
    const final = await cliente.get("/api/notificaciones?limit=1");
    assert.equal(final.body.no_leidas, 0);
    assert.equal((await cliente.patch("/api/notificaciones/abc/leida")).status, 400);
});

test("el canal en tiempo real exige un ticket válido", async () => {
    const sinTicket = await fetch(`${base}/api/notificaciones/stream`);
    assert.equal(sinTicket.status, 401);
    const falso = await fetch(`${base}/api/notificaciones/stream?ticket=abc`);
    assert.equal(falso.status, 401);
    const { token } = await (await import("../ayudas.js")).obtenerSesion("coord");
    const conTokenDeSesion = await fetch(`${base}/api/notificaciones/stream?ticket=${token}`);
    assert.equal(conTokenDeSesion.status, 401);
});

test("SSE: el cliente recibe sin recargar la notificación cuando el coordinador aprueba su solicitud", async () => {
    const solicitud = await registrar("cg");
    const canalCliente = await abrirCanal("cg");
    assert.equal(canalCliente.respuesta.status, 200);
    assert.match(canalCliente.respuesta.headers.get("content-type"), /text\/event-stream/);
    assert.ok(await esperar(() => canalCliente.eventos.some((evento) => evento.evento === "conectado")));
    assert.equal(canal.totalConexiones(), 1);

    const coord = await como("coord");
    await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });

    assert.ok(await esperar(() => canalCliente.eventos.some((evento) => evento.evento === "notificacion")));
    const evento = canalCliente.eventos.find((item) => item.evento === "notificacion");
    assert.equal(evento.datos.solicitud_id, solicitud.id);
    assert.equal(evento.datos.tipo, "aprobacion");
    assert.equal(evento.datos.leida, false);

    await canalCliente.cerrar();
    assert.ok(await esperar(() => canal.totalConexiones() === 0));
});

test("SSE: cada usuario recibe únicamente sus propios eventos", async () => {
    const solicitud = await registrar("cg", { categoria_id: IDS.categoria.equipos });
    const coord = await como("coord");
    const deMaria = await abrirCanal("maria");
    const deOtroCliente = await abrirCanal("sa");
    const deAdmin = await abrirCanal("admin");
    await esperar(() => canal.totalConexiones() === 3);

    await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });
    await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.maria, justificacion: "Prueba de aislamiento de eventos" });

    assert.ok(await esperar(() => deMaria.eventos.some((evento) => evento.evento === "notificacion" && evento.datos.tipo === "asignacion")));
    assert.ok(await esperar(() => deAdmin.eventos.filter((evento) => evento.evento === "notificacion").length >= 2));
    await new Promise((resolver) => setTimeout(resolver, 150));
    assert.equal(deOtroCliente.eventos.some((evento) => evento.evento === "notificacion"), false);

    await Promise.all([deMaria.cerrar(), deOtroCliente.cerrar(), deAdmin.cerrar()]);
});

test("un usuario con varias pestañas recibe el evento en todas", async () => {
    const solicitud = await registrar("sa", { sede_id: IDS.sede.saCampus });
    const pestana1 = await abrirCanal("sa");
    const pestana2 = await abrirCanal("sa");
    await esperar(() => canal.totalConexiones() === 2);
    const coord = await como("coord");
    await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });
    assert.ok(await esperar(() => pestana1.eventos.some((evento) => evento.evento === "notificacion")));
    assert.ok(await esperar(() => pestana2.eventos.some((evento) => evento.evento === "notificacion")));
    await Promise.all([pestana1.cerrar(), pestana2.cerrar()]);
});

test("el revisor de vencimientos avisa una sola vez de las solicitudes próximas a vencer o vencidas", async () => {
    await pool.query("UPDATE solicitudes SET alerta_vencimiento_enviada = FALSE");
    const primeras = await revisarVencimientos();
    assert.ok(primeras > 0);
    const repetido = await revisarVencimientos();
    assert.equal(repetido, 0);

    const coord = await como("coord");
    const lista = await coord.get("/api/notificaciones?limit=50");
    const alertas = lista.body.datos.filter((fila) => fila.tipo === "vencimiento");
    assert.ok(alertas.length > 0);
    assert.ok(alertas.some((fila) => /vencer|venció/.test(fila.mensaje)));
    const { rows } = await pool.query(
        `SELECT count(*)::int AS total FROM solicitudes s JOIN estados e ON e.id = s.estado_id
         WHERE s.alerta_vencimiento_enviada AND (s.resuelta_en IS NOT NULL OR e.nombre = 'cancelada')`
    );
    assert.equal(rows[0].total, 0);
});
