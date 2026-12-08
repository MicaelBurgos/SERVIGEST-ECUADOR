import app from "./app.js";
import { config } from "./config/config.js";
import { pool } from "./database/pool.js";
import * as canal from "./realtime/canal.js";
import { revisarVencimientos } from "./services/service_vencimientos.js";

const servidor = app.listen(config.puerto, () => {
    console.log(`ServiGest API escuchando en el puerto ${config.puerto} (${config.ambiente})`);
});

const latido = setInterval(canal.latido, 25000);
let revisor = null;

if (config.revisorVencimientos) {
    revisor = setInterval(() => {
        revisarVencimientos().catch((error) => console.error("Error al revisar vencimientos:", error.message));
    }, 5 * 60 * 1000);
}

async function cerrar() {
    clearInterval(latido);
    if (revisor) clearInterval(revisor);
    canal.cerrarTodas();
    servidor.close();
    await pool.end();
    process.exit(0);
}

process.on("SIGINT", cerrar);
process.on("SIGTERM", cerrar);
