import rateLimit from "express-rate-limit";
import { config } from "../config/config.js";
import { response_error } from "../responses/response.js";

function crearLimitador(maximo, ventanaMinutos) {
    return rateLimit({
        windowMs: ventanaMinutos * 60 * 1000,
        limit: maximo,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        handler: (req, res) => response_error(
            res,
            429,
            "DEMASIADAS_PETICIONES",
            "Demasiados intentos, espera unos minutos antes de volver a intentar"
        ),
    });
}

export const limitadorAutenticacion = crearLimitador(config.limiteLogin, 15);
