import { Router } from "express";
import * as controller from "../controllers/controller_catalogos.js";
import { autenticar, autorizar } from "../middlewares/autenticar.js";

const router = Router();

router.use(["/estados", "/especialidades", "/categorias", "/prioridades", "/parametros"], autenticar);

router.get("/estados", controller.listarEstados);

router.get("/especialidades", controller.listarEspecialidades);
router.post("/especialidades", autorizar("administrador"), controller.crearEspecialidad);
router.get("/especialidades/:id", controller.obtenerEspecialidad);
router.put("/especialidades/:id", autorizar("administrador"), controller.actualizarEspecialidad);
router.delete("/especialidades/:id", autorizar("administrador"), controller.eliminarEspecialidad);

router.get("/categorias", controller.listarCategorias);
router.post("/categorias", autorizar("administrador"), controller.crearCategoria);
router.get("/categorias/:id", controller.obtenerCategoria);
router.put("/categorias/:id", autorizar("administrador"), controller.actualizarCategoria);
router.delete("/categorias/:id", autorizar("administrador"), controller.eliminarCategoria);

router.get("/prioridades", controller.listarPrioridades);
router.post("/prioridades", autorizar("administrador"), controller.crearPrioridad);
router.get("/prioridades/:id", controller.obtenerPrioridad);
router.put("/prioridades/:id", autorizar("administrador"), controller.actualizarPrioridad);
router.delete("/prioridades/:id", autorizar("administrador"), controller.eliminarPrioridad);

router.get("/parametros", autorizar("administrador", "coordinador"), controller.listarParametros);
router.put("/parametros/:clave", autorizar("administrador"), controller.actualizarParametro);

export default router;
