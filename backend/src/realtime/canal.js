const conexiones = new Map();

export function registrar(usuarioId, res) {
    if (!conexiones.has(usuarioId)) {
        conexiones.set(usuarioId, new Set());
    }
    conexiones.get(usuarioId).add(res);
}

export function quitar(usuarioId, res) {
    const grupo = conexiones.get(usuarioId);
    if (!grupo) return;
    grupo.delete(res);
    if (grupo.size === 0) {
        conexiones.delete(usuarioId);
    }
}

export function publicar(usuarioId, evento, datos) {
    const grupo = conexiones.get(usuarioId);
    if (!grupo) return;
    const mensaje = `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;
    for (const res of grupo) {
        res.write(mensaje);
    }
}

export function latido() {
    for (const grupo of conexiones.values()) {
        for (const res of grupo) {
            res.write(": latido\n\n");
        }
    }
}

export function cerrarTodas() {
    for (const grupo of conexiones.values()) {
        for (const res of grupo) {
            res.end();
        }
    }
    conexiones.clear();
}

export function totalConexiones() {
    let total = 0;
    for (const grupo of conexiones.values()) total += grupo.size;
    return total;
}
