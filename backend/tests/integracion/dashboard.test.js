import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, ampliarCapacidad, como, registrar, avanzar, IDS } from "../ayudas.js";
import { pool } from "../../src/database/pool.js";

before(async () => {
    await prepararBase();
    await ampliarCapacidad(IDS.tecnico.luis);
});
after(cerrarConexiones);

test("el dashboard devuelve todos los indicadores exigidos", async () => {
    const coord = await como("coord");
    const respuesta = await coord.get("/api/dashboard/indicadores?desde=2026-10-01&hasta=2026-12-31&agrupar=semana");
    assert.equal(respuesta.status, 200);
    const claves = Object.keys(respuesta.body).sort();
    assert.deepEqual(claves, ["alcance", "carga_tecnicos", "cumplimiento", "evolucion", "periodo", "por_categoria", "por_estado", "por_prioridad", "resumen", "vencimientos"]);
    assert.equal(respuesta.body.por_estado.length, 8);
    assert.equal(respuesta.body.por_prioridad.length, 4);
    assert.equal(respuesta.body.carga_tecnicos.length, 5);
});

test("los indicadores coinciden con los datos persistidos", async () => {
    const coord = await como("coord");
    const { body } = await coord.get("/api/dashboard/indicadores?desde=2026-10-01&hasta=2026-12-31&agrupar=mes");

    const totalBd = (await pool.query("SELECT count(*)::int AS total FROM solicitudes")).rows[0].total;
    assert.equal(body.resumen.total, totalBd);
    assert.equal(body.por_estado.reduce((suma, fila) => suma + fila.total, 0), totalBd);
    assert.equal(body.por_prioridad.reduce((suma, fila) => suma + fila.total, 0), totalBd);
    assert.equal(body.por_categoria.reduce((suma, fila) => suma + fila.total, 0), totalBd);

    const porEstado = Object.fromEntries(body.por_estado.map((fila) => [fila.estado, fila.total]));
    const { rows } = await pool.query("SELECT e.nombre, count(*)::int AS total FROM solicitudes s JOIN estados e ON e.id = s.estado_id GROUP BY e.nombre");
    for (const fila of rows) assert.equal(porEstado[fila.nombre], fila.total, fila.nombre);

    const resueltas = (await pool.query("SELECT count(*)::int AS total FROM solicitudes WHERE resuelta_en IS NOT NULL")).rows[0].total;
    assert.equal(body.resumen.resueltas, resueltas);
    assert.equal(body.cumplimiento.resueltas, resueltas);
    assert.equal(body.cumplimiento.a_tiempo + body.cumplimiento.fuera_de_plazo, resueltas);
    const aTiempo = (await pool.query("SELECT count(*)::int AS total FROM solicitudes WHERE resuelta_en <= fecha_limite")).rows[0].total;
    assert.equal(body.cumplimiento.a_tiempo, aTiempo);
    assert.equal(body.cumplimiento.porcentaje, Math.round((aTiempo / resueltas) * 1000) / 10);

    const promedio = (await pool.query("SELECT round(avg(extract(epoch FROM resuelta_en - creada_en) / 3600)::numeric, 1)::float AS horas FROM solicitudes WHERE resuelta_en IS NOT NULL")).rows[0].horas;
    assert.equal(body.resumen.tiempo_promedio_resolucion_horas, promedio);

    const creadasEvolucion = body.evolucion.reduce((suma, fila) => suma + fila.creadas, 0);
    assert.equal(creadasEvolucion, totalBd);
});

test("los vencimientos reflejan el estado actual y la lista está ordenada por fecha límite", async () => {
    const coord = await como("coord");
    const { body } = await coord.get("/api/dashboard/indicadores");
    assert.equal(body.vencimientos.vencidas, 2);
    assert.equal(body.vencimientos.proximas_a_vencer, 2);
    assert.equal(body.vencimientos.lista.length, 4);
    const fechas = body.vencimientos.lista.map((fila) => Date.parse(fila.fecha_limite));
    assert.deepEqual(fechas, [...fechas].sort((a, b) => a - b));
    assert.ok(body.vencimientos.lista.every((fila) => ["vencida", "proxima_a_vencer"].includes(fila.plazo.estado)));
    const listado = await coord.get("/api/solicitudes?plazo=vencida&limit=50");
    assert.equal(listado.body.paginacion.total, body.vencimientos.vencidas);
});

