import request from "supertest";
import fs from "node:fs/promises";
import app from "../src/app.js";
import { config } from "../src/config/config.js";
import { migrar } from "../src/database/migrador.js";
import { sembrar, PASSWORD_DE_PRUEBA } from "../src/database/semilla.js";
import { pool } from "../src/database/pool.js";

export const USUARIOS = {
    admin: "admin@servigest.ec",
    coord: "coordinador@servigest.ec",
    luis: "luis@servigest.ec",
    ana: "ana@servigest.ec",
    jorge: "jorge@servigest.ec",
    pedro: "pedro@servigest.ec",
    maria: "maria@servigest.ec",
    cg: "cliente1@clinicaguayas.ec",
    sa: "cliente2@santaana.edu.ec",
    cd: "cliente3@comercialdelta.ec",
};

export const IDS = {
    categoria: { electrico: 1, ups: 2, cableado: 3, wifi: 4, aire: 5, equipos: 6 },
    prioridad: { baja: 1, media: 2, alta: 3, critica: 4 },
    sede: { cgMatriz: 1, cgNorte: 2, saCampus: 3, cdAlmacen: 4 },
    tecnico: { luis: 1, ana: 2, jorge: 3, pedro: 4, maria: 5 },
    cliente: { cg: 1, sa: 2, cd: 3 },
};

export const PASSWORD = PASSWORD_DE_PRUEBA;

const sesiones = new Map();

export async function prepararBase() {
    await fs.rm(config.carpetaAdjuntos, { recursive: true, force: true });
    await migrar({ reiniciar: true });
    await sembrar();
    sesiones.clear();
}

export async function ampliarCapacidad(...tecnicos) {
    await pool.query("UPDATE tecnicos SET carga_maxima = 100 WHERE id = ANY($1)", [tecnicos]);
}

export async function cerrarConexiones() {
    await pool.end();
    await fs.rm(config.carpetaAdjuntos, { recursive: true, force: true });
}

export async function obtenerSesion(clave) {
    const email = USUARIOS[clave] ?? clave;
    if (!sesiones.has(email)) {
        const respuesta = await request(app).post("/api/auth/login").send({ email, password: PASSWORD });
        if (respuesta.status !== 200) {
            throw new Error(`No se pudo iniciar sesión con ${email}: ${respuesta.status}`);
        }
        sesiones.set(email, respuesta.body);
    }
    return sesiones.get(email);
}

function construir(token) {
    const con = (req) => (token ? req.set("Authorization", `Bearer ${token}`) : req);
    return {
        token,
        get: (ruta) => con(request(app).get(ruta)),
        post: (ruta) => con(request(app).post(ruta)),
        put: (ruta) => con(request(app).put(ruta)),
        patch: (ruta) => con(request(app).patch(ruta)),
        delete: (ruta) => con(request(app).delete(ruta)),
    };
}

export async function como(clave) {
    const { token } = await obtenerSesion(clave);
    return construir(token);
}

export function anonimo() {
    return construir(null);
}

export function conToken(token) {
    return construir(token);
}

export async function registrar(cliente = "cg", extra = {}) {
    const sedePorCliente = { cg: IDS.sede.cgMatriz, sa: IDS.sede.saCampus, cd: IDS.sede.cdAlmacen };
    const cuerpo = {
        categoria_id: IDS.categoria.electrico,
        prioridad_id: IDS.prioridad.media,
        sede_id: sedePorCliente[cliente],
        descripcion: "Falla en el tablero eléctrico del área de urgencias",
        equipo_afectado: "Tablero TB-09",
        ...extra,
    };
    const api = await como(cliente);
    const respuesta = await api.post("/api/solicitudes").send(cuerpo);
    if (respuesta.status !== 201) {
        throw new Error(`No se pudo registrar la solicitud: ${respuesta.status} ${JSON.stringify(respuesta.body)}`);
    }
    return respuesta.body;
}

export async function avanzar(solicitudId, hasta, { tecnico = "luis", tecnicoId = IDS.tecnico.luis } = {}) {
    const orden = ["aprobada", "asignada", "en proceso", "resuelta", "cerrada"];
    const coord = await como("coord");
    const tecnicoApi = await como(tecnico);
    const cliente = await como("cg");

    for (const paso of orden) {
        let respuesta;
        if (paso === "aprobada") {
            respuesta = await coord.patch(`/api/solicitudes/${solicitudId}/estado`).send({ estado: "aprobada" });
        } else if (paso === "asignada") {
            respuesta = await coord.post(`/api/solicitudes/${solicitudId}/asignaciones`).send({ tecnico_id: tecnicoId, justificacion: "Asignación de prueba" });
        } else if (paso === "en proceso") {
            respuesta = await tecnicoApi.patch(`/api/solicitudes/${solicitudId}/estado`).send({ estado: "en proceso" });
        } else if (paso === "resuelta") {
            respuesta = await tecnicoApi.patch(`/api/solicitudes/${solicitudId}/estado`).send({ estado: "resuelta", resolucion: "Se reparó el equipo y se verificó su funcionamiento" });
        } else {
            respuesta = await cliente.patch(`/api/solicitudes/${solicitudId}/estado`).send({ estado: "cerrada" });
        }
        if (![200, 201].includes(respuesta.status)) {
            throw new Error(`Falló el paso ${paso}: ${respuesta.status} ${JSON.stringify(respuesta.body)}`);
        }
        if (paso === hasta) return;
    }
}

export const PNG_MINIMO = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
);
