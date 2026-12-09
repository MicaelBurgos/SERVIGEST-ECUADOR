import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, como, registrar, IDS } from "../ayudas.js";

before(prepararBase);
after(cerrarConexiones);

test("todos los roles consultan los catálogos pero solo el administrador los modifica", async () => {
    for (const rol of ["admin", "coord", "luis", "cg"]) {
        const api = await como(rol);
        for (const ruta of ["/api/especialidades", "/api/categorias", "/api/prioridades", "/api/estados"]) {
            assert.equal((await api.get(ruta)).status, 200, `${rol} ${ruta}`);
        }
    }
    for (const rol of ["coord", "luis", "cg"]) {
        const api = await como(rol);
        assert.equal((await api.post("/api/especialidades").send({ nombre: "Prohibida" })).status, 403, rol);
        assert.equal((await api.put("/api/prioridades/1").send({ plazo_horas: 1 })).status, 403, rol);
        assert.equal((await api.delete("/api/categorias/1")).status, 403, rol);
    }
});

test("los estados del ciclo de vida son los ocho exigidos", async () => {
    const api = await como("cg");
    const estados = await api.get("/api/estados");
    assert.deepEqual(
        estados.body.map((estado) => estado.nombre),
        ["registrada", "aprobada", "asignada", "en proceso", "pendiente de información", "resuelta", "cerrada", "cancelada"]
    );
    assert.deepEqual(estados.body.filter((estado) => estado.es_final).map((estado) => estado.nombre), ["cerrada", "cancelada"]);
});

test("especialidades: crear, duplicar, actualizar y consultar", async () => {
    const admin = await como("admin");
    const creada = await admin.post("/api/especialidades").send({ nombre: "Seguridad electrónica" });
    assert.equal(creada.status, 201);
    assert.equal(creada.body.activa, true);
    const duplicada = await admin.post("/api/especialidades").send({ nombre: "Seguridad electrónica" });
    assert.equal(duplicada.status, 409);
    assert.match(duplicada.body.error.mensaje, /especialidad/);
    const corta = await admin.post("/api/especialidades").send({ nombre: "ab" });
    assert.equal(corta.status, 400);
    const renombrada = await admin.put(`/api/especialidades/${creada.body.id}`).send({ nombre: "Seguridad y CCTV" });
    assert.equal(renombrada.body.nombre, "Seguridad y CCTV");
    assert.equal((await admin.put(`/api/especialidades/${creada.body.id}`).send({})).status, 400);
    assert.equal((await admin.get(`/api/especialidades/${creada.body.id}`)).body.nombre, "Seguridad y CCTV");
    assert.equal((await admin.get("/api/especialidades/9999")).status, 404);
    assert.equal((await admin.get("/api/especialidades/abc")).status, 400);
});

test("no se elimina ni desactiva una especialidad con categorías o técnicos asociados", async () => {
    const admin = await como("admin");
    const eliminar = await admin.delete(`/api/especialidades/${1}`);
    assert.equal(eliminar.status, 409);
    assert.equal(eliminar.body.error.codigo, "ESPECIALIDAD_EN_USO");
    const desactivar = await admin.put("/api/especialidades/1").send({ activa: false });
    assert.equal(desactivar.status, 409);
});

test("una especialidad sin uso se desactiva y deja de aceptarse en técnicos y categorías", async () => {
    const admin = await como("admin");
    const creada = await admin.post("/api/especialidades").send({ nombre: "Domótica" });
    await admin.put(`/api/especialidades/${creada.body.id}`).send({ activa: false });
    const categoria = await admin.post("/api/categorias").send({ nombre: "Automatización", especialidad_id: creada.body.id });
    assert.equal(categoria.status, 422);
    assert.equal(categoria.body.error.codigo, "ESPECIALIDAD_INACTIVA");
    const tecnico = await admin.post("/api/tecnicos").send({ nombre: "Técnico Domótica", email: "domotica@servigest.ec", password: "Servigest2026*", especialidad_id: creada.body.id });
    assert.equal(tecnico.status, 422);
    const activas = await admin.get("/api/especialidades?activa=true");
    assert.equal(activas.body.some((fila) => fila.id === creada.body.id), false);
    assert.equal((await admin.delete(`/api/especialidades/${creada.body.id}`)).status, 204);
});

test("categorías: crear con especialidad vigente, filtrar y proteger duplicados", async () => {
    const admin = await como("admin");
    const creada = await admin.post("/api/categorias").send({ nombre: "Instalación de cámaras", especialidad_id: 2 });
    assert.equal(creada.status, 201);
    assert.equal(creada.body.especialidad, "Redes y telecomunicaciones");
    assert.equal((await admin.post("/api/categorias").send({ nombre: "Instalación de cámaras", especialidad_id: 2 })).status, 409);
    assert.equal((await admin.post("/api/categorias").send({ nombre: "Sin especialidad" })).status, 400);
    assert.equal((await admin.post("/api/categorias").send({ nombre: "Especialidad falsa", especialidad_id: 999 })).status, 422);
    const filtradas = await admin.get("/api/categorias?especialidad_id=2");
    assert.equal(filtradas.body.every((fila) => fila.especialidad_id === 2), true);
    assert.equal(filtradas.body.length, 3);
});

