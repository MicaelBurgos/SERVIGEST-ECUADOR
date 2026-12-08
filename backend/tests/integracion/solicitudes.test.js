import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, ampliarCapacidad, como, registrar, avanzar, IDS } from "../ayudas.js";
import { pool } from "../../src/database/pool.js";

before(async () => {
    await prepararBase();
    await ampliarCapacidad(IDS.tecnico.luis);
});
after(cerrarConexiones);

const cuerpoValido = {
    categoria_id: IDS.categoria.electrico,
    prioridad_id: IDS.prioridad.alta,
    sede_id: IDS.sede.cgMatriz,
    descripcion: "Falla en tablero eléctrico de quirófano",
    equipo_afectado: "Tablero TB-02",
};

test("el cliente registra una solicitud con código único, estado inicial y fecha límite calculada", async () => {
    const cliente = await como("cg");
    const respuesta = await cliente.post("/api/solicitudes").send(cuerpoValido);
    assert.equal(respuesta.status, 201);
    assert.match(respuesta.body.codigo, /^SOL-\d{4}-\d{4}$/);
    assert.match(respuesta.headers.location, /^\/api\/solicitudes\/\d+$/);
    assert.equal(respuesta.body.estado, "registrada");
    assert.equal(respuesta.body.cliente, "Clínica Guayas S.A.");
    assert.equal(respuesta.body.plazo.estado, "en_plazo");
    const horas = (Date.parse(respuesta.body.fecha_limite) - Date.parse(respuesta.body.creada_en)) / 3600000;
    assert.ok(Math.abs(horas - 24) < 0.01);

    const otra = await cliente.post("/api/solicitudes").send(cuerpoValido);
    assert.notEqual(otra.body.codigo, respuesta.body.codigo);
});

test("el registro genera la primera entrada del historial", async () => {
    const solicitud = await registrar("sa", { sede_id: IDS.sede.saCampus });
    const historial = await (await como("sa")).get(`/api/solicitudes/${solicitud.id}/historial`);
    assert.equal(historial.status, 200);
    assert.equal(historial.body.length, 1);
    assert.equal(historial.body[0].tipo, "registro");
    assert.equal(historial.body[0].estado_anterior, null);
    assert.equal(historial.body[0].estado_nuevo, "registrada");
    assert.equal(historial.body[0].rol, "cliente");
});

test("el registro valida todos los campos y devuelve el detalle por campo", async () => {
    const cliente = await como("cg");
    const vacio = await cliente.post("/api/solicitudes").send({});
    assert.equal(vacio.status, 400);
    const campos = vacio.body.error.detalles.map((detalle) => detalle.campo).sort();
    assert.deepEqual(campos, ["categoria_id", "descripcion", "prioridad_id", "sede_id"]);

    assert.equal((await cliente.post("/api/solicitudes").send({ ...cuerpoValido, descripcion: "corta" })).status, 400);
    assert.equal((await cliente.post("/api/solicitudes").send({ ...cuerpoValido, descripcion: "x".repeat(2001) })).status, 400);
    assert.equal((await cliente.post("/api/solicitudes").send({ ...cuerpoValido, categoria_id: "1" })).status, 400);
    assert.equal((await cliente.post("/api/solicitudes").send({ ...cuerpoValido, equipo_afectado: "e".repeat(121) })).status, 400);
    assert.equal((await cliente.post("/api/solicitudes").send("texto")).status, 400);
});

test("el registro rechaza referencias inexistentes o que pertenecen a otro cliente", async () => {
    const cliente = await como("cg");
    const sedeAjena = await cliente.post("/api/solicitudes").send({ ...cuerpoValido, sede_id: IDS.sede.saCampus });
    assert.equal(sedeAjena.status, 422);
    assert.equal(sedeAjena.body.error.codigo, "SEDE_INVALIDA");
    assert.equal((await cliente.post("/api/solicitudes").send({ ...cuerpoValido, categoria_id: 999 })).status, 422);
    assert.equal((await cliente.post("/api/solicitudes").send({ ...cuerpoValido, prioridad_id: 999 })).status, 422);
});

test("un cliente no puede registrar en nombre de otro cliente", async () => {
    const cliente = await como("cg");
    const respuesta = await cliente.post("/api/solicitudes").send({ ...cuerpoValido, cliente_id: IDS.cliente.sa, sede_id: IDS.sede.saCampus });
    assert.equal(respuesta.status, 422);
});

