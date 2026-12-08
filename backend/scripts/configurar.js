import { copyFileSync, existsSync } from "node:fs";

for (const ambiente of ["development", "test"]) {
    const destino = `.env.${ambiente}`;
    if (existsSync(destino)) {
        console.log(`Ya existe ${destino}`);
        continue;
    }
    copyFileSync(`.env.${ambiente}.example`, destino);
    console.log(`Creado ${destino}; ajuste DATABASE_URL y JWT_SECRETO`);
}
