import { ejecutarTransaccion } from "../database/pool.js";
import * as repository_solicitudes from "../repositories/repository_solicitudes.js";
import * as repository_catalogos from "../repositories/repository_catalogos.js";
import * as service_notificaciones from "./service_notificaciones.js";
import { clasificarPlazo } from "./plazos.js";

export async function revisarVencimientos() {
    const horasAlerta = await repository_catalogos.obtenerValorParametro("horas_alerta_vencimiento");
    let notificaciones = [];

    await ejecutarTransaccion(async (tx) => {
        const candidatas = await repository_solicitudes.buscarParaAlertaDeVencimiento(horasAlerta, tx);
        const internos = await service_notificaciones.destinatariosInternos(tx);
        const aGuardar = [];

        for (const solicitud of candidatas) {
            const plazo = clasificarPlazo({
                estado: solicitud.estado,
                fechaLimite: solicitud.fecha_limite,
                resueltaEn: solicitud.resuelta_en,
                horasAlerta,
            });
            const texto = plazo === "vencida"
                ? `La solicitud ${solicitud.codigo} ya venció su plazo de atención`
                : `La solicitud ${solicitud.codigo} está próxima a vencer su plazo de atención`;

            aGuardar.push(
                ...service_notificaciones.armarNotificaciones({
                    usuarios: [solicitud.tecnico_usuario_id, ...internos],
                    solicitudId: solicitud.id,
                    tipo: "vencimiento",
                    mensaje: texto,
                })
            );
            await repository_solicitudes.actualizar(solicitud.id, { alerta_vencimiento_enviada: true }, tx);
        }

        notificaciones = await service_notificaciones.guardar(aGuardar, tx);
    });

    service_notificaciones.difundir(notificaciones);
    return notificaciones.length;
}
