import { Router } from "express";
import {
    login,
    logout,
    obtenerPerfil,
    actualizarPerfil,
    cambiarPassword,
    recuperar,
    restablecer,
} from "../controllers/controller_auth.js";
import { autenticar } from "../middlewares/autenticar.js";
import { limitadorAutenticacion } from "../middlewares/limitadores.js";

const router = Router();

router.post("/login", limitadorAutenticacion, login);
router.post("/recuperar", limitadorAutenticacion, recuperar);
router.post("/restablecer", limitadorAutenticacion, restablecer);
router.post("/logout", autenticar, logout);
router.get("/perfil", autenticar, obtenerPerfil);
router.patch("/perfil", autenticar, actualizarPerfil);
router.post("/cambiar-password", autenticar, cambiarPassword);

export default router;
