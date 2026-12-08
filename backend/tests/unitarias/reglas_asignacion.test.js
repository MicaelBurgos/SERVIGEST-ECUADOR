import test from "node:test";
import assert from "node:assert/strict";
import { evaluarAsignacion } from "../../src/services/reglas_asignacion.js";
import { puedeConsultar, esPersonalInterno } from "../../src/services/permisos_solicitud.js";

const tecnico = { id: 1, activo: true, disponible: true, especialidad_id: 1, carga_maxima: 3 };
const requisito = { tecnico, especialidadRequerida: 1, cargaActual: 1 };

test("RN-05: se acepta un técnico activo, disponible, con la especialidad y cupo", () => {
    assert.deepEqual(evaluarAsignacion(requisito), { ok: true });
});

test("RN-05: se rechaza una especialidad distinta a la de la categoría", () => {
    const resultado = evaluarAsignacion({ ...requisito, especialidadRequerida: 2 });
    assert.equal(resultado.ok, false);
    assert.equal(resultado.codigo, "ESPECIALIDAD_NO_COINCIDE");
    assert.equal(resultado.status, 422);
});

test("RN-05: se rechaza a un técnico no disponible", () => {
    const resultado = evaluarAsignacion({ ...requisito, tecnico: { ...tecnico, disponible: false } });
    assert.equal(resultado.codigo, "TECNICO_NO_DISPONIBLE");
});

test("RN-05: se rechaza a un técnico inactivo", () => {
    const resultado = evaluarAsignacion({ ...requisito, tecnico: { ...tecnico, activo: false } });
    assert.equal(resultado.codigo, "TECNICO_INACTIVO");
});

test("RN-05: se rechaza cuando alcanzó su carga máxima", () => {
    const resultado = evaluarAsignacion({ ...requisito, cargaActual: 3 });
    assert.equal(resultado.codigo, "CARGA_MAXIMA_ALCANZADA");
    assert.match(resultado.mensaje, /3/);
});

test("RN-05: con una unidad menos que el máximo todavía hay cupo", () => {
    assert.equal(evaluarAsignacion({ ...requisito, cargaActual: 2 }).ok, true);
});

test("RN-05: reasignar al mismo técnico es un conflicto", () => {
    const resultado = evaluarAsignacion({ ...requisito, tecnicoVigenteId: 1 });
    assert.equal(resultado.status, 409);
    assert.equal(resultado.codigo, "TECNICO_YA_ASIGNADO");
});

const solicitud = { cliente_id: 7, tecnico_id: 4 };

test("RN-03: un cliente solo consulta las solicitudes de su organización", () => {
    assert.equal(puedeConsultar({ rol: "cliente", cliente_id: 7 }, solicitud), true);
    assert.equal(puedeConsultar({ rol: "cliente", cliente_id: 8 }, solicitud), false);
});

test("RN-02: un técnico solo accede a las solicitudes asignadas a su cargo", () => {
    assert.equal(puedeConsultar({ rol: "tecnico", tecnico_id: 4 }, solicitud), true);
    assert.equal(puedeConsultar({ rol: "tecnico", tecnico_id: 5 }, solicitud), false);
    assert.equal(puedeConsultar({ rol: "tecnico", tecnico_id: 4 }, { ...solicitud, tecnico_id: null }), false);
});

test("el personal interno consulta todas las solicitudes", () => {
    assert.equal(puedeConsultar({ rol: "coordinador" }, solicitud), true);
    assert.equal(puedeConsultar({ rol: "administrador" }, solicitud), true);
    assert.equal(esPersonalInterno({ rol: "cliente" }), false);
    assert.equal(esPersonalInterno({ rol: "coordinador" }), true);
});
