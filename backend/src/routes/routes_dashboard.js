import { Router } from "express";
import { obtenerIndicadores, descargarReporte } from "../controllers/controller_dashboard.js";
import { autenticar, autorizar } from "../middlewares/autenticar.js";

const router = Router();

router.use(autenticar);

router.get("/indicadores", obtenerIndicadores);
router.get("/reporte.csv", autorizar("administrador", "coordinador"), descargarReporte);

export default router;
