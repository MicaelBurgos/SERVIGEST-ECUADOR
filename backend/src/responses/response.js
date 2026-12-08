export function response_success(res, datos) {
    return res.status(200).json(datos);
}

export function response_created(res, datos, ubicacion) {
    if (ubicacion) res.location(ubicacion);
    return res.status(201).json(datos);
}

export function response_no_content(res) {
    return res.status(204).end();
}

export function response_error(res, status, codigo, mensaje, detalles) {
    const error = { codigo, mensaje };
    if (detalles) error.detalles = detalles;
    return res.status(status).json({ error });
}
