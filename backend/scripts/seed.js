import { sembrar, PASSWORD_DE_PRUEBA } from "../src/database/semilla.js";
import { pool } from "../src/database/pool.js";

try {
    const resultado = await sembrar();
    console.log(`Datos de prueba creados: ${resultado.usuarios} usuarios y ${resultado.solicitudes} solicitudes`);
    console.log(`Contraseña de todos los usuarios de prueba: ${PASSWORD_DE_PRUEBA}`);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
