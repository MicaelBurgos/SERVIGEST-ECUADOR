import { Router } from "express";
import {
    listarNotificaciones,
    marcarLeida,
    marcarTodasLeidas,
    emitirTicket,
    abrirStream,
} from "../controllers/controller_notificaciones.js";
import { autenticar } from "../middlewares/autenticar.js";

const router = Router();

router.get("/stream", abrirStream);
router.get("/", autenticar, listarNotificaciones);
router.post("/ticket", autenticar, emitirTicket);
router.post("/leer-todas", autenticar, marcarTodasLeidas);
router.patch("/:id/leida", autenticar, marcarLeida);

export default router;
