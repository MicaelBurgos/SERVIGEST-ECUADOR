import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, como, registrar, IDS, PASSWORD } from "../ayudas.js";

before(prepararBase);
after(cerrarConexiones);

test("solo el administrador gestiona usuarios", async () => {
    for (const rol of ["coord", "luis", "cg"]) {
        const api = await como(rol);
        assert.equal((await api.get("/api/usuarios")).status, 403, rol);
        assert.equal((await api.post("/api/usuarios").send({})).status, 403, rol);
    }
    const admin = await como("admin");
    const lista = await admin.get("/api/usuarios?limit=5");
    assert.equal(lista.status, 200);
    assert.equal(lista.body.datos.length, 5);
    assert.equal(lista.body.paginacion.total, 10);
    assert.equal(lista.body.datos.some((usuario) => "password_hash" in usuario), false);
});

test("el listado de usuarios filtra por rol y búsqueda", async () => {
    const admin = await como("admin");
    const tecnicos = await admin.get("/api/usuarios?rol=tecnico");
    assert.equal(tecnicos.body.paginacion.total, 5);
    const busqueda = await admin.get("/api/usuarios?q=clinica");
    assert.equal(busqueda.body.datos.length, 1);
    const invalido = await admin.get("/api/usuarios?rol=gerente");
    assert.equal(invalido.status, 400);
});

test("crear un usuario valida duplicidad de correo y política de contraseña", async () => {
    const admin = await como("admin");
    const cuerpo = { nombre: "Nuevo Coordinador", email: "nuevo.coord@servigest.ec", password: PASSWORD, rol: "coordinador" };
    const creado = await admin.post("/api/usuarios").send(cuerpo);
    assert.equal(creado.status, 201);
    assert.match(creado.headers.location, /^\/api\/usuarios\/\d+$/);
    const duplicado = await admin.post("/api/usuarios").send(cuerpo);
    assert.equal(duplicado.status, 409);
    assert.match(duplicado.body.error.mensaje, /correo/);
    const debil = await admin.post("/api/usuarios").send({ ...cuerpo, email: "otro@servigest.ec", password: "123" });
    assert.equal(debil.status, 400);
    const rolInvalido = await admin.post("/api/usuarios").send({ ...cuerpo, email: "otro@servigest.ec", rol: "cliente" });
    assert.equal(rolInvalido.status, 400);
});

test("el administrador no puede desactivarse ni eliminarse a sí mismo", async () => {
    const admin = await como("admin");
    const perfil = await admin.get("/api/auth/perfil");
    const desactivar = await admin.patch(`/api/usuarios/${perfil.body.id}`).send({ activo: false });
    assert.equal(desactivar.status, 409);
    const eliminar = await admin.delete(`/api/usuarios/${perfil.body.id}`);
    assert.equal(eliminar.status, 409);
});

test("no se puede dejar al sistema sin administradores activos", async () => {
    const admin = await como("admin");
    const segundo = await admin.post("/api/usuarios").send({ nombre: "Segundo Admin", email: "admin2@servigest.ec", password: PASSWORD, rol: "administrador" });
    const sesion2 = await (await import("../ayudas.js")).obtenerSesion("admin2@servigest.ec");
    const { conToken } = await import("../ayudas.js");
    const admin2 = conToken(sesion2.token);
    const perfil = await admin.get("/api/auth/perfil");
    const desactivarPrimero = await admin2.patch(`/api/usuarios/${perfil.body.id}`).send({ activo: false });
    assert.equal(desactivarPrimero.status, 200);
    const desactivarUltimo = await admin2.patch(`/api/usuarios/${segundo.body.id}`).send({ activo: false });
    assert.equal(desactivarUltimo.status, 409);
    await admin2.patch(`/api/usuarios/${perfil.body.id}`).send({ activo: true });
});