test("el administrador registra en nombre de un cliente y debe indicarlo", async () => {
    const admin = await como("admin");
    const sinCliente = await admin.post("/api/solicitudes").send(cuerpoValido);
    assert.equal(sinCliente.status, 422);
    assert.equal(sinCliente.body.error.codigo, "CLIENTE_REQUERIDO");
    const conCliente = await admin.post("/api/solicitudes").send({ ...cuerpoValido, cliente_id: IDS.cliente.cg });
    assert.equal(conCliente.status, 201);
    assert.equal(conCliente.body.cliente, "Clínica Guayas S.A.");
});

test("coordinadores y técnicos no registran solicitudes", async () => {
    for (const rol of ["coord", "luis"]) {
        const api = await como(rol);
        assert.equal((await api.post("/api/solicitudes").send(cuerpoValido)).status, 403, rol);
    }
});

test("RN-03: el cliente solo ve y consulta las solicitudes de su organización", async () => {
    const mia = await registrar("cg");
    const ajena = await registrar("sa", { sede_id: IDS.sede.saCampus });
    const cliente = await como("cg");

    const lista = await cliente.get("/api/solicitudes?limit=50");
    assert.equal(lista.status, 200);
    assert.ok(lista.body.datos.every((fila) => fila.cliente === "Clínica Guayas S.A."));
    assert.ok(lista.body.datos.some((fila) => fila.id === mia.id));
    assert.equal(lista.body.datos.some((fila) => fila.id === ajena.id), false);

    const detalleAjeno = await cliente.get(`/api/solicitudes/${ajena.id}`);
    assert.equal(detalleAjeno.status, 403);
    assert.equal(detalleAjeno.body.error.codigo, "ACCESO_DENEGADO");
    assert.equal((await cliente.get(`/api/solicitudes/${ajena.id}/historial`)).status, 403);
    assert.equal((await cliente.get(`/api/solicitudes/${ajena.id}/comentarios`)).status, 403);
    assert.equal((await cliente.patch(`/api/solicitudes/${ajena.id}/estado`).send({ estado: "cancelada", comentario: "Intento ajeno" })).status, 403);
    assert.equal((await cliente.post(`/api/solicitudes/${ajena.id}/comentarios`).send({ texto: "Intento ajeno" })).status, 403);

    const forzado = await cliente.get(`/api/solicitudes?cliente_id=${IDS.cliente.sa}&limit=50`);
    assert.equal(forzado.body.datos.length, 0);
});

test("RN-02: el técnico solo ve las solicitudes asignadas a su cargo", async () => {
    const luis = await como("luis");
    const lista = await luis.get("/api/solicitudes?limit=50");
    assert.equal(lista.status, 200);
    assert.ok(lista.body.datos.length > 0);
    assert.ok(lista.body.datos.every((fila) => fila.tecnico === "Luis Técnico"));

    const ana = await como("ana");
    const deLuis = lista.body.datos[0];
    assert.equal((await ana.get(`/api/solicitudes/${deLuis.id}`)).status, 403);
    assert.equal((await ana.get(`/api/solicitudes/${deLuis.id}/historial`)).status, 403);
    const sinAsignar = await registrar("cg");
    assert.equal((await luis.get(`/api/solicitudes/${sinAsignar.id}`)).status, 403);
});

test("el listado se pagina y reporta el total", async () => {
    const coord = await como("coord");
    const primera = await coord.get("/api/solicitudes?page=1&limit=5");
    const segunda = await coord.get("/api/solicitudes?page=2&limit=5");
    assert.equal(primera.body.datos.length, 5);
    assert.equal(primera.body.paginacion.limit, 5);
    assert.ok(primera.body.paginacion.total >= 25);
    assert.equal(primera.body.paginacion.paginas, Math.ceil(primera.body.paginacion.total / 5));
    const idsPrimera = new Set(primera.body.datos.map((fila) => fila.id));
    assert.ok(segunda.body.datos.every((fila) => !idsPrimera.has(fila.id)));
    const vacia = await coord.get("/api/solicitudes?page=500&limit=5");
    assert.equal(vacia.body.datos.length, 0);
});

