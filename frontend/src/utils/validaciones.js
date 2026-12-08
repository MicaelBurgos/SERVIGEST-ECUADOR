const PATRON_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validarEmail(valor) {
    const limpio = (valor ?? "").trim();
    if (!limpio) return "El correo es obligatorio";
    if (!PATRON_EMAIL.test(limpio)) return "Ingrese un correo válido";
    return "";
}

export function validarPassword(valor) {
    if (!valor) return "La contraseña es obligatoria";
    if (valor.length < 8) return "Debe tener al menos 8 caracteres";
    if (!/[A-Za-z]/.test(valor) || !/\d/.test(valor)) return "Debe combinar letras y números";
    return "";
}

export function validarTexto(valor, { etiqueta = "El campo", minimo = 1, maximo = 255 } = {}) {
    const limpio = (valor ?? "").trim();
    if (!limpio) return `${etiqueta} es obligatorio`;
    if (limpio.length < minimo) return `${etiqueta} debe tener al menos ${minimo} caracteres`;
    if (limpio.length > maximo) return `${etiqueta} no puede superar ${maximo} caracteres`;
    return "";
}

export function validarEntero(valor, { etiqueta = "El valor", minimo = 1, maximo = 100000 } = {}) {
    if (valor === "" || valor === null || valor === undefined) return `${etiqueta} es obligatorio`;
    const numero = Number(valor);
    if (!Number.isInteger(numero)) return `${etiqueta} debe ser un número entero`;
    if (numero < minimo || numero > maximo) return `${etiqueta} debe estar entre ${minimo} y ${maximo}`;
    return "";
}

export function validarSeleccion(valor, etiqueta = "Seleccione una opción") {
    return valor === "" || valor === null || valor === undefined ? etiqueta : "";
}

export function validarRuc(valor) {
    const limpio = (valor ?? "").trim();
    if (!limpio) return "El RUC es obligatorio";
    if (!/^\d{13}$/.test(limpio)) return "El RUC debe tener 13 dígitos";
    if (!limpio.endsWith("001")) return "El RUC debe terminar en 001";
    return "";
}

export function validarTelefono(valor) {
    const limpio = (valor ?? "").trim();
    if (!limpio) return "";
    if (!/^[0-9+\s-]{7,20}$/.test(limpio)) return "Ingrese un teléfono válido";
    return "";
}

export function hayErrores(errores) {
    return Object.values(errores).some(Boolean);
}

export function erroresDeApi(error) {
    const resultado = {};
    for (const detalle of error?.detalles ?? []) {
        if (detalle.campo && !resultado[detalle.campo]) resultado[detalle.campo] = detalle.mensaje;
    }
    return resultado;
}
