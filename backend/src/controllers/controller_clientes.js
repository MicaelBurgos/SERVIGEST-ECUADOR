import { response_success, response_created, response_no_content } from "../responses/response.js";
import { validarId, leerBooleanoConsulta } from "../validators/comunes.js";
import {
    validarClienteNuevo,
    validarCambiosCliente,
    validarFiltrosClientes,
    validarSede,
} from "../validators/validator_clientes.js";
import * as service_clientes from "../services/service_clientes.js";

export async function listarClientes(req, res) {
    const filtros = validarFiltrosClientes(req.query);
    return response_success(res, await service_clientes.listarClientes(filtros));
}

export async function obtenerCliente(req, res) {
    const id = validarId(req.params.id);
    return response_success(res, await service_clientes.obtenerCliente(id));
}

export async function crearCliente(req, res) {
    const datos = validarClienteNuevo(req.body);
    const cliente = await service_clientes.crearCliente(datos);
    return response_created(res, cliente, `/api/clientes/${cliente.id}`);
}

export async function actualizarCliente(req, res) {
    const id = validarId(req.params.id);
    const cambios = validarCambiosCliente(req.body);
    return response_success(res, await service_clientes.actualizarCliente(id, cambios));
}

export async function eliminarCliente(req, res) {
    const id = validarId(req.params.id);
    await service_clientes.eliminarCliente(id);
    return response_no_content(res);
}

export async function listarSedes(req, res) {
    const clienteId = validarId(req.params.id);
    const activa = leerBooleanoConsulta(req.query.activa, "activa");
    const sedes = await service_clientes.listarSedes(clienteId, { activa }, req.usuario);
    return response_success(res, sedes);
}

export async function crearSede(req, res) {
    const clienteId = validarId(req.params.id);
    const datos = validarSede(req.body);
    const sede = await service_clientes.crearSede(clienteId, datos);
    return response_created(res, sede, `/api/clientes/${clienteId}/sedes/${sede.id}`);
}

export async function actualizarSede(req, res) {
    const clienteId = validarId(req.params.id);
    const sedeId = validarId(req.params.sedeId, "id de la sede");
    const cambios = validarSede(req.body, { parcial: true });
    return response_success(res, await service_clientes.actualizarSede(clienteId, sedeId, cambios));
}

export async function eliminarSede(req, res) {
    const clienteId = validarId(req.params.id);
    const sedeId = validarId(req.params.sedeId, "id de la sede");
    await service_clientes.eliminarSede(clienteId, sedeId);
    return response_no_content(res);
}