test("eliminar un usuario con historial se rechaza y uno sin registros se elimina", async () => {
    const admin = await como("admin");
    const lista = await admin.get("/api/usuarios?q=Carla");
    const coordinador = lista.body.datos[0];
    const conHistorial = await admin.delete(`/api/usuarios/${coordinador.id}`);
    assert.equal(conHistorial.status, 409);
    const nuevo = await admin.post("/api/usuarios").send({ nombre: "Sin Historial", email: "sinhistorial@servigest.ec", password: PASSWORD, rol: "coordinador" });
    assert.equal((await admin.delete(`/api/usuarios/${nuevo.body.id}`)).status, 204);
    assert.equal((await admin.get(`/api/usuarios/${nuevo.body.id}`)).status, 404);
});

test("el administrador restablece la contraseña de un usuario", async () => {
    const admin = await como("admin");
    const nuevo = await admin.post("/api/usuarios").send({ nombre: "Clave Admin", email: "claveadmin@servigest.ec", password: PASSWORD, rol: "coordinador" });
    const debil = await admin.post(`/api/usuarios/${nuevo.body.id}/password`).send({ password: "abc" });
    assert.equal(debil.status, 400);
    const bueno = await admin.post(`/api/usuarios/${nuevo.body.id}/password`).send({ password: "ClaveNueva2027" });
    assert.equal(bueno.status, 204);
    assert.equal((await admin.post("/api/usuarios/99999/password").send({ password: "ClaveNueva2027" })).status, 404);
});

test("registrar un cliente crea su usuario y su sede principal", async () => {
    const admin = await como("admin");
    const cuerpo = {
        razon_social: "Hotel Malecón S.A.",
        ruc: "0990011223001",
        telefono: "042111222",
        email: "contacto@hotelmalecon.ec",
        password: PASSWORD,
        sede_principal: { nombre: "Hotel Principal", direccion: "Malecón 2000, Guayaquil" },
    };
    const creado = await admin.post("/api/clientes").send(cuerpo);
    assert.equal(creado.status, 201);
    assert.equal(creado.body.sedes, 1);
    const sedes = await admin.get(`/api/clientes/${creado.body.id}/sedes`);
    assert.equal(sedes.body[0].nombre, "Hotel Principal");
    const login = await (await import("../ayudas.js")).anonimo().post("/api/auth/login").send({ email: cuerpo.email, password: PASSWORD });
    assert.equal(login.body.usuario.rol, "cliente");
    assert.equal(login.body.usuario.cliente_id, creado.body.id);
});

test("el cliente valida RUC, duplicidad y datos obligatorios", async () => {
    const admin = await como("admin");
    const base = { razon_social: "Empresa Prueba", ruc: "0995555555001", email: "empresa@prueba.ec", password: PASSWORD };
    assert.equal((await admin.post("/api/clientes").send({ ...base, ruc: "123" })).status, 400);
    assert.equal((await admin.post("/api/clientes").send({ ...base, telefono: "abc" })).status, 400);
    assert.equal((await admin.post("/api/clientes").send({})).status, 400);
    const ok = await admin.post("/api/clientes").send(base);
    assert.equal(ok.status, 201);
    const rucRepetido = await admin.post("/api/clientes").send({ ...base, email: "otro@prueba.ec" });
    assert.equal(rucRepetido.status, 409);
    assert.match(rucRepetido.body.error.mensaje, /RUC/);
    const correoRepetido = await admin.post("/api/clientes").send({ ...base, ruc: "0995555555002" });
    assert.equal(correoRepetido.status, 409);
});

test("no se puede eliminar un cliente con solicitudes ni desactivar uno con solicitudes abiertas", async () => {
    const admin = await como("admin");
    const eliminar = await admin.delete(`/api/clientes/${IDS.cliente.cg}`);
    assert.equal(eliminar.status, 409);
    assert.equal(eliminar.body.error.codigo, "CLIENTE_CON_SOLICITUDES");
    const desactivar = await admin.put(`/api/clientes/${IDS.cliente.cg}`).send({ activo: false });
    assert.equal(desactivar.status, 409);
});