test("una categoría con solicitudes no se elimina y una desactivada no admite solicitudes nuevas", async () => {
    const admin = await como("admin");
    const eliminar = await admin.delete(`/api/categorias/${IDS.categoria.electrico}`);
    assert.equal(eliminar.status, 409);
    assert.equal(eliminar.body.error.codigo, "CATEGORIA_EN_USO");

    await admin.put(`/api/categorias/${IDS.categoria.wifi}`).send({ activa: false });
    const cliente = await como("cg");
    const intento = await cliente.post("/api/solicitudes").send({
        categoria_id: IDS.categoria.wifi,
        prioridad_id: IDS.prioridad.media,
        sede_id: IDS.sede.cgMatriz,
        descripcion: "Solicitud sobre una categoría desactivada",
    });
    assert.equal(intento.status, 422);
    assert.equal(intento.body.error.codigo, "CATEGORIA_INACTIVA");
    await admin.put(`/api/categorias/${IDS.categoria.wifi}`).send({ activa: true });
});

test("una categoría recién creada sin uso se elimina", async () => {
    const admin = await como("admin");
    const creada = await admin.post("/api/categorias").send({ nombre: "Categoría temporal", especialidad_id: 1 });
    assert.equal((await admin.delete(`/api/categorias/${creada.body.id}`)).status, 204);
});

test("prioridades: el plazo parametrizado cambia la fecha límite de solicitudes nuevas", async () => {
    const admin = await como("admin");
    const creada = await admin.post("/api/prioridades").send({ nombre: "urgente", plazo_horas: 4 });
    assert.equal(creada.status, 201);
    assert.equal((await admin.post("/api/prioridades").send({ nombre: "urgente", plazo_horas: 4 })).status, 409);
    assert.equal((await admin.post("/api/prioridades").send({ nombre: "mala", plazo_horas: 0 })).status, 400);
    assert.equal((await admin.post("/api/prioridades").send({ nombre: "mala", plazo_horas: 2.5 })).status, 400);

    const solicitud = await registrar("cg", { prioridad_id: creada.body.id });
    const horas = (Date.parse(solicitud.fecha_limite) - Date.parse(solicitud.creada_en)) / 3600000;
    assert.ok(Math.abs(horas - 4) < 0.01, `se esperaban 4 horas y fueron ${horas}`);

    await admin.put(`/api/prioridades/${creada.body.id}`).send({ plazo_horas: 6 });
    const otra = await registrar("cg", { prioridad_id: creada.body.id });
    const horasNuevas = (Date.parse(otra.fecha_limite) - Date.parse(otra.creada_en)) / 3600000;
    assert.ok(Math.abs(horasNuevas - 6) < 0.01);
    const anterior = await (await como("cg")).get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(anterior.body.fecha_limite, solicitud.fecha_limite);
});

test("una prioridad en uso no se elimina y una desactivada no se acepta", async () => {
    const admin = await como("admin");
    const enUso = await admin.delete(`/api/prioridades/${IDS.prioridad.media}`);
    assert.equal(enUso.status, 409);
    const creada = await admin.post("/api/prioridades").send({ nombre: "temporal", plazo_horas: 100 });
    await admin.put(`/api/prioridades/${creada.body.id}`).send({ activa: false });
    const cliente = await como("cg");
    const intento = await cliente.post("/api/solicitudes").send({
        categoria_id: 1,
        prioridad_id: creada.body.id,
        sede_id: IDS.sede.cgMatriz,
        descripcion: "Solicitud con prioridad desactivada",
    });
    assert.equal(intento.status, 422);
    assert.equal(intento.body.error.codigo, "PRIORIDAD_INACTIVA");
    assert.equal((await admin.delete(`/api/prioridades/${creada.body.id}`)).status, 204);
});

test("parámetros operativos: se listan solo para personal interno y se validan al actualizar", async () => {
    const admin = await como("admin");
    const coord = await como("coord");
    assert.equal((await (await como("cg")).get("/api/parametros")).status, 403);
    const lista = await coord.get("/api/parametros");
    assert.equal(lista.status, 200);
    assert.ok(lista.body.some((parametro) => parametro.clave === "horas_alerta_vencimiento"));
    assert.equal((await coord.put("/api/parametros/horas_alerta_vencimiento").send({ valor: 3 })).status, 403);
    const cambio = await admin.put("/api/parametros/horas_alerta_vencimiento").send({ valor: 12 });
    assert.equal(cambio.body.valor, 12);
    assert.equal((await admin.put("/api/parametros/horas_alerta_vencimiento").send({ valor: 0 })).status, 400);
    assert.equal((await admin.put("/api/parametros/horas_alerta_vencimiento").send({ valor: "3" })).status, 400);
    assert.equal((await admin.put("/api/parametros/no_existe").send({ valor: 3 })).status, 404);
    assert.equal((await admin.put("/api/parametros/Clave%20Mala!").send({ valor: 3 })).status, 400);
    await admin.put("/api/parametros/horas_alerta_vencimiento").send({ valor: 6 });
});

test("cambiar el parámetro de alerta modifica qué solicitudes están próximas a vencer", async () => {
    const admin = await como("admin");
    const coord = await como("coord");
    const antes = await coord.get("/api/solicitudes?plazo=proxima_a_vencer&limit=50");
    await admin.put("/api/parametros/horas_alerta_vencimiento").send({ valor: 40 });
    const despues = await coord.get("/api/solicitudes?plazo=proxima_a_vencer&limit=50");
    assert.ok(despues.body.paginacion.total > antes.body.paginacion.total);
    await admin.put("/api/parametros/horas_alerta_vencimiento").send({ valor: 6 });
});
