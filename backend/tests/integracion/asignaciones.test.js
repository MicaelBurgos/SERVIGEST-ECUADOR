import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, ampliarCapacidad, como, registrar, avanzar, IDS } from "../ayudas.js";
import { pool } from "../../src/database/pool.js";

before(async () => {
    await prepararBase();
    await ampliarCapacidad(IDS.tecnico.luis);
});
after(cerrarConexiones);

async function aprobada(extra = {}) {
    const solicitud = await registrar("cg", extra);
    const coord = await como("coord");
    await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });
    return solicitud;
}

test("el coordinador asigna un técnico y la solicitud pasa a asignada con historial", async () => {
    const solicitud = await aprobada();
    const coord = await como("coord");
    const respuesta = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "Especialidad eléctrica y baja carga actual" });
    assert.equal(respuesta.status, 201);
    assert.equal(respuesta.body.tecnico, "Luis Técnico");
    assert.equal(respuesta.body.vigente, true);
    assert.equal(respuesta.body.asignado_por_nombre, "Carla Coordinadora");

    const detalle = await coord.get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(detalle.body.estado, "asignada");
    assert.equal(detalle.body.tecnico, "Luis Técnico");
    const historial = await coord.get(`/api/solicitudes/${solicitud.id}/historial`);
    const ultima = historial.body.at(-1);
    assert.equal(ultima.tipo, "asignacion");
    assert.equal(ultima.estado_anterior, "aprobada");
    assert.equal(ultima.estado_nuevo, "asignada");
    assert.match(ultima.comentario, /Luis Técnico/);
});

test("solo coordinador y administrador asignan", async () => {
    const solicitud = await aprobada();
    for (const rol of ["luis", "cg"]) {
        const api = await como(rol);
        const respuesta = await api.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "No debería poder" });
        assert.equal(respuesta.status, 403, rol);
    }
    const admin = await como("admin");
    const respuesta = await admin.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "Asignación del administrador" });
    assert.equal(respuesta.status, 201);
});

test("la asignación exige técnico y justificación válidos", async () => {
    const solicitud = await aprobada();
    const coord = await como("coord");
    const vacio = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({});
    assert.equal(vacio.status, 400);
    assert.equal(vacio.body.error.detalles.length, 2);
    assert.equal((await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "no" })).status, 400);
    assert.equal((await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: 9999, justificacion: "Técnico inexistente" })).status, 404);
    assert.equal((await coord.post("/api/solicitudes/99999/asignaciones").send({ tecnico_id: 1, justificacion: "Solicitud inexistente" })).status, 404);
});

test("RN-05: se rechaza un técnico con especialidad distinta a la categoría", async () => {
    const solicitud = await aprobada();
    const coord = await como("coord");
    const respuesta = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.ana, justificacion: "Intento con otra especialidad" });
    assert.equal(respuesta.status, 422);
    assert.equal(respuesta.body.error.codigo, "ESPECIALIDAD_NO_COINCIDE");
    const detalle = await coord.get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(detalle.body.estado, "aprobada");
    assert.equal(detalle.body.tecnico, null);
});

test("RN-05: se rechaza un técnico no disponible", async () => {
    const admin = await como("admin");
    await admin.put(`/api/tecnicos/${IDS.tecnico.pedro}`).send({ disponible: false });
    const solicitud = await aprobada({ categoria_id: IDS.categoria.aire });
    const coord = await como("coord");
    const respuesta = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.pedro, justificacion: "Técnico no disponible" });
    assert.equal(respuesta.status, 422);
    assert.equal(respuesta.body.error.codigo, "TECNICO_NO_DISPONIBLE");
    const elegibles = await coord.get(`/api/solicitudes/${solicitud.id}/tecnicos-elegibles`);
    assert.equal(elegibles.body.length, 0);
    await admin.put(`/api/tecnicos/${IDS.tecnico.pedro}`).send({ disponible: true });
});

