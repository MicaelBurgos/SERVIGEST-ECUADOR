import test from "node:test";
import assert from "node:assert/strict";
import { calcularFechaLimite, clasificarPlazo, horasRestantes, describirPlazo } from "../../src/services/plazos.js";

const BASE = new Date("2026-12-01T10:00:00.000Z");
const hora = (cantidad) => new Date(BASE.getTime() + cantidad * 3600000);

test("RN-06: la fecha límite suma las horas de la prioridad al registro", () => {
    assert.equal(calcularFechaLimite(BASE, 8).toISOString(), "2026-12-01T18:00:00.000Z");
    assert.equal(calcularFechaLimite(BASE, 24).toISOString(), "2026-12-02T10:00:00.000Z");
    assert.equal(calcularFechaLimite(BASE, 72).toISOString(), "2026-12-04T10:00:00.000Z");
});

test("RN-06: una solicitud abierta dentro del plazo está en plazo", () => {
    const plazo = clasificarPlazo({ estado: "en proceso", fechaLimite: hora(24), resueltaEn: null, ahora: hora(2), horasAlerta: 6 });
    assert.equal(plazo, "en_plazo");
});

test("RN-06: se marca próxima a vencer dentro de la ventana de alerta", () => {
    const plazo = clasificarPlazo({ estado: "asignada", fechaLimite: hora(24), resueltaEn: null, ahora: hora(19), horasAlerta: 6 });
    assert.equal(plazo, "proxima_a_vencer");
});

test("RN-06: el límite exacto de la ventana cuenta como próxima a vencer", () => {
    const plazo = clasificarPlazo({ estado: "asignada", fechaLimite: hora(24), resueltaEn: null, ahora: hora(18), horasAlerta: 6 });
    assert.equal(plazo, "proxima_a_vencer");
});

test("RN-06: pasada la fecha límite sin resolver queda vencida", () => {
    const plazo = clasificarPlazo({ estado: "en proceso", fechaLimite: hora(24), resueltaEn: null, ahora: hora(25), horasAlerta: 6 });
    assert.equal(plazo, "vencida");
});

test("RN-06: el cumplimiento depende de cuándo se resolvió, no de cuándo se consulta", () => {
    const aTiempo = clasificarPlazo({ estado: "cerrada", fechaLimite: hora(24), resueltaEn: hora(20), ahora: hora(500), horasAlerta: 6 });
    const tarde = clasificarPlazo({ estado: "cerrada", fechaLimite: hora(24), resueltaEn: hora(30), ahora: hora(31), horasAlerta: 6 });
    const justo = clasificarPlazo({ estado: "resuelta", fechaLimite: hora(24), resueltaEn: hora(24), ahora: hora(40), horasAlerta: 6 });
    assert.equal(aTiempo, "cumplido");
    assert.equal(tarde, "incumplido");
    assert.equal(justo, "cumplido");
});

test("RN-06: las solicitudes canceladas no tienen plazo aplicable", () => {
    const plazo = clasificarPlazo({ estado: "cancelada", fechaLimite: hora(1), resueltaEn: null, ahora: hora(100), horasAlerta: 6 });
    assert.equal(plazo, "no_aplica");
});

test("las horas restantes pueden ser negativas cuando el plazo ya venció", () => {
    assert.equal(horasRestantes(hora(10), hora(4)), 6);
    assert.equal(horasRestantes(hora(10), hora(12)), -2);
});

test("describirPlazo no informa horas restantes si ya fue resuelta", () => {
    const descripcion = describirPlazo(
        { estado: "resuelta", fecha_limite: hora(24), resuelta_en: hora(10) },
        6,
        hora(12)
    );
    assert.equal(descripcion.estado, "cumplido");
    assert.equal(descripcion.horas_restantes, null);
});