test("un cliente sin solicitudes se desactiva, se reactiva y se elimina", async () => {
    const admin = await como("admin");
    const creado = await admin.post("/api/clientes").send({ razon_social: "Vacío S.A.", ruc: "0994444444001", email: "vacio@empresa.ec", password: PASSWORD });
    const desactivado = await admin.put(`/api/clientes/${creado.body.id}`).send({ activo: false });
    assert.equal(desactivado.body.activo, false);
    const intento = await (await import("../ayudas.js")).anonimo().post("/api/auth/login").send({ email: "vacio@empresa.ec", password: PASSWORD });
    assert.equal(intento.status, 403);
    await admin.put(`/api/clientes/${creado.body.id}`).send({ activo: true, telefono: "042000111" });
    assert.equal((await admin.delete(`/api/clientes/${creado.body.id}`)).status, 204);
    assert.equal((await admin.get(`/api/clientes/${creado.body.id}`)).status, 404);
});

test("las sedes se crean, actualizan y se protegen cuando tienen solicitudes", async () => {
    const admin = await como("admin");
    const nueva = await admin.post(`/api/clientes/${IDS.cliente.sa}/sedes`).send({ nombre: "Sede Deportiva", direccion: "Av. del Bombero km 5" });
    assert.equal(nueva.status, 201);
    const repetida = await admin.post(`/api/clientes/${IDS.cliente.sa}/sedes`).send({ nombre: "Sede Deportiva", direccion: "Otra dirección 123" });
    assert.equal(repetida.status, 409);
    const cambio = await admin.put(`/api/clientes/${IDS.cliente.sa}/sedes/${nueva.body.id}`).send({ direccion: "Av. del Bombero km 6" });
    assert.equal(cambio.body.direccion, "Av. del Bombero km 6");
    const ajena = await admin.put(`/api/clientes/${IDS.cliente.cg}/sedes/${nueva.body.id}`).send({ nombre: "Robada" });
    assert.equal(ajena.status, 404);
    assert.equal((await admin.delete(`/api/clientes/${IDS.cliente.sa}/sedes/${nueva.body.id}`)).status, 204);
    const conSolicitudes = await admin.delete(`/api/clientes/${IDS.cliente.sa}/sedes/${IDS.sede.saCampus}`);
    assert.equal(conSolicitudes.status, 409);
});

test("el cliente solo consulta las sedes de su propia organización", async () => {
    const cliente = await como("cg");
    assert.equal((await cliente.get(`/api/clientes/${IDS.cliente.cg}/sedes`)).status, 200);
    assert.equal((await cliente.get(`/api/clientes/${IDS.cliente.sa}/sedes`)).status, 403);
    assert.equal((await cliente.get("/api/clientes")).status, 403);
    assert.equal((await cliente.post(`/api/clientes/${IDS.cliente.cg}/sedes`).send({ nombre: "Mi sede", direccion: "Calle falsa 123" })).status, 403);
    const tecnico = await como("luis");
    assert.equal((await tecnico.get(`/api/clientes/${IDS.cliente.cg}/sedes`)).status, 403);
});

test("el coordinador consulta clientes y técnicos pero no los modifica", async () => {
    const coord = await como("coord");
    assert.equal((await coord.get("/api/clientes")).status, 200);
    assert.equal((await coord.get("/api/tecnicos")).status, 200);
    assert.equal((await coord.post("/api/clientes").send({})).status, 403);
    assert.equal((await coord.put(`/api/tecnicos/${IDS.tecnico.luis}`).send({ disponible: false })).status, 403);
});

test("el listado de técnicos informa la carga actual y filtra", async () => {
    const admin = await como("admin");
    const lista = await admin.get("/api/tecnicos");
    assert.equal(lista.body.paginacion.total, 5);
    const luis = lista.body.datos.find((tecnico) => tecnico.id === IDS.tecnico.luis);
    assert.equal(luis.carga_actual, 3);
    assert.equal(luis.carga_maxima, 5);
    const redes = await admin.get("/api/tecnicos?especialidad_id=2");
    assert.equal(redes.body.paginacion.total, 2);
    assert.equal((await admin.get("/api/tecnicos?disponible=quizas")).status, 400);
});

