import { api, urlBase } from "./api.js";

export async function abrirCanalNotificaciones({ alNotificar, alEstado }) {
    let fuente = null;
    let cerrado = false;
    let temporizador = null;

    async function conectar() {
        if (cerrado) return;
        try {
            const { ticket } = await api.post("/api/notificaciones/ticket");
            if (cerrado) return;
            fuente = new EventSource(`${urlBase()}/api/notificaciones/stream?ticket=${encodeURIComponent(ticket)}`);
            fuente.addEventListener("conectado", () => alEstado?.(true));
            fuente.addEventListener("notificacion", (evento) => {
                try {
                    alNotificar(JSON.parse(evento.data));
                } catch {
                    return;
                }
            });
            fuente.onerror = () => {
                alEstado?.(false);
                fuente?.close();
                fuente = null;
                if (!cerrado) temporizador = setTimeout(conectar, 5000);
            };
        } catch {
            alEstado?.(false);
            if (!cerrado) temporizador = setTimeout(conectar, 8000);
        }
    }

    await conectar();

    return () => {
        cerrado = true;
        clearTimeout(temporizador);
        fuente?.close();
    };
}
