import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { ApiError } from "../errors/ApiError.js";
import { config } from "../config/config.js";
import * as repository_adjuntos from "../repositories/repository_adjuntos.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";
import * as repository_solicitudes from "../repositories/repository_solicitudes.js";
import { obtenerConAcceso } from "./service_solicitudes.js";

const FIRMAS = [
    { mime: "image/png", extension: ".png", coincide: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
    { mime: "image/jpeg", extension: ".jpg", coincide: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
    { mime: "application/pdf", extension: ".pdf", coincide: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
    {
        mime: "image/webp",
        extension: ".webp",
        coincide: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
    },
];

function detectarTipo(contenido) {
    return FIRMAS.find((firma) => firma.coincide(contenido));
}

function limpiarNombre(original) {
    const base = path.basename(String(original ?? "archivo")).replace(/[\u0000-\u001f<>:"/\\|?*]/g, "_").trim();
    return (base || "archivo").slice(0, 200);
}

function rutaAbsoluta(nombreGuardado) {
    return path.resolve(config.carpetaAdjuntos, nombreGuardado);
}

export async function listarAdjuntos(solicitudId, usuario) {
    await obtenerConAcceso(solicitudId, usuario);
    return repository_adjuntos.listarPorSolicitud(solicitudId);
}

export async function subirAdjunto(solicitudId, archivo, usuario) {
    if (!archivo) {
        throw new ApiError(400, "ARCHIVO_REQUERIDO", "Debes enviar un archivo en el campo 'archivo'");
    }

    const solicitud = await obtenerConAcceso(solicitudId, usuario);
    if (solicitud.estado === "cerrada" || solicitud.estado === "cancelada") {
        throw new ApiError(409, "SOLICITUD_FINALIZADA", "No se pueden adjuntar archivos a una solicitud cerrada o cancelada");
    }

    const maximo = await repository_catalogos.obtenerValorParametro("max_adjuntos_por_solicitud");
    const actuales = await repository_adjuntos.contarPorSolicitud(solicitudId);
    if (actuales >= maximo) {
        throw new ApiError(409, "LIMITE_ADJUNTOS", `La solicitud ya tiene el máximo de ${maximo} adjuntos`);
    }

    const tipo = detectarTipo(archivo.buffer);
    if (!tipo) {
        throw new ApiError(415, "TIPO_NO_PERMITIDO", "Solo se permiten archivos PNG, JPG, WEBP o PDF");
    }

    await fs.mkdir(config.carpetaAdjuntos, { recursive: true });
    const nombreGuardado = `${crypto.randomUUID()}${tipo.extension}`;
    await fs.writeFile(rutaAbsoluta(nombreGuardado), archivo.buffer, { flag: "wx" });

    try {
        const id = await repository_adjuntos.crear({
            solicitudId,
            subidoPor: usuario.id,
            nombreArchivo: limpiarNombre(archivo.originalname),
            ruta: nombreGuardado,
            tipoMime: tipo.mime,
            tamano: archivo.size,
        });
        await repository_solicitudes.tocar(solicitudId);
        const { ruta, ...adjunto } = await repository_adjuntos.obtenerPorId(id);
        return adjunto;
    } catch (error) {
        await fs.rm(rutaAbsoluta(nombreGuardado), { force: true });
        throw error;
    }
}

export async function prepararDescarga(adjuntoId, usuario) {
    const adjunto = await repository_adjuntos.obtenerPorId(adjuntoId);
    if (!adjunto) {
        throw new ApiError(404, "ADJUNTO_NO_ENCONTRADO", "El adjunto no existe");
    }
    await obtenerConAcceso(adjunto.solicitud_id, usuario);

    const ruta = rutaAbsoluta(adjunto.ruta);
    try {
        await fs.access(ruta);
    } catch {
        throw new ApiError(404, "ARCHIVO_NO_DISPONIBLE", "El archivo ya no está disponible en el servidor");
    }
    return { ruta, nombre: adjunto.nombre_archivo, tipo: adjunto.tipo_mime };
}
