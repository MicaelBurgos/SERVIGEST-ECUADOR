import dotenv from "dotenv";

const ambiente = process.env.NODE_ENV || "development";

dotenv.config({ path: `.env.${ambiente}`, quiet: true });
dotenv.config({ quiet: true });

function requerida(nombre) {
    const valor = process.env[nombre];
    if (!valor) {
        throw new Error(`Falta la variable de entorno ${nombre}`);
    }
    return valor;
}

const jwtSecreto = requerida("JWT_SECRETO");

if (ambiente === "production" && jwtSecreto.length < 32) {
    throw new Error("JWT_SECRETO debe tener al menos 32 caracteres en producción");
}

export const config = {
    ambiente,
    puerto: Number(process.env.PORT) || 3000,
    databaseUrl: requerida("DATABASE_URL"),
    databaseSsl: process.env.DATABASE_SSL === "true",
    jwtSecreto,
    jwtExpiracion: process.env.JWT_EXPIRACION || "8h",
    bcryptCosto: Number(process.env.BCRYPT_COSTO) || 10,
    corsOrigen: (process.env.CORS_ORIGIN || "http://localhost:5173")
        .split(",")
        .map((origen) => origen.trim())
        .filter(Boolean),
    carpetaAdjuntos: process.env.CARPETA_ADJUNTOS || "uploads",
    mostrarTokenRecuperacion: process.env.MOSTRAR_TOKEN_RECUPERACION === "true",
    limiteLogin: Number(process.env.LIMITE_LOGIN) || 10,
    revisorVencimientos: process.env.REVISOR_VENCIMIENTOS !== "false" && ambiente !== "test",
    zonaHoraria: "America/Guayaquil",
};
