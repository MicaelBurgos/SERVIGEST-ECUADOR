const MS_POR_HORA = 3600000;

export function calcularFechaLimite(inicio, plazoHoras) {
    return new Date(new Date(inicio).getTime() + plazoHoras * MS_POR_HORA);
}

export function horasRestantes(fechaLimite, ahora = new Date()) {
    const diferencia = new Date(fechaLimite).getTime() - new Date(ahora).getTime();
    return Math.round((diferencia / MS_POR_HORA) * 10) / 10;
}

export function clasificarPlazo({ estado, fechaLimite, resueltaEn, ahora = new Date(), horasAlerta }) {
    if (estado === "cancelada") return "no_aplica";

    const limite = new Date(fechaLimite).getTime();

    if (resueltaEn) {
        return new Date(resueltaEn).getTime() <= limite ? "cumplido" : "incumplido";
    }

    const actual = new Date(ahora).getTime();
    if (actual > limite) return "vencida";
    if (limite - actual <= horasAlerta * MS_POR_HORA) return "proxima_a_vencer";
    return "en_plazo";
}

export function describirPlazo(solicitud, horasAlerta, ahora = new Date()) {
    return {
        estado: clasificarPlazo({
            estado: solicitud.estado,
            fechaLimite: solicitud.fecha_limite,
            resueltaEn: solicitud.resuelta_en,
            ahora,
            horasAlerta,
        }),
        fecha_limite: solicitud.fecha_limite,
        horas_restantes: solicitud.resuelta_en || solicitud.estado === "cancelada"
            ? null
            : horasRestantes(solicitud.fecha_limite, ahora),
    };
}