test("el listado filtra por estado, prioridad, categoría, cliente, técnico y búsqueda", async () => {
    const coord = await como("coord");
    const porEstado = await coord.get("/api/solicitudes?estado=en%20proceso&limit=50");
    assert.ok(porEstado.body.datos.length > 0);
    assert.ok(porEstado.body.datos.every((fila) => fila.estado === "en proceso"));

    const porPrioridad = await coord.get(`/api/solicitudes?prioridad_id=${IDS.prioridad.critica}&limit=50`);
    assert.ok(porPrioridad.body.datos.every((fila) => fila.prioridad === "critica"));

    const porCategoria = await coord.get(`/api/solicitudes?categoria_id=${IDS.categoria.aire}&limit=50`);
    assert.ok(porCategoria.body.datos.every((fila) => fila.categoria === "Mantenimiento de A/C"));

    const porCliente = await coord.get(`/api/solicitudes?cliente_id=${IDS.cliente.cd}&limit=50`);
    assert.ok(porCliente.body.datos.every((fila) => fila.cliente === "Comercial Delta S.A."));

    const porTecnico = await coord.get(`/api/solicitudes?tecnico_id=${IDS.tecnico.maria}&limit=50`);
    assert.ok(porTecnico.body.datos.every((fila) => fila.tecnico === "María Vera"));

    const busqueda = await coord.get("/api/solicitudes?q=quir%C3%B3fano&limit=50");
    assert.ok(busqueda.body.datos.length > 0);
    assert.ok(busqueda.body.datos.every((fila) => /quirófano/i.test(fila.descripcion)));

    const porCodigo = await coord.get(`/api/solicitudes?q=${porEstado.body.datos[0].codigo}`);
    assert.equal(porCodigo.body.datos.length, 1);
});

test("el listado filtra por rango de fechas y por situación del plazo", async () => {
    const coord = await como("coord");
    const futuro = await coord.get("/api/solicitudes?desde=2099-01-01");
    assert.equal(futuro.body.datos.length, 0);
    const hoy = new Date().toISOString().slice(0, 10);
    const reciente = await coord.get(`/api/solicitudes?desde=${hoy}&hasta=${hoy}&limit=50`);
    assert.ok(reciente.body.datos.length > 0);

    const vencidas = await coord.get("/api/solicitudes?plazo=vencida&limit=50");
    assert.ok(vencidas.body.datos.length >= 2);
    assert.ok(vencidas.body.datos.every((fila) => fila.plazo.estado === "vencida"));
    const proximas = await coord.get("/api/solicitudes?plazo=proxima_a_vencer&limit=50");
    assert.ok(proximas.body.datos.length >= 2);
    assert.ok(proximas.body.datos.every((fila) => fila.plazo.estado === "proxima_a_vencer"));
    const enPlazo = await coord.get("/api/solicitudes?plazo=en_plazo&limit=50");
    assert.ok(enPlazo.body.datos.every((fila) => fila.plazo.estado === "en_plazo"));
});

test("el listado ordena por fecha límite y por prioridad", async () => {
    const coord = await como("coord");
    const porLimite = await coord.get("/api/solicitudes?orden=fecha_limite&sentido=asc&limit=50");
    const fechas = porLimite.body.datos.map((fila) => Date.parse(fila.fecha_limite));
    assert.deepEqual(fechas, [...fechas].sort((a, b) => a - b));
    const porPrioridad = await coord.get("/api/solicitudes?orden=prioridad&sentido=asc&limit=50");
    const plazos = porPrioridad.body.datos.map((fila) => fila.plazo_horas);
    assert.deepEqual(plazos, [...plazos].sort((a, b) => a - b));
});

test("los filtros inválidos responden 400 y no rompen la consulta", async () => {
    const coord = await como("coord");
    for (const consulta of ["estado=inventado", "prioridad_id=abc", "desde=ayer", "plazo=nunca", "orden=password", "limit=1000", "page=-1", "desde=2026-12-10&hasta=2026-12-01"]) {
        const respuesta = await coord.get(`/api/solicitudes?${consulta}`);
        assert.equal(respuesta.status, 400, consulta);
    }
});

test("la búsqueda trata el texto como dato y no como SQL ni como comodín", async () => {
    const coord = await como("coord");
    for (const q of ["'; DROP TABLE solicitudes; --", "%", "_", "\\"]) {
        const respuesta = await coord.get(`/api/solicitudes?q=${encodeURIComponent(q)}`);
        assert.equal(respuesta.status, 200, q);
    }
    const todo = await coord.get(`/api/solicitudes?q=${encodeURIComponent("%")}`);
    assert.equal(todo.body.datos.length, 0);
    const sigue = await coord.get("/api/solicitudes");
    assert.ok(sigue.body.paginacion.total > 0);
});

