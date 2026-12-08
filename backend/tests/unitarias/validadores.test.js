import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../../src/errors/ApiError.js";
import {
    validarId,
    password,
    ruc,
    email,
    texto,
    entero,
    leerPaginacion,
    leerFechaConsulta,
    cerrar,
} from "../../src/validators/comunes.js";
import { validarSolicitudNueva, validarCambioEstado } from "../../src/validators/validator_solicitudes.js";
import { validarFiltrosDashboard } from "../../src/validators/validator_dashboard.js";
import { generarHash, compararClave, firmarToken, firmarTicketStream, verificarToken, resumir } from "../../src/utils/seguridad.js";

function codigoDeError(funcion) {
    try {
        funcion();
    } catch (error) {
        assert.ok(error instanceof ApiError);
        return error;
    }
    assert.fail("Se esperaba un error");
}

test("validarId acepta enteros positivos y rechaza el resto", () => {
    assert.equal(validarId("15"), 15);
    for (const valor of ["0", "-3", "abc", "1.5", "99999999999", "1; DROP TABLE"]) {
        assert.equal(codigoDeError(() => validarId(valor)).status, 400);
    }
});

test("la contraseña exige longitud, mayúscula, minúscula y número", () => {
    const errores = [];
    assert.equal(password("Servigest2026*", "password", errores), "Servigest2026*");
    assert.equal(errores.length, 0);
    for (const clave of ["corta1A", "sinmayuscula1", "SINMINUSCULA1", "SinNumeroAqui", ""]) {
        const lista = [];
        assert.equal(password(clave, "password", lista), undefined);
        assert.equal(lista.length, 1, clave);
    }
});

test("el RUC debe tener exactamente 13 dígitos", () => {
    const errores = [];
    assert.equal(ruc("0991234567001", "ruc", errores), "0991234567001");
    assert.equal(ruc("12345", "ruc", errores), undefined);
    assert.equal(ruc("09912345670AB", "ruc", errores), undefined);
    assert.equal(errores.length, 2);
});

test("el correo se valida y se normaliza a minúsculas", () => {
    const errores = [];
    assert.equal(email("  Admin@ServiGest.EC ", "email", errores), "admin@servigest.ec");
    assert.equal(email("sin-arroba", "email", errores), undefined);
    assert.equal(email("a@b", "email", errores), undefined);
    assert.equal(errores.length, 2);
});

test("texto recorta espacios y respeta mínimo y máximo", () => {
    const errores = [];
    assert.equal(texto("  hola mundo  ", "campo", errores, { minimo: 3, maximo: 20 }), "hola mundo");
    assert.equal(texto("ab", "campo", errores, { minimo: 3 }), undefined);
    assert.equal(texto("x".repeat(30), "campo", errores, { maximo: 20 }), undefined);
    assert.equal(texto(42, "campo", errores), undefined);
    assert.equal(texto(undefined, "campo", errores, { opcional: true }), undefined);
    assert.equal(errores.length, 3);
});

test("entero rechaza decimales, cadenas y valores fuera de rango", () => {
    const errores = [];
    assert.equal(entero(5, "n", errores, { minimo: 1, maximo: 10 }), 5);
    assert.equal(entero(5.5, "n", errores), undefined);
    assert.equal(entero("5", "n", errores), undefined);
    assert.equal(entero(11, "n", errores, { maximo: 10 }), undefined);
    assert.equal(errores.length, 3);
});

test("cerrar lanza un 400 con el detalle de todos los campos inválidos", () => {
    const error = codigoDeError(() => cerrar([{ campo: "a", mensaje: "mal" }, { campo: "b", mensaje: "mal" }]));
    assert.equal(error.status, 400);
    assert.equal(error.codigo, "VALIDACION");
    assert.equal(error.detalles.length, 2);
});

test("la paginación usa valores por defecto y limita el tamaño de página", () => {
    assert.deepEqual(leerPaginacion({}), { page: 1, limit: 10 });
    assert.deepEqual(leerPaginacion({ page: "3", limit: "25" }), { page: 3, limit: 25 });
    assert.equal(codigoDeError(() => leerPaginacion({ limit: "500" })).status, 400);
    assert.equal(codigoDeError(() => leerPaginacion({ page: "0" })).status, 400);
    assert.equal(codigoDeError(() => leerPaginacion({ page: "x" })).status, 400);
});

