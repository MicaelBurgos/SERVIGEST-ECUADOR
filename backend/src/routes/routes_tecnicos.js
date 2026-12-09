import { Router } from "express";
import {
    listarTecnicos,
    obtenerTecnico,
    crearTecnico,
    actualizarTecnico,
    eliminarTecnico,
} from "../controllers/controller_tecnicos.js";
import { autenticar, autorizar } from "../middlewares/autenticar.js";

const router = Router();

router.use(autenticar);

router.get("/", autorizar("administrador", "coordinador"), listarTecnicos);
router.post("/", autorizar("administrador"), crearTecnico);
router.get("/:id", autorizar("administrador", "coordinador"), obtenerTecnico);
router.put("/:id", autorizar("administrador"), actualizarTecnico);
router.delete("/:id", autorizar("administrador"), eliminarTecnico);

export default router;
