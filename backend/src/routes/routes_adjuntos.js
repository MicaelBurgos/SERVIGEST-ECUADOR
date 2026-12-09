import { Router } from "express";
import { descargarAdjunto } from "../controllers/controller_adjuntos.js";
import { autenticar } from "../middlewares/autenticar.js";

const router = Router();

router.get("/:id/descargar", autenticar, descargarAdjunto);

export default router;