test("el detalle incluye plazo, acciones permitidas según el rol y si puede asignarse", async () => {
    const solicitud = await registrar("cg");
    const coord = await como("coord");
    const detalle = await coord.get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(detalle.status, 200);
    assert.deepEqual(detalle.body.acciones_permitidas.map((accion) => accion.estado), ["aprobada", "cancelada"]);
    assert.equal(detalle.body.puede_asignar, false);
    const cancelar = detalle.body.acciones_permitidas.find((accion) => accion.estado === "cancelada");
    assert.equal(cancelar.requiere_comentario, true);

    const cliente = await como("cg");
    const vistaCliente = await cliente.get(`/api/solicitudes/${solicitud.id}`);
    assert.deepEqual(vistaCliente.body.acciones_permitidas.map((accion) => accion.estado), ["cancelada"]);

    const luis = await como("luis");
    assert.equal((await luis.get("/api/solicitudes/99999")).status, 404);
    assert.equal((await luis.get("/api/solicitudes/abc")).status, 400);
});

test("el ciclo completo cambia de estado y deja el historial en orden con usuario y fecha", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "cerrada");
    const coord = await como("coord");
    const historial = await coord.get(`/api/solicitudes/${solicitud.id}/historial`);
    assert.deepEqual(
        historial.body.map((fila) => fila.estado_nuevo),
        ["registrada", "aprobada", "asignada", "en proceso", "resuelta", "cerrada"]
    );
    assert.deepEqual(
        historial.body.map((fila) => fila.tipo),
        ["registro", "estado", "asignacion", "estado", "estado", "estado"]
    );
    assert.ok(historial.body.every((fila) => fila.usuario && fila.rol && Date.parse(fila.fecha)));
    const fechas = historial.body.map((fila) => Date.parse(fila.fecha));
    assert.deepEqual(fechas, [...fechas].sort((a, b) => a - b));
    const detalle = await coord.get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(detalle.body.estado, "cerrada");
    assert.ok(detalle.body.cerrada_en);
    assert.equal(detalle.body.plazo.estado, "cumplido");
});

test("las transiciones no permitidas responden 409 y no modifican la solicitud", async () => {
    const solicitud = await registrar("cg");
    const coord = await como("coord");
    for (const destino of ["en proceso", "resuelta", "cerrada", "pendiente de información", "registrada"]) {
        const respuesta = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: destino, comentario: "Intento inválido", resolucion: "Resolución de prueba" });
        assert.equal(respuesta.status, 409, destino);
        assert.equal(respuesta.body.error.codigo, "TRANSICION_NO_PERMITIDA");
    }
    const asignada = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "asignada" });
    assert.equal(asignada.status, 409);
    assert.equal(asignada.body.error.codigo, "USAR_ASIGNACION");
    const igual = await coord.get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(igual.body.estado, "registrada");
    const historial = await coord.get(`/api/solicitudes/${solicitud.id}/historial`);
    assert.equal(historial.body.length, 1);
});

test("el cambio de estado valida el cuerpo y la existencia de la solicitud", async () => {
    const coord = await como("coord");
    assert.equal((await coord.patch("/api/solicitudes/99999/estado").send({ estado: "aprobada" })).status, 404);
    assert.equal((await coord.patch("/api/solicitudes/1/estado").send({})).status, 400);
    assert.equal((await coord.patch("/api/solicitudes/1/estado").send({ estado: "volando" })).status, 400);
    assert.equal((await coord.patch("/api/solicitudes/1/estado").send({ estado: "aprobada", comentario: "ab" })).status, 400);
    assert.equal((await coord.patch("/api/solicitudes/uno/estado").send({ estado: "aprobada" })).status, 400);
});

test("RN-01: no se resuelve ni se cierra sin resolución documentada", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "en proceso");
    const luis = await como("luis");
    const sinResolucion = await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "resuelta" });
    assert.equal(sinResolucion.status, 422);
    assert.equal(sinResolucion.body.error.codigo, "RESOLUCION_REQUERIDA");
    const corta = await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "resuelta", resolucion: "ok" });
    assert.equal(corta.status, 400);
    const bien = await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "resuelta", resolucion: "Se reemplazó el breaker principal" });
    assert.equal(bien.status, 200);
    assert.equal(bien.body.resolucion, "Se reemplazó el breaker principal");
    assert.ok(bien.body.resuelta_en);
});