test("registrar un técnico valida la especialidad y usa la carga por defecto", async () => {
    const admin = await como("admin");
    const base = { nombre: "Sofía Andrade", email: "sofia@servigest.ec", password: PASSWORD, especialidad_id: 2 };
    const creado = await admin.post("/api/tecnicos").send(base);
    assert.equal(creado.status, 201);
    assert.equal(creado.body.carga_maxima, 5);
    assert.equal(creado.body.carga_actual, 0);
    const inexistente = await admin.post("/api/tecnicos").send({ ...base, email: "x@servigest.ec", especialidad_id: 999 });
    assert.equal(inexistente.status, 422);
    const duplicado = await admin.post("/api/tecnicos").send(base);
    assert.equal(duplicado.status, 409);
    const cargaInvalida = await admin.post("/api/tecnicos").send({ ...base, email: "y@servigest.ec", carga_maxima: 0 });
    assert.equal(cargaInvalida.status, 400);
});

test("un técnico con solicitudes en curso no se desactiva, ni cambia de especialidad, ni baja su carga máxima por debajo de la actual", async () => {
    const admin = await como("admin");
    const desactivar = await admin.put(`/api/tecnicos/${IDS.tecnico.luis}`).send({ activo: false });
    assert.equal(desactivar.status, 409);
    assert.equal(desactivar.body.error.codigo, "TECNICO_CON_CARGA");
    const especialidad = await admin.put(`/api/tecnicos/${IDS.tecnico.luis}`).send({ especialidad_id: 2 });
    assert.equal(especialidad.status, 409);
    const carga = await admin.put(`/api/tecnicos/${IDS.tecnico.luis}`).send({ carga_maxima: 2 });
    assert.equal(carga.status, 422);
    const permitido = await admin.put(`/api/tecnicos/${IDS.tecnico.luis}`).send({ carga_maxima: 6, disponible: true });
    assert.equal(permitido.body.carga_maxima, 6);
    const usuario = await admin.patch(`/api/usuarios/${(await admin.get(`/api/tecnicos/${IDS.tecnico.luis}`)).body.usuario_id}`).send({ activo: false });
    assert.equal(usuario.status, 409);
});

test("un técnico con asignaciones registradas no se elimina pero uno nuevo sí", async () => {
    const admin = await como("admin");
    const conAsignaciones = await admin.delete(`/api/tecnicos/${IDS.tecnico.ana}`);
    assert.equal(conAsignaciones.status, 409);
    const nuevo = await admin.post("/api/tecnicos").send({ nombre: "Temporal Técnico", email: "tectmp@servigest.ec", password: PASSWORD, especialidad_id: 1 });
    assert.equal((await admin.delete(`/api/tecnicos/${nuevo.body.id}`)).status, 204);
    assert.equal((await admin.get(`/api/tecnicos/${nuevo.body.id}`)).status, 404);
});

test("un técnico sin solicitudes se desactiva y deja de ser elegible", async () => {
    const admin = await como("admin");
    const nuevo = await admin.post("/api/tecnicos").send({ nombre: "Inactivo Prueba", email: "inactivo@servigest.ec", password: PASSWORD, especialidad_id: 3 });
    const solicitud = await registrar("cg", { categoria_id: IDS.categoria.aire });
    const coord = await como("coord");
    await coord.patch(`/api/solicitudes/${solicitud.id}/estado`).send({ estado: "aprobada" });
    await admin.put(`/api/tecnicos/${nuevo.body.id}`).send({ activo: false });
    const elegibles = await coord.get(`/api/solicitudes/${solicitud.id}/tecnicos-elegibles`);
    assert.equal(elegibles.body.some((tecnico) => tecnico.id === nuevo.body.id), false);
    const asignar = await coord.post(`/api/solicitudes/${solicitud.id}/asignaciones`).send({ tecnico_id: nuevo.body.id, justificacion: "Intento con técnico inactivo" });
    assert.equal(asignar.status, 422);
    assert.equal(asignar.body.error.codigo, "TECNICO_INACTIVO");
});