test("RN-05: se rechaza cuando el técnico alcanzó su carga máxima", async () => {
    const coord = await como("coord");
    const cupos = 3 - 1;
    for (let i = 0; i < cupos; i++) {
        const solicitud = await aprobada({ categoria_id: IDS.categoria.aire });
        const asignada = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.pedro, justificacion: `Asignación número ${i + 1}` });
        assert.equal(asignada.status, 201);
    }
    const sobrante = await aprobada({ categoria_id: IDS.categoria.aire });
    const rechazada = await coord.post(`/api/solicitudes/${sobrante.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.pedro, justificacion: "Ya no tiene cupo" });
    assert.equal(rechazada.status, 422);
    assert.equal(rechazada.body.error.codigo, "CARGA_MAXIMA_ALCANZADA");
    const elegibles = await coord.get(`/api/solicitudes/${sobrante.id}/tecnicos-elegibles`);
    assert.equal(elegibles.body[0].con_cupo, false);
    assert.equal(elegibles.body[0].carga_actual, 3);
});

test("RN-05 y RN-08: asignaciones simultáneas no superan la carga máxima del técnico", async () => {
    const coord = await como("coord");
    const antes = (await (await como("admin")).get(`/api/tecnicos/${IDS.tecnico.maria}`)).body;
    const cupo = antes.carga_maxima - antes.carga_actual;
    assert.ok(cupo > 0);

    const solicitudes = [];
    for (let i = 0; i < cupo + 3; i++) {
        solicitudes.push(await aprobada({ categoria_id: IDS.categoria.equipos }));
    }
    const resultados = await Promise.all(
        solicitudes.map((solicitud) =>
            coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.maria, justificacion: "Asignación concurrente" })
        )
    );
    const exitosas = resultados.filter((respuesta) => respuesta.status === 201).length;
    const rechazadas = resultados.filter((respuesta) => respuesta.status === 422);
    assert.equal(exitosas, cupo);
    assert.equal(rechazadas.length, 3);
    assert.ok(rechazadas.every((respuesta) => respuesta.body.error.codigo === "CARGA_MAXIMA_ALCANZADA"));
    const despues = (await (await como("admin")).get(`/api/tecnicos/${IDS.tecnico.maria}`)).body;
    assert.equal(despues.carga_actual, antes.carga_maxima);
});

test("asignar dos veces a la vez la misma solicitud deja una sola asignación vigente", async () => {
    const solicitud = await aprobada({ categoria_id: IDS.categoria.wifi });
    const coord = await como("coord");
    const resultados = await Promise.all([
        coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.ana, justificacion: "Primera asignación" }),
        coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.jorge, justificacion: "Segunda asignación" }),
    ]);
    assert.ok(resultados.every((respuesta) => respuesta.status === 201));
    const { rows } = await pool.query("SELECT count(*)::int AS total FROM asignaciones WHERE solicitud_id = $1 AND vigente", [solicitud.id]);
    assert.equal(rows[0].total, 1);
    const todas = await coord.get(`/api/solicitudes/${solicitud.id}/asignaciones`);
    assert.equal(todas.body.length, 2);
});

test("la base de datos solo admite una asignación vigente por solicitud", async () => {
    const solicitud = await aprobada();
    const coord = await como("coord");
    await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "Asignación inicial" });
    await assert.rejects(
        pool.query("INSERT INTO asignaciones(solicitud_id, tecnico_id, asignado_por, justificacion) VALUES ($1, $2, 1, 'Duplicada vigente')", [solicitud.id, IDS.tecnico.luis]),
        /uq_asignacion_vigente/
    );
});

test("reasignar conserva el estado, desactiva la asignación anterior y registra el motivo", async () => {
    const solicitud = await aprobada({ categoria_id: IDS.categoria.wifi });
    const coord = await como("coord");
    await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.ana, justificacion: "Primera asignación" });
    const ana = await como("ana");
    await ana.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso" });

    const mismo = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.ana, justificacion: "Mismo técnico otra vez" });
    assert.equal(mismo.status, 409);
    assert.equal(mismo.body.error.codigo, "TECNICO_YA_ASIGNADO");

    const reasignada = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.jorge, justificacion: "Ana tiene una visita larga programada" });
    assert.equal(reasignada.status, 201);

    const detalle = await coord.get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(detalle.body.estado, "en proceso");
    assert.equal(detalle.body.tecnico, "Jorge Intriago");

    const asignaciones = await coord.get(`/api/solicitudes/${solicitud.id}/asignaciones`);
    assert.equal(asignaciones.body.length, 2);
    assert.deepEqual(asignaciones.body.map((fila) => fila.vigente), [true, false]);
    assert.ok(asignaciones.body[1].finalizada_en);

    const historial = await coord.get(`/api/solicitudes/${solicitud.id}/historial`);
    const ultima = historial.body.at(-1);
    assert.equal(ultima.tipo, "reasignacion");
    assert.equal(ultima.estado_anterior, "en proceso");
    assert.equal(ultima.estado_nuevo, "en proceso");
    assert.match(ultima.comentario, /Ana Técnica a Jorge Intriago/);
    assert.match(ultima.comentario, /visita larga/);

    assert.equal((await ana.get(`/api/solicitudes/${solicitud.id}`)).status, 403);
    assert.equal((await ana.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "resuelta", resolucion: "Ya no es mi solicitud" })).status, 403);
    const jorge = await como("jorge");
    assert.equal((await jorge.get(`/api/solicitudes/${solicitud.id}`)).status, 200);
});

test("no se asigna a solicitudes sin aprobar, resueltas, cerradas o canceladas", async () => {
    const coord = await como("coord");
    const registrada = await registrar("cg");
    const r1 = await coord.post(`/api/solicitudes/${registrada.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "Sin aprobar todavía" });
    assert.equal(r1.status, 409);
    assert.equal(r1.body.error.codigo, "ESTADO_NO_ASIGNABLE");

    const cerrada = await registrar("cg");
    await avanzar(cerrada.id, "cerrada");
    assert.equal((await coord.post(`/api/solicitudes/${cerrada.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "Ya está cerrada" })).status, 409);

    const resuelta = await registrar("cg");
    await avanzar(resuelta.id, "resuelta");
    assert.equal((await coord.post(`/api/solicitudes/${resuelta.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "Ya está resuelta" })).status, 409);
});

