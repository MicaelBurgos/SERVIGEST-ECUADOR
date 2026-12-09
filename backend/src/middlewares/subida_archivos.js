import multer from "multer";
import * as repository_catalogos from "../repositories/repository_catalogos.js";

export async function recibirArchivo(req, res, next) {
    const megas = await repository_catalogos.obtenerValorParametro("tamano_maximo_adjunto_mb");
    const cargador = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: megas * 1024 * 1024, files: 1, fields: 5 },
        defParamCharset: "utf8",
    }).single("archivo");
    cargador(req, res, (error) => next(error));
}
