import pg from "pg";
import { config } from "../src/config/config.js";

const url = new URL(config.databaseUrl);
const nombre = url.pathname.replace("/", "");

if (!/^[a-z0-9_]+$/i.test(nombre)) {
    console.error("El nombre de la base de datos solo admite letras, números y guion bajo");
    process.exit(1);
}

url.pathname = "/postgres";
const cliente = new pg.Client({ connectionString: url.toString(), ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined });

try {
    await cliente.connect();
    const { rowCount } = await cliente.query("SELECT 1 FROM pg_database WHERE datname = $1", [nombre]);
    if (rowCount === 0) {
        await cliente.query(`CREATE DATABASE "${nombre}"`);
        console.log(`Base de datos creada: ${nombre}`);
    } else {
        console.log(`La base de datos ya existe: ${nombre}`);
    }
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    await cliente.end();
}