test("RN-01: la base de datos también impide resolver o cerrar sin resolución", async () => {
    const solicitud = await registrar("cg");
    const { rows } = await pool.query("SELECT id FROM estados WHERE nombre IN ('resuelta', 'cerrada') ORDER BY nombre DESC");
    for (const estado of rows) {
        await assert.rejects(
            pool.query("UPDATE solicitudes SET estado_id = $1 WHERE id = $2", [estado.id, solicitud.id]),
            /RN-01/
        );
    }
});

test("cancelar, pedir información y reabrir exigen un comentario", async () => {
    const solicitud = await registrar("cg");
    const coord = await como("coord");
    const sinComentario = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "cancelada" });
    assert.equal(sinComentario.status, 422);
    assert.equal(sinComentario.body.error.codigo, "COMENTARIO_REQUERIDO");

    await avanzar(solicitud.id, "en proceso");
    const luis = await como("luis");
    const pedir = await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "pendiente de información" });
    assert.equal(pedir.status, 422);
});

test("RN-02: un técnico no puede modificar solicitudes que no tiene asignadas", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "asignada");
    const ana = await como("ana");
    const respuesta = await ana.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso" });
    assert.equal(respuesta.status, 403);
    assert.equal(respuesta.body.error.codigo, "ACCESO_DENEGADO");
    const luis = await como("luis");
    assert.equal((await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso" })).status, 200);
});

test("un técnico no aprueba, no cancela y un cliente no avanza la atención", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "en proceso");
    const luis = await como("luis");
    const cliente = await como("cg");
    const tecnicoCancela = await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "cancelada", comentario: "No debería poder" });
    assert.equal(tecnicoCancela.status, 409);
    const clienteResuelve = await cliente.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "resuelta", resolucion: "No debería poder resolver" });
    assert.equal(clienteResuelve.status, 403);
    assert.equal(clienteResuelve.body.error.codigo, "TRANSICION_NO_AUTORIZADA");
    const otra = await registrar("cg");
    const tecnicoAprueba = await luis.patch(`/api/solicitudes/${otra.id}/estado`).send({ estado: "aprobada" });
    assert.equal(tecnicoAprueba.status, 403);
});

test("el cliente cancela su solicitud registrada con comentario y queda en estado final", async () => {
    const solicitud = await registrar("cg");
    const cliente = await como("cg");
    const cancelada = await cliente.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "cancelada", comentario: "Ya no se requiere el servicio" });
    assert.equal(cancelada.status, 200);
    assert.equal(cancelada.body.estado, "cancelada");
    assert.equal(cancelada.body.plazo.estado, "no_aplica");
    assert.deepEqual(cancelada.body.acciones_permitidas, []);
    const coord = await como("coord");
    const reabrir = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });
    assert.equal(reabrir.status, 409);
    await assert.rejects(
        pool.query("UPDATE solicitudes SET estado_id = (SELECT id FROM estados WHERE nombre = 'registrada') WHERE id = $1", [solicitud.id]),
        /cancelada/
    );
});

test("RN-04: una solicitud cerrada no retrocede, solo se reabre con autorización y motivo", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "cerrada");
    const coord = await como("coord");
    const cliente = await como("cg");
    const luis = await como("luis");

    for (const destino of ["registrada", "aprobada", "asignada", "resuelta", "cancelada"]) {
        const respuesta = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: destino, comentario: "Intento de retroceso", resolucion: "Resolución de prueba" });
        assert.equal(respuesta.status, 409, destino);
    }
    assert.equal((await cliente.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso", comentario: "Quiero reabrir" })).status, 403);
    assert.equal((await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso", comentario: "Quiero reabrir" })).status, 403);

    const sinMotivo = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso" });
    assert.equal(sinMotivo.status, 422);

    const reabierta = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso", comentario: "El problema volvió a presentarse" });
    assert.equal(reabierta.status, 200);
    assert.equal(reabierta.body.estado, "en proceso");
    assert.equal(reabierta.body.cerrada_en, null);
    assert.equal(reabierta.body.resuelta_en, null);

    const historial = await coord.get(`/api/solicitudes/${solicitud.id}/historial`);
    const ultima = historial.body.at(-1);
    assert.equal(ultima.tipo, "reapertura");
    assert.equal(ultima.estado_anterior, "cerrada");
    assert.equal(ultima.comentario, "El problema volvió a presentarse");
    assert.equal(ultima.rol, "coordinador");
});

test("RN-04: la base de datos impide retroceder una solicitud cerrada", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "cerrada");
    await assert.rejects(
        pool.query("UPDATE solicitudes SET estado_id = (SELECT id FROM estados WHERE nombre = 'aprobada') WHERE id = $1", [solicitud.id]),
        /RN-04/
    );
});

