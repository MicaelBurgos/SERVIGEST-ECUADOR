import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";
import { config } from "../config/config.js";

const carpeta = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "database", "migraciones");

export async function migrar({ reiniciar = false } = {}) {
    if (reiniciar) {
        if (config.ambiente === "production") {
            throw new Error("No se permite reiniciar la base de datos en producción");
        }
        await pool.query("DROP SCHEMA public CASCADE");
        await pool.query("CREATE SCHEMA public");
    }

    await pool.query(
        `CREATE TABLE IF NOT EXISTS schema_migraciones (
            nombre VARCHAR(120) PRIMARY KEY,
            aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now()
        )`
    );

    const archivos = (await fs.readdir(carpeta)).filter((nombre) => nombre.endsWith(".sql")).sort();
    const aplicadas = [];

    for (const archivo of archivos) {
        const { rowCount } = await pool.query("SELECT 1 FROM schema_migraciones WHERE nombre = $1", [archivo]);
        if (rowCount > 0) continue;

        const sql = await fs.readFile(path.join(carpeta, archivo), "utf8");
        const cliente = await pool.connect();
        try {
            await cliente.query("BEGIN");
            await cliente.query(sql);
            await cliente.query("INSERT INTO schema_migraciones(nombre) VALUES ($1)", [archivo]);
            await cliente.query("COMMIT");
            aplicadas.push(archivo);
        } catch (error) {
            await cliente.query("ROLLBACK");
            throw new Error(`Falló la migración ${archivo}: ${error.message}`);
        } finally {
            cliente.release();
        }
    }

    return aplicadas;
}
