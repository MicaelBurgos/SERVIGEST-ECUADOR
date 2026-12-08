import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, ampliarCapacidad, como, anonimo, IDS, PNG_MINIMO } from "../ayudas.js";

before(async () => {
    await prepararBase();
    await ampliarCapacidad(IDS.tecnico.ana);
    await ampliarCapacidad(IDS.tecnico.luis);
});
after(cerrarConexiones);

test("flujo 1: registro, aprobación, asignación, atención, resolución y cierre con trazabilidad completa", async () => {
    const cliente = await como("cg");
    const coord = await como("coord");
    const ana = await como("ana");

    const creada = await cliente.post("/api/solicitudes").send({
        categoria_id: IDS.categoria.wifi,
        prioridad_id: IDS.prioridad.alta,
        sede_id: IDS.sede.cgMatriz,
        descripcion: "La red inalámbrica del segundo piso no tiene cobertura desde la mañana",
        equipo_afectado: "Access point piso 2",
    });
    assert.equal(creada.status, 201);
    assert.match(creada.body.codigo, /^SOL-\d{4}-\d{4}$/);
    assert.equal(creada.body.estado, "registrada");
    assert.equal(creada.body.plazo.estado, "en_plazo");
    const id = creada.body.id;

    const adjunto = await cliente.post(`/api/solicitudes/${id}/adjuntos`).attach("archivo", PNG_MINIMO, { filename: "cobertura.png", contentType: "image/png" });
    assert.equal(adjunto.status, 201);

    const salto = await coord.post(`/api/solicitudes/${id}/asignaciones`).send({ tecnico_id: IDS.tecnico.ana, justificacion: "Intento sin aprobar" });
    assert.ok([409, 422].includes(salto.status));

    assert.equal((await coord.patch(`/api/solicitudes/${id}/estado`).send({ estado: "aprobada" })).status, 200);

    const elegibles = await coord.get(`/api/solicitudes/${id}/tecnicos-elegibles`);
    assert.equal(elegibles.status, 200);
    assert.ok(elegibles.body.some((fila) => fila.id === IDS.tecnico.ana));

    const asignada = await coord.post(`/api/solicitudes/${id}/asignaciones`).send({ tecnico_id: IDS.tecnico.ana, justificacion: "Especialista en redes inalámbricas" });
    assert.equal(asignada.status, 201);
    assert.equal((await coord.get(`/api/solicitudes/${id}`)).body.estado, "asignada");

    const sinPermiso = await cliente.patch(`/api/solicitudes/${id}/estado`).send({ estado: "en proceso" });
    assert.equal(sinPermiso.status, 403);

    assert.equal((await ana.patch(`/api/solicitudes/${id}/estado`).send({ estado: "en proceso" })).status, 200);
    assert.equal((await ana.post(`/api/solicitudes/${id}/comentarios`).send({ texto: "Se detectó un switch PoE sin energía" })).status, 201);

    const sinResolucion = await ana.patch(`/api/solicitudes/${id}/estado`).send({ estado: "resuelta" });
    assert.equal(sinResolucion.status, 422);

    const resuelta = await ana.patch(`/api/solicitudes/${id}/estado`).send({ estado: "resuelta", resolucion: "Se reinició el switch PoE y se actualizó el firmware" });
    assert.equal(resuelta.status, 200);
    assert.equal(resuelta.body.plazo.estado, "cumplido");

    const cerrada = await cliente.patch(`/api/solicitudes/${id}/estado`).send({ estado: "cerrada" });
    assert.equal(cerrada.status, 200);

    const historial = await cliente.get(`/api/solicitudes/${id}/historial`);
    const secuencia = historial.body.map((fila) => fila.estado_nuevo ?? fila.estado);
    assert.deepEqual(secuencia, ["registrada", "aprobada", "asignada", "en proceso", "resuelta", "cerrada"]);
    assert.ok(historial.body.every((fila) => fila.usuario && fila.fecha));

    const detalle = await cliente.get(`/api/solicitudes/${id}`);
    assert.equal(detalle.body.estado, "cerrada");
    assert.equal(detalle.body.resolucion, "Se reinició el switch PoE y se actualizó el firmware");
    assert.equal(detalle.body.tecnico_id, IDS.tecnico.ana);

    const posterior = await ana.patch(`/api/solicitudes/${id}/estado`).send({ estado: "en proceso" });
    assert.equal(posterior.status, 403);
});

