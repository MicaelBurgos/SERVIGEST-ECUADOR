export function armarSet(cambios, permitidos, inicio = 1) {
    const columnas = [];
    const valores = [];
    for (const campo of permitidos) {
        if (cambios[campo] !== undefined) {
            valores.push(cambios[campo]);
            columnas.push(`${campo} = $${inicio + valores.length - 1}`);
        }
    }
    return { set: columnas.join(", "), valores };
}

export function escaparLike(texto) {
    return texto.replace(/[\\%_]/g, (caracter) => `\\${caracter}`);
}
