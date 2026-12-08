import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config/config.js";

const HASH_FALSO = bcrypt.hashSync("clave-que-nunca-se-usa", 4);

export function generarHash(clave) {
    return bcrypt.hash(clave, config.bcryptCosto);
}

export async function compararClave(clave, hash) {
    return bcrypt.compare(clave, hash ?? HASH_FALSO);
}

export function firmarToken(usuario) {
    const jti = crypto.randomUUID();
    const token = jwt.sign({ rol: usuario.rol }, config.jwtSecreto, {
        algorithm: "HS256",
        subject: String(usuario.id),
        expiresIn: config.jwtExpiracion,
        jwtid: jti,
    });
    const { exp } = jwt.decode(token);
    return { token, expira_en: new Date(exp * 1000).toISOString() };
}

export function firmarTicketStream(usuarioId) {
    return jwt.sign({ uso: "stream" }, config.jwtSecreto, {
        algorithm: "HS256",
        subject: String(usuarioId),
        expiresIn: "60s",
    });
}

export function verificarToken(token) {
    return jwt.verify(token, config.jwtSecreto, { algorithms: ["HS256"] });
}

export function generarTokenAleatorio() {
    return crypto.randomBytes(32).toString("hex");
}

export function resumir(valor) {
    return crypto.createHash("sha256").update(valor).digest("hex");
}
