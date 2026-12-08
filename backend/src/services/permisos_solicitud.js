export function puedeConsultar(usuario, solicitud) {
    if (usuario.rol === "administrador" || usuario.rol === "coordinador") return true;
    if (usuario.rol === "cliente") return solicitud.cliente_id === usuario.cliente_id;
    if (usuario.rol === "tecnico") {
        return solicitud.tecnico_id !== null && solicitud.tecnico_id === usuario.tecnico_id;
    }
    return false;
}

export function esPersonalInterno(usuario) {
    return usuario.rol === "administrador" || usuario.rol === "coordinador";
}
