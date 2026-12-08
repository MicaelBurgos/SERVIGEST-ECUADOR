import { describe, expect, it } from "vitest";
import { erroresDeApi, hayErrores, validarEmail, validarEntero, validarPassword, validarRuc, validarSeleccion, validarTelefono, validarTexto } from "../utils/validaciones.js";

describe("validaciones de formularios", () => {
    it("valida el correo", () => {
        expect(validarEmail("")).toMatch(/obligatorio/);
        expect(validarEmail("sin-arroba")).toMatch(/válido/);
        expect(validarEmail("ana@servigest.ec")).toBe("");
    });

    it("exige contraseñas de 8 caracteres con letras y números", () => {
        expect(validarPassword("")).toMatch(/obligatoria/);
        expect(validarPassword("abc123")).toMatch(/8 caracteres/);
        expect(validarPassword("sololetras")).toMatch(/letras y números/);
        expect(validarPassword("12345678")).toMatch(/letras y números/);
        expect(validarPassword("Servigest2026")).toBe("");
    });

    it("valida longitud de textos", () => {
        expect(validarTexto("  ", { etiqueta: "El nombre" })).toBe("El nombre es obligatorio");
        expect(validarTexto("ab", { etiqueta: "El nombre", minimo: 3 })).toMatch(/al menos 3/);
        expect(validarTexto("a".repeat(11), { maximo: 10 })).toMatch(/superar 10/);
        expect(validarTexto("Valor correcto", { minimo: 3, maximo: 50 })).toBe("");
    });

    it("valida enteros dentro de un rango", () => {
        expect(validarEntero("")).toMatch(/obligatorio/);
        expect(validarEntero("2.5")).toMatch(/entero/);
        expect(validarEntero("0", { minimo: 1, maximo: 50 })).toMatch(/entre 1 y 50/);
        expect(validarEntero("51", { minimo: 1, maximo: 50 })).toMatch(/entre 1 y 50/);
        expect(validarEntero("10", { minimo: 1, maximo: 50 })).toBe("");
    });

    it("valida el RUC ecuatoriano de 13 dígitos terminado en 001", () => {
        expect(validarRuc("")).toMatch(/obligatorio/);
        expect(validarRuc("123")).toMatch(/13 dígitos/);
        expect(validarRuc("0991234567002")).toMatch(/001/);
        expect(validarRuc("0991234567001")).toBe("");
    });

    it("valida selección y teléfono opcional", () => {
        expect(validarSeleccion("", "Seleccione la sede")).toBe("Seleccione la sede");
        expect(validarSeleccion("3")).toBe("");
        expect(validarTelefono("")).toBe("");
        expect(validarTelefono("abc")).toMatch(/teléfono/);
        expect(validarTelefono("042345678")).toBe("");
    });

    it("detecta errores y traduce los detalles de la API", () => {
        expect(hayErrores({ a: "", b: "" })).toBe(false);
        expect(hayErrores({ a: "", b: "mal" })).toBe(true);
        expect(erroresDeApi({ detalles: [{ campo: "email", mensaje: "Duplicado" }, { campo: "email", mensaje: "otro" }] })).toEqual({ email: "Duplicado" });
        expect(erroresDeApi(null)).toEqual({});
    });
});