test("la carga por técnico usa las asignaciones vigentes en estados activos", async () => {
    const coord = await como("coord");
    const { body } = await coord.get("/api/dashboard/indicadores");
    const luis = body.carga_tecnicos.find((fila) => fila.tecnico === "Luis Técnico");
    assert.equal(luis.carga_actual, 3);
    assert.equal(luis.carga_maxima, 100);
    const nueva = await registrar("cg");
    await avanzar(nueva.id, "en proceso");
    const despues = (await coord.get("/api/dashboard/indicadores")).body.carga_tecnicos.find((fila) => fila.tecnico === "Luis Técnico");
    assert.equal(despues.carga_actual, 4);
    const luisApi = await como("luis");
    await luisApi.patch(`/api/solicitudes/${nueva.id}/estado`).send({ estado: "resuelta", resolucion: "Trabajo terminado en sitio" });
    const final = (await coord.get("/api/dashboard/indicadores")).body.carga_tecnicos.find((fila) => fila.tecnico === "Luis Técnico");
    assert.equal(final.carga_actual, 3);
});

test("los filtros por prioridad, categoría, cliente y técnico acotan los resultados", async () => {
    const coord = await como("coord");
    const periodo = "desde=2026-10-01&hasta=2026-12-31&agrupar=mes";
    const todos = (await coord.get(`/api/dashboard/indicadores?${periodo}`)).body;
    const porPrioridad = (await coord.get(`/api/dashboard/indicadores?${periodo}&prioridad_id=${IDS.prioridad.critica}`)).body;
    assert.ok(porPrioridad.resumen.total < todos.resumen.total);
    assert.equal(porPrioridad.resumen.total, todos.por_prioridad.find((fila) => fila.prioridad === "critica").total);
    const porCliente = (await coord.get(`/api/dashboard/indicadores?${periodo}&cliente_id=${IDS.cliente.cd}`)).body;
    const esperado = (await pool.query("SELECT count(*)::int AS total FROM solicitudes WHERE cliente_id = $1", [IDS.cliente.cd])).rows[0].total;
    assert.equal(porCliente.resumen.total, esperado);
    const porTecnico = (await coord.get(`/api/dashboard/indicadores?${periodo}&tecnico_id=${IDS.tecnico.maria}`)).body;
    assert.ok(porTecnico.resumen.total > 0);
    assert.equal(porTecnico.carga_tecnicos.length, 1);
    const porCategoria = (await coord.get(`/api/dashboard/indicadores?${periodo}&categoria_id=${IDS.categoria.aire}`)).body;
    assert.ok(porCategoria.por_categoria.every((fila) => fila.categoria === "Mantenimiento de A/C"));
});

test("el rango de fechas limita las solicitudes y la evolución cubre todo el periodo", async () => {
    const coord = await como("coord");
    const vacio = (await coord.get("/api/dashboard/indicadores?desde=2020-01-01&hasta=2020-01-31")).body;
    assert.equal(vacio.resumen.total, 0);
    assert.equal(vacio.cumplimiento.porcentaje, null);
    assert.equal(vacio.resumen.tiempo_promedio_resolucion_horas, null);
    assert.equal(vacio.evolucion.length, 31);
    assert.ok(vacio.evolucion.every((fila) => fila.creadas === 0 && fila.resueltas === 0));
    const semanal = (await coord.get("/api/dashboard/indicadores?desde=2026-11-01&hasta=2026-12-05&agrupar=semana")).body;
    assert.ok(semanal.evolucion.length >= 5 && semanal.evolucion.length <= 7);
    const mensual = (await coord.get("/api/dashboard/indicadores?desde=2026-01-01&hasta=2026-12-05&agrupar=mes")).body;
    assert.equal(mensual.evolucion.length, 12);
});

