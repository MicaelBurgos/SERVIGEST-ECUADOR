import { Router } from "express";
import {
    listarUsuarios,
    obtenerUsuario,
    crearUsuario,
    actualizarUsuario,
    eliminarUsuario,
    restablecerPassword,
} from "../controllers/controller_usuarios.js";
import { autenticar, autorizar } from "../middlewares/autenticar.js";

const router = Router();

router.use(autenticar, autorizar("administrador"));

router.get("/", listarUsuarios);
router.post("/", crearUsuario);
router.get("/:id", obtenerUsuario);
router.patch("/:id", actualizarUsuario);
router.delete("/:id", eliminarUsuario);
router.post("/:id/password", restablecerPassword);

export default router;
