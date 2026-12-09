const formatoFecha = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });
const formatoDia = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeZone: "America/Guayaquil" });

export function fechaHora(valor) {
    if (!valor) return "—";
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? "—" : formatoFecha.format(fecha);
}

export function soloFecha(valor) {
    if (!valor) return "—";
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? "—" : formatoDia.format(fecha);
}

export function textoPlazo(plazo) {
    if (!plazo) return "—";
    if (plazo.estado === "cumplido") return "Cumplido";
    if (plazo.estado === "incumplido") return "Incumplido";
    if (plazo.estado === "no_aplica") return "No aplica";
    const horas = Math.abs(plazo.horas_restantes ?? 0);
    const cantidad = horas >= 48 ? `${Math.round(horas / 24)} d` : `${horas.toFixed(1)} h`;
    if (plazo.estado === "vencida") return `Vencida hace ${cantidad}`;
    if (plazo.estado === "proxima_a_vencer") return `Vence en ${cantidad}`;
    return `Quedan ${cantidad}`;
}

export function capitalizar(texto) {
    if (!texto) return "";
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function hoyISO() {
    const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
    return partes;
}

export function restarDias(fechaISO, dias) {
    const fecha = new Date(`${fechaISO}T12:00:00Z`);
    fecha.setUTCDate(fecha.getUTCDate() - dias);
    return fecha.toISOString().slice(0, 10);
}