test("las fechas de consulta se interpretan en la zona horaria de Guayaquil", () => {
    assert.equal(leerFechaConsulta("2026-12-01", "desde"), "2026-12-01T00:00:00.000-05:00");
    assert.equal(leerFechaConsulta("2026-12-01", "hasta", { finDeDia: true }), "2026-12-01T23:59:59.999-05:00");
    assert.equal(leerFechaConsulta(undefined, "desde"), undefined);
    assert.equal(codigoDeError(() => leerFechaConsulta("01/12/2026", "desde")).status, 400);
    assert.equal(codigoDeError(() => leerFechaConsulta("2026-13-45", "desde")).status, 400);
});

test("la solicitud nueva exige descripción de al menos 10 caracteres", () => {
    const error = codigoDeError(() => validarSolicitudNueva({ categoria_id: 1, prioridad_id: 1, sede_id: 1, descripcion: "corta" }));
    assert.equal(error.detalles[0].campo, "descripcion");
    const valida = validarSolicitudNueva({ categoria_id: 1, prioridad_id: 2, sede_id: 3, descripcion: "Una descripción suficiente" });
    assert.equal(valida.prioridadId, 2);
});

test("el cambio de estado solo acepta estados del catálogo", () => {
    assert.equal(codigoDeError(() => validarCambioEstado({ estado: "inventado" })).status, 400);
    assert.equal(validarCambioEstado({ estado: "aprobada" }).estado, "aprobada");
});

test("el dashboard usa los últimos 30 días y limita rangos excesivos", () => {
    const ahora = new Date("2026-12-05T12:00:00.000Z");
    const filtros = validarFiltrosDashboard({}, ahora);
    assert.equal(filtros.hasta, ahora.toISOString());
    assert.equal(new Date(filtros.desde).toISOString(), "2026-11-05T12:00:00.000Z");
    assert.equal(filtros.agrupar, "day");
    assert.equal(codigoDeError(() => validarFiltrosDashboard({ desde: "2026-12-10", hasta: "2026-12-01" }, ahora)).status, 400);
    assert.equal(codigoDeError(() => validarFiltrosDashboard({ desde: "2026-01-01", hasta: "2026-12-01" }, ahora)).status, 400);
    assert.equal(validarFiltrosDashboard({ desde: "2026-01-01", hasta: "2026-12-01", agrupar: "mes" }, ahora).agrupar, "month");
});

test("las contraseñas se guardan con hash y se comparan sin exponer el texto", async () => {
    const hash = await generarHash("Servigest2026*");
    assert.notEqual(hash, "Servigest2026*");
    assert.match(hash, /^\$2[aby]\$/);
    assert.equal(await compararClave("Servigest2026*", hash), true);
    assert.equal(await compararClave("otra", hash), false);
    assert.equal(await compararClave("lo que sea", undefined), false);
});

test("el token de sesión lleva el usuario y no sirve como ticket del canal", () => {
    const { token } = firmarToken({ id: 9, rol: "tecnico" });
    const carga = verificarToken(token);
    assert.equal(carga.sub, "9");
    assert.equal(carga.rol, "tecnico");
    assert.ok(carga.jti);
    const ticket = verificarToken(firmarTicketStream(9));
    assert.equal(ticket.uso, "stream");
    assert.equal(ticket.jti, undefined);
});

test("un token alterado no se verifica", () => {
    const { token } = firmarToken({ id: 1, rol: "administrador" });
    const alterado = `${token.slice(0, -4)}AAAA`;
    assert.throws(() => verificarToken(alterado));
});

test("resumir produce siempre el mismo hash para el mismo texto", () => {
    assert.equal(resumir("abc"), resumir("abc"));
    assert.notEqual(resumir("abc"), resumir("abd"));
    assert.equal(resumir("abc").length, 64);
});
