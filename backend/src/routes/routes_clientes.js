import { Router } from "express";
import {
    listarClientes,
    obtenerCliente,
    crearCliente,
    actualizarCliente,
    eliminarCliente,
    listarSedes,
    crearSede,
    actualizarSede,
    eliminarSede,
} from "../controllers/controller_clientes.js";
import { autenticar, autorizar } from "../middlewares/autenticar.js";

const router = Router();

router.use(autenticar);

router.get("/", autorizar("administrador", "coordinador"), listarClientes);
router.post("/", autorizar("administrador"), crearCliente);
router.get("/:id", autorizar("administrador", "coordinador"), obtenerCliente);
router.put("/:id", autorizar("administrador"), actualizarCliente);
router.delete("/:id", autorizar("administrador"), eliminarCliente);

router.get("/:id/sedes", autorizar("administrador", "coordinador", "cliente"), listarSedes);
router.post("/:id/sedes", autorizar("administrador"), crearSede);
router.put("/:id/sedes/:sedeId", autorizar("administrador"), actualizarSede);
router.delete("/:id/sedes/:sedeId", autorizar("administrador"), eliminarSede);

export default router;