test("el dashboard cambia según el rol: el cliente ve lo suyo y el técnico lo asignado", async () => {
    const cliente = (await (await como("cg")).get("/api/dashboard/indicadores?desde=2026-10-01&hasta=2026-12-31&agrupar=mes")).body;
    const total = (await pool.query("SELECT count(*)::int AS total FROM solicitudes WHERE cliente_id = $1", [IDS.cliente.cg])).rows[0].total;
    assert.equal(cliente.alcance, "cliente");
    assert.equal(cliente.resumen.total, total);
    assert.deepEqual(cliente.carga_tecnicos, []);
    assert.ok(cliente.vencimientos.lista.every((fila) => fila.cliente === "Clínica Guayas S.A."));

    const intentoVerOtros = (await (await como("cg")).get(`/api/dashboard/indicadores?desde=2026-10-01&hasta=2026-12-31&agrupar=mes&cliente_id=${IDS.cliente.sa}`)).body;
    assert.equal(intentoVerOtros.resumen.total, 0);

    const tecnico = (await (await como("luis")).get("/api/dashboard/indicadores?desde=2026-10-01&hasta=2026-12-31&agrupar=mes")).body;
    const asignadas = (await pool.query("SELECT count(*)::int AS total FROM asignaciones WHERE tecnico_id = $1 AND vigente", [IDS.tecnico.luis])).rows[0].total;
    assert.equal(tecnico.alcance, "tecnico");
    assert.equal(tecnico.resumen.total, asignadas);
    assert.equal(tecnico.carga_tecnicos.length, 1);
    assert.equal(tecnico.carga_tecnicos[0].tecnico, "Luis Técnico");
});

test("los parámetros inválidos del dashboard responden 400", async () => {
    const coord = await como("coord");
    for (const consulta of ["desde=ayer", "desde=2026-12-10&hasta=2026-12-01", "agrupar=hora", "prioridad_id=x", "desde=2026-01-01&hasta=2026-12-01", "desde=2020-01-01&hasta=2026-12-01&agrupar=mes"]) {
        const respuesta = await coord.get(`/api/dashboard/indicadores?${consulta}`);
        assert.equal(respuesta.status, 400, consulta);
    }
});

test("el reporte CSV solo lo descarga el personal interno y neutraliza fórmulas", async () => {
    const admin = await como("admin");
    const cliente = await como("cg");
    assert.equal((await cliente.get("/api/dashboard/reporte.csv")).status, 403);
    assert.equal((await (await como("luis")).get("/api/dashboard/reporte.csv")).status, 403);

    await pool.query("UPDATE clientes SET razon_social = '=HYPERLINK(\"http://x\")' WHERE id = $1", [IDS.cliente.cd]);
    const respuesta = await admin.get("/api/dashboard/reporte.csv?desde=2026-10-01&hasta=2026-12-31").buffer(true).parse((res, cb) => {
        let texto = "";
        res.setEncoding("utf8");
        res.on("data", (parte) => (texto += parte));
        res.on("end", () => cb(null, texto));
    });
    assert.equal(respuesta.status, 200);
    assert.match(respuesta.headers["content-type"], /text\/csv/);
    assert.match(respuesta.headers["content-disposition"], /reporte_solicitudes\.csv/);
    const lineas = respuesta.body.replace(/^﻿/, "").trim().split("\r\n");
    assert.equal(lineas[0], "codigo,cliente,categoria,prioridad,estado,tecnico,creada_en,fecha_limite,resuelta_en,cerrada_en");
    assert.equal(lineas.length - 1, (await pool.query("SELECT count(*)::int AS total FROM solicitudes")).rows[0].total);
    assert.equal(respuesta.body.includes(",=HYPERLINK"), false);
    assert.equal(respuesta.body.includes("\"'=HYPERLINK"), true);
});