test("flujo 2: el cliente consulta y da seguimiento, el técnico pide información y el cliente reabre", async () => {
    const cliente = await como("sa");
    const coord = await como("coord");
    const luis = await como("luis");

    const creada = await cliente.post("/api/solicitudes").send({
        categoria_id: IDS.categoria.electrico,
        prioridad_id: IDS.prioridad.critica,
        sede_id: IDS.sede.saCampus,
        descripcion: "Se va la energía en el laboratorio cada vez que se enciende el aire acondicionado",
    });
    const id = creada.body.id;
    await coord.patch(`/api/solicitudes/${id}/estado`).send({ estado: "aprobada" });
    await coord.post(`/api/solicitudes/${id}/asignaciones`).send({ tecnico_id: IDS.tecnico.luis, justificacion: "Disponible y con la especialidad eléctrica" });

    await luis.patch(`/api/solicitudes/${id}/estado`).send({ estado: "en proceso" });
    const pedido = await luis.patch(`/api/solicitudes/${id}/estado`).send({ estado: "pendiente de información", comentario: "¿El breaker salta o se apaga todo el piso?" });
    assert.equal(pedido.status, 200);

    const consulta = await cliente.get(`/api/solicitudes/${id}`);
    assert.equal(consulta.body.estado, "pendiente de información");
    const avisos = await cliente.get("/api/notificaciones?leida=false&limit=50");
    assert.ok(avisos.body.datos.some((fila) => fila.solicitud_id === id && fila.tipo === "solicitud_informacion"));

    assert.equal((await cliente.post(`/api/solicitudes/${id}/comentarios`).send({ texto: "Salta el breaker general del laboratorio" })).status, 201);
    assert.equal((await luis.patch(`/api/solicitudes/${id}/estado`).send({ estado: "en proceso" })).status, 200);
    await luis.patch(`/api/solicitudes/${id}/estado`).send({ estado: "resuelta", resolucion: "Se separó el circuito del aire en un breaker dedicado" });

    const sinComentario = await cliente.patch(`/api/solicitudes/${id}/estado`).send({ estado: "en proceso" });
    assert.equal(sinComentario.status, 422);
    const reabierta = await cliente.patch(`/api/solicitudes/${id}/estado`).send({ estado: "en proceso", comentario: "Volvió a fallar esta mañana" });
    assert.equal(reabierta.status, 200);

    await luis.patch(`/api/solicitudes/${id}/estado`).send({ estado: "resuelta", resolucion: "Se reemplazó el breaker dedicado por uno de mayor capacidad" });
    assert.equal((await cliente.patch(`/api/solicitudes/${id}/estado`).send({ estado: "cerrada" })).status, 200);

    const historial = (await cliente.get(`/api/solicitudes/${id}/historial`)).body;
    assert.equal(historial.length, 10);
    const comentarios = await cliente.get(`/api/solicitudes/${id}/comentarios`);
    assert.equal(comentarios.body.length, 1);

    const ajeno = await (await como("cd")).get(`/api/solicitudes/${id}`);
    assert.equal(ajeno.status, 403);
});

test("flujo 3: sesión completa con cierre, revocación del token y recuperación de contraseña", async () => {
    const api = anonimo();
    const login = await api.post("/api/auth/login").send({ email: "ana@servigest.ec", password: "Servigest2026*" });
    assert.equal(login.status, 200);
    const token = login.body.token;
    const perfil = await api.get("/api/auth/perfil").set("Authorization", `Bearer ${token}`);
    assert.equal(perfil.status, 200);
    assert.equal((await api.post("/api/auth/logout").set("Authorization", `Bearer ${token}`)).status, 204);
    assert.equal((await api.get("/api/auth/perfil").set("Authorization", `Bearer ${token}`)).status, 401);

    const olvido = await api.post("/api/auth/recuperar").send({ email: "ana@servigest.ec" });
    assert.equal(olvido.status, 200);
    assert.ok(olvido.body.token_recuperacion);
    const nueva = "NuevaClave2026*";
    const restablecer = await api.post("/api/auth/restablecer").send({ token: olvido.body.token_recuperacion, password_nueva: nueva });
    assert.equal(restablecer.status, 200);
    assert.equal((await api.post("/api/auth/login").send({ email: "ana@servigest.ec", password: "Servigest2026*" })).status, 401);
    assert.equal((await api.post("/api/auth/login").send({ email: "ana@servigest.ec", password: nueva })).status, 200);
    const reuso = await api.post("/api/auth/restablecer").send({ token: olvido.body.token_recuperacion, password_nueva: "OtraClave2026*" });
    assert.equal(reuso.status, 400);
});
