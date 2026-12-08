import { exigirObjeto, cerrar, texto, email, password } from "./comunes.js";

export function validarLogin(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const correo = email(datos.email, "email", errores);
    const clave = texto(datos.password, "password", errores, { maximo: 200 });
    cerrar(errores);
    return { email: correo, password: clave };
}

export function validarRecuperar(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const correo = email(datos.email, "email", errores);
    cerrar(errores);
    return { email: correo };
}

export function validarRestablecer(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const token = texto(datos.token, "token", errores, { maximo: 128 });
    const passwordNueva = password(datos.password_nueva, "password_nueva", errores);
    cerrar(errores);
    return { token, passwordNueva };
}

export function validarCambioPassword(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const passwordActual = texto(datos.password_actual, "password_actual", errores, { maximo: 200 });
    const passwordNueva = password(datos.password_nueva, "password_nueva", errores);
    cerrar(errores);
    return { passwordActual, passwordNueva };
}

export function validarPerfil(cuerpo) {
    const datos = exigirObjeto(cuerpo);
    const errores = [];
    const nombre = texto(datos.nombre, "nombre", errores, { maximo: 100, minimo: 3 });
    cerrar(errores);
    return { nombre };
}
