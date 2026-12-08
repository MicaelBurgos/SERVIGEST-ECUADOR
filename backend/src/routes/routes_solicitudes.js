import { Router } from "express";
import {
    listarSolicitudes,
    obtenerSolicitud,
    registrarSolicitud,
    cambiarEstado,
    consultarHistorial,
} from "../controllers/controller_solicitudes.js";
import { asignarTecnico, listarAsignaciones, listarElegibles } from "../controllers/controller_asignaciones.js";
import { listarComentarios, crearComentario } from "../controllers/controller_comentarios.js";
import { listarAdjuntos, subirAdjunto } from "../controllers/controller_adjuntos.js";
import { autenticar, autorizar } from "../middlewares/autenticar.js";
import { recibirArchivo } from "../middlewares/subida_archivos.js";

const router = Router();

router.use(autenticar);

router.get("/", listarSolicitudes);
router.post("/", autorizar("cliente", "administrador"), registrarSolicitud);
router.get("/:id", obtenerSolicitud);
router.patch("/:id/estado", cambiarEstado);
router.get("/:id/historial", consultarHistorial);

router.get("/:id/asignaciones", autorizar("administrador", "coordinador"), listarAsignaciones);
router.post("/:id/asignaciones", autorizar("administrador", "coordinador"), asignarTecnico);
router.get("/:id/tecnicos-elegibles", autorizar("administrador", "coordinador"), listarElegibles);

router.get("/:id/comentarios", listarComentarios);
router.post("/:id/comentarios", crearComentario);

router.get("/:id/adjuntos", listarAdjuntos);
router.post("/:id/adjuntos", recibirArchivo, subirAdjunto);

export default router;