test("el cliente no conforme devuelve una solicitud resuelta a en proceso con motivo", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "resuelta");
    const cliente = await como("cg");
    const sinMotivo = await cliente.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso" });
    assert.equal(sinMotivo.status, 422);
    const devuelta = await cliente.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso", comentario: "El equipo sigue fallando" });
    assert.equal(devuelta.status, 200);
    assert.equal(devuelta.body.estado, "en proceso");
    assert.equal(devuelta.body.resuelta_en, null);
});

test("RN-07: el historial es inalterable también a nivel de base de datos", async () => {
    const solicitud = await registrar("cg");
    await assert.rejects(pool.query("UPDATE historial_estados SET comentario = 'alterado' WHERE solicitud_id = $1", [solicitud.id]), /inalterable/);
    await assert.rejects(pool.query("DELETE FROM historial_estados WHERE solicitud_id = $1", [solicitud.id]), /inalterable/);
    await assert.rejects(pool.query("TRUNCATE historial_estados"), /inalterable/);
    const { rows } = await pool.query("SELECT count(*)::int AS total FROM historial_estados WHERE solicitud_id = $1", [solicitud.id]);
    assert.equal(rows[0].total, 1);
});

test("RN-08: un cambio de estado fallido no deja historial ni notificaciones a medias", async () => {
    const solicitud = await registrar("cg");
    const antes = await pool.query("SELECT (SELECT count(*)::int FROM historial_estados) AS h, (SELECT count(*)::int FROM notificaciones) AS n");
    const coord = await como("coord");
    const fallida = await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "cerrada" });
    assert.equal(fallida.status, 409);
    const despues = await pool.query("SELECT (SELECT count(*)::int FROM historial_estados) AS h, (SELECT count(*)::int FROM notificaciones) AS n");
    assert.deepEqual(despues.rows[0], antes.rows[0]);
});

test("RN-08: dos cambios simultáneos sobre la misma solicitud producen exactamente un resultado", async () => {
    const solicitud = await registrar("cg");
    const coord = await como("coord");
    const intentos = await Promise.all(
        Array.from({ length: 5 }, () => coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" }))
    );
    const estados = intentos.map((respuesta) => respuesta.status).sort();
    assert.deepEqual(estados, [200, 409, 409, 409, 409]);
    const historial = await coord.get(`/api/solicitudes/${solicitud.id}/historial`);
    assert.equal(historial.body.filter((fila) => fila.estado_nuevo === "aprobada").length, 1);
});

test("los comentarios permiten al cliente responder una solicitud de información", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "en proceso");
    const luis = await como("luis");
    const cliente = await como("cg");

    const pedir = await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "pendiente de información", comentario: "¿Desde cuándo falla el tablero?" });
    assert.equal(pedir.status, 200);
    assert.equal(pedir.body.estado, "pendiente de información");

    const comentario = await cliente.post(`/api/solicitudes/${solicitud.id}/comentarios`).send({ texto: "Falla desde el lunes por la mañana" });
    assert.equal(comentario.status, 201);
    assert.equal(comentario.body.rol, "cliente");
    assert.equal((await cliente.post(`/api/solicitudes/${solicitud.id}/comentarios`).send({ texto: "x" })).status, 400);

    const lista = await luis.get(`/api/solicitudes/${solicitud.id}/comentarios`);
    assert.equal(lista.body.length, 1);
    const notificaciones = await luis.get("/api/notificaciones?leida=false&limit=50");
    assert.ok(notificaciones.body.datos.some((fila) => fila.tipo === "comentario" && fila.solicitud_id === solicitud.id));

    const reanudar = await luis.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "en proceso" });
    assert.equal(reanudar.status, 200);
});

test("no se comenta en solicitudes cerradas o canceladas", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "cerrada");
    const cliente = await como("cg");
    const respuesta = await cliente.post(`/api/solicitudes/${solicitud.id}/comentarios`).send({ texto: "Comentario tardío" });
    assert.equal(respuesta.status, 409);
    assert.equal(respuesta.body.error.codigo, "SOLICITUD_FINALIZADA");
});
