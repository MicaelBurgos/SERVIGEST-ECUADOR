import pg from "pg";
import { config } from "../config/config.js";

pg.types.setTypeParser(20, (valor) => Number(valor));

export const pool = new pg.Pool({
    connectionString: config.databaseUrl,
    ssl: config.databaseSsl ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
});

pool.on("error", (error) => {
    console.error("Error en una conexión inactiva:", error.message);
});

export function consultar(texto, parametros = []) {
    return pool.query(texto, parametros);
}

export async function ejecutarTransaccion(trabajo) {
    const cliente = await pool.connect();
    try {
        await cliente.query("BEGIN");
        const resultado = await trabajo(cliente);
        await cliente.query("COMMIT");
        return resultado;
    } catch (error) {
        try {
            await cliente.query("ROLLBACK");
        } catch {
        }
        throw error;
    } finally {
        cliente.release();
    }
}
