import { describe, expect, it } from "vitest";
import { capitalizar, fechaHora, restarDias, textoPlazo } from "../utils/formato.js";

describe("formato", () => {
    it("describe el plazo según su estado", () => {
        expect(textoPlazo({ estado: "en_plazo", horas_restantes: 10.5 })).toBe("Quedan 10.5 h");
        expect(textoPlazo({ estado: "proxima_a_vencer", horas_restantes: 2.8 })).toBe("Vence en 2.8 h");
        expect(textoPlazo({ estado: "vencida", horas_restantes: -152.2 })).toBe("Vencida hace 6 d");
        expect(textoPlazo({ estado: "cumplido" })).toBe("Cumplido");
        expect(textoPlazo(null)).toBe("—");
    });

    it("formatea fechas y maneja valores vacíos", () => {
        expect(fechaHora(null)).toBe("—");
        expect(fechaHora("no es fecha")).toBe("—");
        expect(fechaHora("2026-11-09T19:08:37.562Z")).toMatch(/2026/);
    });

    it("capitaliza y resta días", () => {
        expect(capitalizar("en proceso")).toBe("En proceso");
        expect(restarDias("2026-12-05", 30)).toBe("2026-11-05");
    });
});
