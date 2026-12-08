import { migrar } from "../src/database/migrador.js";
import { pool } from "../src/database/pool.js";

const reiniciar = process.argv.includes("--reiniciar");

try {
    const aplicadas = await migrar({ reiniciar });
    if (aplicadas.length === 0) {
        console.log("No hay migraciones pendientes");
    } else {
        aplicadas.forEach((nombre) => console.log(`Migración aplicada: ${nombre}`));
    }
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
