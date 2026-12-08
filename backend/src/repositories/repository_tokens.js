import { pool } from "../database/pool.js";

export async function revocar(jti, expiraEn, ej = pool) {
    await ej.query("DELETE FROM tokens_revocados WHERE expira_en < now()");
    await ej.query(
        "INSERT INTO tokens_revocados(jti, expira_en) VALUES ($1, $2) ON CONFLICT (jti) DO NOTHING",
        [jti, expiraEn]
    );
}

export async function estaRevocado(jti, ej = pool) {
    const { rowCount } = await ej.query("SELECT 1 FROM tokens_revocados WHERE jti = $1", [jti]);
    return rowCount > 0;
}

export async function invalidarRecuperacionesPrevias(usuarioId, ej = pool) {
    await ej.query("UPDATE tokens_recuperacion SET usado = TRUE WHERE usuario_id = $1 AND NOT usado", [usuarioId]);
}

export async function crearRecuperacion(usuarioId, tokenHash, minutos, ej = pool) {
    await ej.query(
        `INSERT INTO tokens_recuperacion(usuario_id, token_hash, expira_en)
         VALUES ($1, $2, now() + make_interval(mins => $3))`,
        [usuarioId, tokenHash, minutos]
    );
}

export async function bloquearRecuperacionValida(tokenHash, ej = pool) {
    const { rows } = await ej.query(
        `SELECT id, usuario_id FROM tokens_recuperacion
         WHERE token_hash = $1 AND NOT usado AND expira_en > now()
         FOR UPDATE`,
        [tokenHash]
    );
    return rows[0] ?? null;
}

export async function marcarRecuperacionUsada(id, ej = pool) {
    await ej.query("UPDATE tokens_recuperacion SET usado = TRUE WHERE id = $1", [id]);
}
