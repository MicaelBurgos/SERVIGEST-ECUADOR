export const NOMBRES_ESTADOS = [
    "registrada",
    "aprobada",
    "asignada",
    "en proceso",
    "pendiente de información",
    "resuelta",
    "cerrada",
    "cancelada",
];

const TABLA = {
    "registrada": {
        "aprobada": ["coordinador"],
        "cancelada": ["coordinador", "cliente"],
    },
    "aprobada": {
        "asignada": ["coordinador"],
        "cancelada": ["coordinador"],
    },
    "asignada": {
        "en proceso": ["tecnico", "coordinador"],
        "cancelada": ["coordinador"],
    },
    "en proceso": {
        "pendiente de información": ["tecnico"],
        "resuelta": ["tecnico"],
    },
    "pendiente de información": {
        "en proceso": ["tecnico", "coordinador"],
    },
    "resuelta": {
        "cerrada": ["coordinador", "cliente"],
        "en proceso": ["coordinador", "cliente"],
    },
    "cerrada": {
        "en proceso": ["coordinador"],
    },
    "cancelada": {},
};

function rolesPermitidos(desde, hacia) {
    const roles = TABLA[desde]?.[hacia];
    if (!roles) return null;
    return roles.includes("coordinador") ? [...roles, "administrador"] : roles;
}

export function existeTransicion(desde, hacia) {
    return rolesPermitidos(desde, hacia) !== null;
}

export function rolPuedeTransicionar(desde, hacia, rol) {
    const roles = rolesPermitidos(desde, hacia);
    return roles !== null && roles.includes(rol);
}

export function transicionesParaRol(desde, rol) {
    return Object.keys(TABLA[desde] ?? {}).filter(
        (hacia) => hacia !== "asignada" && rolPuedeTransicionar(desde, hacia, rol)
    );
}

export function esReapertura(desde, hacia) {
    return desde === "cerrada" && hacia === "en proceso";
}

export function exigeComentario(desde, hacia) {
    if (hacia === "pendiente de información" || hacia === "cancelada") return true;
    if (hacia === "en proceso" && (desde === "resuelta" || desde === "cerrada")) return true;
    return false;
}

export function exigeResolucion(hacia) {
    return hacia === "resuelta";
}

export function reingresaACarga(desde, hacia) {
    return hacia === "en proceso" && (desde === "resuelta" || desde === "cerrada");
}

export function tipoDeNotificacion(desde, hacia) {
    if (esReapertura(desde, hacia) || (desde === "resuelta" && hacia === "en proceso")) return "reapertura";
    if (hacia === "aprobada") return "aprobacion";
    if (hacia === "pendiente de información") return "solicitud_informacion";
    if (hacia === "cerrada") return "cierre";
    return "cambio_estado";
}