test("los técnicos elegibles se ordenan por menor carga e indican el técnico actual", async () => {
    const coord = await como("coord");
    const solicitud = await aprobada({ categoria_id: IDS.categoria.cableado });
    const antes = await coord.get(`/api/solicitudes/${solicitud.id}/tecnicos-elegibles`);
    assert.deepEqual(antes.body.map((fila) => fila.nombre).sort(), ["Ana Técnica", "Jorge Intriago"]);
    assert.ok(antes.body[0].carga_actual <= antes.body[1].carga_actual);
    assert.ok(antes.body.every((fila) => fila.es_actual === false));
    await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: IDS.tecnico.jorge, justificacion: "Menor carga disponible" });
    const despues = await coord.get(`/api/solicitudes/${solicitud.id}/tecnicos-elegibles`);
    assert.equal(despues.body.find((fila) => fila.id === IDS.tecnico.jorge).es_actual, true);
    assert.equal((await (await como("luis")).get(`/api/solicitudes/${solicitud.id}/tecnicos-elegibles`)).status, 403);
});

test("reabrir una solicitud respeta la carga máxima del técnico asignado", async () => {
    const admin = await como("admin");
    const coord = await como("coord");
    const nuevo = await admin.post("/api/tecnicos").send({
        nombre: "Técnico Cupo Uno",
        email: "cupo.uno@servigest.ec",
        password: "Servigest2026*",
        especialidad_id: 3,
        carga_maxima: 1,
    });
    assert.equal(nuevo.status, 201);

    const primera = await registrar("cg", { categoria_id: IDS.categoria.aire });
    await avanzar(primera.id, "resuelta", { tecnico: "cupo.uno@servigest.ec", tecnicoId: nuevo.body.id });

    const segunda = await aprobada({ categoria_id: IDS.categoria.aire });
    const asignada = await coord.post(`/api/solicitudes/${segunda.id}/asignaciones`).send({ tecnico_id: nuevo.body.id, justificacion: "Ocupa el único cupo del técnico" });
    assert.equal(asignada.status, 201);

    const cliente = await como("cg");
    const devolver = await cliente.patch(`/api/solicitudes/${primera.id}/estado`).send({ estado: "en proceso", comentario: "El equipo sigue fallando" });
    assert.equal(devolver.status, 409);
    assert.equal(devolver.body.error.codigo, "CARGA_MAXIMA_ALCANZADA");
    const detalle = await coord.get(`/api/solicitudes/${primera.id}`);
    assert.equal(detalle.body.estado, "resuelta");
});
