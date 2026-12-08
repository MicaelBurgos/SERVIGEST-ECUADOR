import test from "node:test";
import assert from "node:assert/strict";
import {
    NOMBRES_ESTADOS,
    existeTransicion,
    rolPuedeTransicionar,
    transicionesParaRol,
    esReapertura,
    exigeComentario,
    exigeResolucion,
    reingresaACarga,
    tipoDeNotificacion,
} from "../../src/services/maquina_estados.js";

test("RN-04: una solicitud cerrada solo puede volver a en proceso", () => {
    for (const destino of NOMBRES_ESTADOS.filter((estado) => estado !== "en proceso")) {
        assert.equal(existeTransicion("cerrada", destino), false, `cerrada -> ${destino}`);
    }
    assert.equal(existeTransicion("cerrada", "en proceso"), true);
});

test("RN-04: la reapertura solo la autorizan coordinador y administrador", () => {
    assert.equal(rolPuedeTransicionar("cerrada", "en proceso", "coordinador"), true);
    assert.equal(rolPuedeTransicionar("cerrada", "en proceso", "administrador"), true);
    assert.equal(rolPuedeTransicionar("cerrada", "en proceso", "tecnico"), false);
    assert.equal(rolPuedeTransicionar("cerrada", "en proceso", "cliente"), false);
    assert.equal(esReapertura("cerrada", "en proceso"), true);
    assert.equal(esReapertura("resuelta", "en proceso"), false);
});

test("una solicitud cancelada es un estado final sin salidas", () => {
    for (const destino of NOMBRES_ESTADOS) {
        assert.equal(existeTransicion("cancelada", destino), false);
    }
});

test("no se permite saltar etapas del ciclo de vida", () => {
    assert.equal(existeTransicion("registrada", "asignada"), false);
    assert.equal(existeTransicion("registrada", "resuelta"), false);
    assert.equal(existeTransicion("aprobada", "en proceso"), false);
    assert.equal(existeTransicion("asignada", "resuelta"), false);
    assert.equal(existeTransicion("en proceso", "cerrada"), false);
});

test("RN-02: solo el técnico avanza la atención y el cliente no", () => {
    assert.equal(rolPuedeTransicionar("en proceso", "resuelta", "tecnico"), true);
    assert.equal(rolPuedeTransicionar("en proceso", "resuelta", "cliente"), false);
    assert.equal(rolPuedeTransicionar("en proceso", "pendiente de información", "tecnico"), true);
    assert.equal(rolPuedeTransicionar("en proceso", "pendiente de información", "coordinador"), false);
});

test("el cliente solo cancela una solicitud registrada y cierra una resuelta", () => {
    assert.equal(rolPuedeTransicionar("registrada", "cancelada", "cliente"), true);
    assert.equal(rolPuedeTransicionar("aprobada", "cancelada", "cliente"), false);
    assert.equal(rolPuedeTransicionar("resuelta", "cerrada", "cliente"), true);
    assert.equal(rolPuedeTransicionar("registrada", "aprobada", "cliente"), false);
});

test("el administrador hereda las acciones del coordinador", () => {
    assert.equal(rolPuedeTransicionar("registrada", "aprobada", "administrador"), true);
    assert.equal(rolPuedeTransicionar("asignada", "cancelada", "administrador"), true);
});

test("el estado asignada nunca se ofrece como acción directa", () => {
    assert.deepEqual(transicionesParaRol("aprobada", "coordinador"), ["cancelada"]);
    assert.deepEqual(transicionesParaRol("registrada", "cliente"), ["cancelada"]);
    assert.deepEqual(transicionesParaRol("en proceso", "tecnico").sort(), ["pendiente de información", "resuelta"]);
});

test("RN-01: resolver exige resolución documentada", () => {
    assert.equal(exigeResolucion("resuelta"), true);
    assert.equal(exigeResolucion("en proceso"), false);
});

test("cancelar, pedir información y reabrir exigen comentario", () => {
    assert.equal(exigeComentario("registrada", "cancelada"), true);
    assert.equal(exigeComentario("en proceso", "pendiente de información"), true);
    assert.equal(exigeComentario("cerrada", "en proceso"), true);
    assert.equal(exigeComentario("resuelta", "en proceso"), true);
    assert.equal(exigeComentario("registrada", "aprobada"), false);
});

test("volver a en proceso desde resuelta o cerrada reingresa a la carga del técnico", () => {
    assert.equal(reingresaACarga("resuelta", "en proceso"), true);
    assert.equal(reingresaACarga("cerrada", "en proceso"), true);
    assert.equal(reingresaACarga("pendiente de información", "en proceso"), false);
});

test("cada transición se asocia con un tipo de notificación", () => {
    assert.equal(tipoDeNotificacion("registrada", "aprobada"), "aprobacion");
    assert.equal(tipoDeNotificacion("en proceso", "pendiente de información"), "solicitud_informacion");
    assert.equal(tipoDeNotificacion("resuelta", "cerrada"), "cierre");
    assert.equal(tipoDeNotificacion("cerrada", "en proceso"), "reapertura");
    assert.equal(tipoDeNotificacion("asignada", "en proceso"), "cambio_estado");
});
