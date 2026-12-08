import { pool } from "./pool.js";
import { generarHash } from "../utils/seguridad.js";

export const PASSWORD_DE_PRUEBA = "Servigest2026*";

const HORA = 3600000;

const ESPECIALIDADES = ["Electricidad", "Redes y telecomunicaciones", "Aire acondicionado", "Hardware y equipos"];

const CATEGORIAS = [
    ["Mantenimiento eléctrico", "Electricidad"],
    ["Mantenimiento de UPS", "Electricidad"],
    ["Cableado estructurado", "Redes y telecomunicaciones"],
    ["Configuración de red WiFi", "Redes y telecomunicaciones"],
    ["Mantenimiento de A/C", "Aire acondicionado"],
    ["Reparación de equipos", "Hardware y equipos"],
];

const PERSONAL = [
    ["Admin General", "admin@servigest.ec", "administrador"],
    ["Carla Coordinadora", "coordinador@servigest.ec", "coordinador"],
];

const TECNICOS = [
    ["Luis Técnico", "luis@servigest.ec", "Electricidad", 5],
    ["Ana Técnica", "ana@servigest.ec", "Redes y telecomunicaciones", 4],
    ["Jorge Intriago", "jorge@servigest.ec", "Redes y telecomunicaciones", 4],
    ["Pedro Mora", "pedro@servigest.ec", "Aire acondicionado", 3],
    ["María Vera", "maria@servigest.ec", "Hardware y equipos", 4],
];

const CLIENTES = [
    {
        clave: "cg",
        razonSocial: "Clínica Guayas S.A.",
        email: "cliente1@clinicaguayas.ec",
        ruc: "0991234567001",
        telefono: "042345678",
        sedes: [
            ["Matriz Centro", "Av. 9 de Octubre 100, Guayaquil"],
            ["Sucursal Norte", "Av. Francisco de Orellana 250, Guayaquil"],
        ],
    },
    {
        clave: "sa",
        razonSocial: "Unidad Educativa Santa Ana",
        email: "cliente2@santaana.edu.ec",
        ruc: "0997654321001",
        telefono: "042876543",
        sedes: [["Campus Principal", "Cdla. Kennedy, Calle 5ta y Av. 4ta, Guayaquil"]],
    },
    {
        clave: "cd",
        razonSocial: "Comercial Delta S.A.",
        email: "cliente3@comercialdelta.ec",
        ruc: "0992468135001",
        telefono: "042998877",
        sedes: [["Almacén Centro", "Calle Pichincha 410 y Elizalde, Guayaquil"]],
    },
];

const T = { luis: "luis@servigest.ec", ana: "ana@servigest.ec", jorge: "jorge@servigest.ec", pedro: "pedro@servigest.ec", maria: "maria@servigest.ec" };

const ESCENARIOS = [
    { h: 650, c: "cg", s: 0, cat: "Mantenimiento eléctrico", p: "alta", d: "Falla en el tablero eléctrico del quirófano, se apagan las luces al encender el equipo de rayos X", eq: "Tablero TB-02",
      pasos: [["aprobar", 1], ["asignar", 1], ["iniciar", 2], ["resolver", 10, "Se reemplazó el breaker principal y se ajustaron las conexiones del tablero"], ["cerrar", 5]] },
    { h: 600, c: "sa", s: 0, cat: "Cableado estructurado", p: "media", d: "Sin conectividad en el laboratorio de cómputo, varios puntos de red no responden", eq: "Switch LAB-1",
      pasos: [["aprobar", 2], ["asignar", 2], ["iniciar", 4], ["resolver", 20, "Se reemplazó el patch panel dañado y se certificaron los puntos de red"], ["cerrar", 24]] },
    { h: 540, c: "cd", s: 0, cat: "Mantenimiento de A/C", p: "baja", d: "El aire acondicionado de la bodega no enfría correctamente y gotea agua", eq: "Split BOD-3",
      pasos: [["aprobar", 3], ["asignar", 5], ["iniciar", 10], ["resolver", 30, "Se recargó el gas refrigerante y se destapó el drenaje de condensados"], ["cerrar", 10]] },
    { h: 480, c: "cg", s: 1, cat: "Reparación de equipos", p: "media", d: "La impresora de recepción no imprime y muestra error de atasco permanente", eq: "Impresora REC-2",
      pasos: [["aprobar", 1], ["asignar", 1], ["iniciar", 3], ["resolver", 30, "Se cambió el rodillo de arrastre y se limpió el recorrido del papel"], ["cerrar", 12]] },
    { h: 420, c: "sa", s: 0, cat: "Configuración de red WiFi", p: "alta", d: "La red WiFi de la sala de profesores se cae constantemente durante las clases", eq: "Access Point SP-1",
      pasos: [["aprobar", 1], ["asignar", 2], ["iniciar", 1], ["resolver", 14, "Se actualizó el firmware y se cambió el canal para evitar interferencia"], ["cerrar", 3]] },
    { h: 360, c: "cg", s: 0, cat: "Mantenimiento de UPS", p: "critica", d: "El UPS de la sala de servidores emite alarma de batería baja y se apaga", eq: "UPS SRV-1",
      pasos: [["aprobar", 0.5], ["asignar", 0.5], ["iniciar", 1], ["resolver", 5, "Se reemplazó el banco de baterías y se verificó la autonomía"], ["cerrar", 2]] },
    { h: 330, c: "cd", s: 0, cat: "Mantenimiento eléctrico", p: "alta", d: "Cortocircuito intermitente en las lámparas del área de ventas", eq: "Circuito VT-4",
      pasos: [["aprobar", 2], ["asignar", 4], ["iniciar", 6], ["resolver", 30, "Se cambió el cableado dañado y se instaló protección térmica"], ["cerrar", 8]] },
    { h: 300, c: "sa", s: 0, cat: "Reparación de equipos", p: "critica", d: "El servidor de notas no enciende y se necesita para el cierre del parcial", eq: "Servidor SRV-NOTAS",
      pasos: [["aprobar", 1], ["asignar", 1], ["iniciar", 3], ["resolver", 12, "Se reemplazó la fuente de poder y se restauró el arranque del sistema"], ["cerrar", 4]] },
    { h: 100, c: "cg", s: 1, cat: "Mantenimiento de A/C", p: "media", d: "Ruido excesivo y vibración en la unidad de aire acondicionado de consulta externa", eq: "Split CE-2",
      pasos: [["aprobar", 2], ["asignar", 2], ["iniciar", 4], ["resolver", 20, "Se ajustó el soporte del compresor y se lubricó el motor del ventilador"]] },
    { h: 70, c: "cd", s: 0, cat: "Configuración de red WiFi", p: "alta", d: "El WiFi de caja no permite conectar los lectores de código de barras", eq: "Router CAJA-1",
      pasos: [["aprobar", 2], ["asignar", 3], ["iniciar", 6], ["resolver", 40, "Se reconfiguró el SSID en 2.4 GHz y se reservaron direcciones IP para los lectores"]] },
    { h: 250, c: "sa", s: 0, cat: "Configuración de red WiFi", p: "baja", d: "Se solicita ampliar la cobertura WiFi en la biblioteca del colegio", eq: "Biblioteca",
      pasos: [["cancelar", 6, "El cliente desistió porque se atenderá en el presupuesto del próximo periodo", "cliente"]] },
    { h: 200, c: "cg", s: 0, cat: "Mantenimiento de UPS", p: "media", d: "Revisión preventiva del UPS de la unidad de cuidados intensivos", eq: "UPS UCI-1",
      pasos: [["aprobar", 2], ["cancelar", 5, "Se reprograma la revisión junto con el mantenimiento anual contratado", "coordinador"]] },
    { h: 40, c: "cg", s: 0, cat: "Reparación de equipos", p: "media", d: "El equipo de cómputo de admisión se reinicia solo y pierde los datos de los pacientes", eq: "PC ADM-3",
      pasos: [["aprobar", 1], ["asignar", 1], ["iniciar", 3], ["pedir_info", 5, "¿Desde cuándo ocurre y se instaló algún programa nuevo antes del problema?"]] },
    { h: 30, c: "sa", s: 0, cat: "Mantenimiento eléctrico", p: "alta", d: "Tomacorrientes del aula de informática sin energía, afecta a 30 estaciones de trabajo", eq: "Aula INF-2",
      pasos: [["aprobar", 1], ["asignar", 1], ["iniciar", 2]] },
    { h: 20, c: "cd", s: 0, cat: "Cableado estructurado", p: "media", d: "Se requiere certificar el cableado de la nueva oficina administrativa antes de la mudanza", eq: "Oficina ADM",
      pasos: [["aprobar", 1], ["asignar", 1], ["iniciar", 2]] },
    { h: 44, c: "cg", s: 1, cat: "Mantenimiento de A/C", p: "media", d: "El aire acondicionado de la sala de espera no enciende desde esta mañana", eq: "Split SE-1",
      pasos: [["aprobar", 1], ["asignar", 1]] },
    { h: 5, c: "sa", s: 0, cat: "Reparación de equipos", p: "critica", d: "El proyector de la sala de exámenes no enciende y la evaluación inicia hoy", eq: "Proyector SE-1",
      pasos: [["aprobar", 0.5], ["asignar", 0.5], ["iniciar", 1]] },
    { h: 10, c: "cg", s: 0, cat: "Mantenimiento de UPS", p: "media", d: "El UPS de enfermería hace ruido y se calienta más de lo normal", eq: "UPS ENF-1",
      pasos: [["aprobar", 1], ["asignar", 1]] },
    { h: 12, c: "cd", s: 0, cat: "Configuración de red WiFi", p: "baja", d: "Configurar una red de invitados separada para clientes en el almacén", eq: "Router ALM-1",
      pasos: [["aprobar", 1], ["asignar", 1], ["reasignar", 2, "Ana Técnica tiene una visita larga programada, se reasigna para atender más rápido", "jorge"]] },
    { h: 8, c: "sa", s: 0, cat: "Mantenimiento eléctrico", p: "alta", d: "Luminarias del corredor principal parpadean y se apagan por tramos", eq: "Corredor C-1",
      pasos: [["aprobar", 1]] },
    { h: 3, c: "cg", s: 1, cat: "Mantenimiento de A/C", p: "media", d: "Revisión del aire acondicionado de la farmacia por temperatura elevada", eq: "Split FAR-1",
      pasos: [["aprobar", 0.5]] },
    { h: 2, c: "cd", s: 0, cat: "Reparación de equipos", p: "baja", d: "La balanza electrónica del punto de venta marca valores incorrectos", eq: "Balanza PV-2", pasos: [] },
    { h: 1, c: "cg", s: 0, cat: "Mantenimiento de UPS", p: "critica", d: "El UPS del laboratorio clínico no entrega energía durante cortes eléctricos", eq: "UPS LAB-1", pasos: [] },
    { h: 0.4, c: "sa", s: 0, cat: "Cableado estructurado", p: "media", d: "Punto de red dañado en la secretaría, el cable está expuesto y cortado", eq: "Punto SEC-4", pasos: [] },
    { h: 200, c: "cg", s: 0, cat: "Mantenimiento eléctrico", p: "media", d: "Falla de energía en el área de rayos X, se dispara la protección general", eq: "Tablero RX-1",
      pasos: [["aprobar", 1], ["asignar", 1], ["iniciar", 3], ["resolver", 14, "Se ajustó la protección y se reemplazó el contactor defectuoso"], ["cerrar", 6],
        ["reabrir", 8, "La falla volvió a presentarse después del cierre, se requiere nueva revisión", "coordinador"]] },
];

export async function sembrar() {
    const existentes = await pool.query("SELECT count(*)::int AS total FROM usuarios");
    if (existentes.rows[0].total > 0) {
        throw new Error("La base de datos ya tiene usuarios, ejecuta primero npm run reiniciar");
    }

    const hash = await generarHash(PASSWORD_DE_PRUEBA);
    const cliente = await pool.connect();

    try {
        await cliente.query("BEGIN");

        const roles = Object.fromEntries((await cliente.query("SELECT id, nombre FROM roles")).rows.map((fila) => [fila.nombre, fila.id]));
        const estados = Object.fromEntries((await cliente.query("SELECT id, nombre FROM estados")).rows.map((fila) => [fila.nombre, fila.id]));
        const prioridades = Object.fromEntries((await cliente.query("SELECT id, nombre, plazo_horas FROM prioridades")).rows.map((fila) => [fila.nombre, fila]));

        const crearUsuario = async (nombre, email, rol) => {
            const { rows } = await cliente.query(
                "INSERT INTO usuarios(rol_id, nombre, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id",
                [roles[rol], nombre, email, hash]
            );
            return rows[0].id;
        };

        const especialidades = {};
        for (const nombre of ESPECIALIDADES) {
            const { rows } = await cliente.query("INSERT INTO especialidades(nombre) VALUES ($1) RETURNING id", [nombre]);
            especialidades[nombre] = rows[0].id;
        }

        const categorias = {};
        for (const [nombre, especialidad] of CATEGORIAS) {
            const { rows } = await cliente.query(
                "INSERT INTO categorias_servicio(nombre, especialidad_id) VALUES ($1, $2) RETURNING id",
                [nombre, especialidades[especialidad]]
            );
            categorias[nombre] = { id: rows[0].id, especialidad };
        }

        const usuarios = {};
        for (const [nombre, email, rol] of PERSONAL) {
            usuarios[email] = await crearUsuario(nombre, email, rol);
        }

        const tecnicos = {};
        for (const [nombre, email, especialidad, carga] of TECNICOS) {
            const usuarioId = await crearUsuario(nombre, email, "tecnico");
            const { rows } = await cliente.query(
                "INSERT INTO tecnicos(usuario_id, especialidad_id, carga_maxima) VALUES ($1, $2, $3) RETURNING id",
                [usuarioId, especialidades[especialidad], carga]
            );
            usuarios[email] = usuarioId;
            tecnicos[email] = { id: rows[0].id, usuarioId, especialidad, nombre };
        }

        const clientes = {};
        for (const datos of CLIENTES) {
            const usuarioId = await crearUsuario(datos.razonSocial, datos.email, "cliente");
            const { rows } = await cliente.query(
                "INSERT INTO clientes(usuario_id, razon_social, ruc, telefono) VALUES ($1, $2, $3, $4) RETURNING id",
                [usuarioId, datos.razonSocial, datos.ruc, datos.telefono]
            );
            const sedes = [];
            for (const [nombre, direccion] of datos.sedes) {
                const sede = await cliente.query(
                    "INSERT INTO sedes(cliente_id, nombre, direccion) VALUES ($1, $2, $3) RETURNING id",
                    [rows[0].id, nombre, direccion]
                );
                sedes.push(sede.rows[0].id);
            }
            usuarios[datos.email] = usuarioId;
            clientes[datos.clave] = { id: rows[0].id, usuarioId, sedes, nombre: datos.razonSocial };
        }

        const coordinadorId = usuarios["coordinador@servigest.ec"];
        const adminId = usuarios["admin@servigest.ec"];
        const ahora = Date.now();

        for (const escenario of ESCENARIOS) {
            const duenio = clientes[escenario.c];
            const categoria = categorias[escenario.cat];
            const prioridad = prioridades[escenario.p];
            const tecnicoPorDefecto = Object.values(tecnicos).find((tecnico) => tecnico.especialidad === categoria.especialidad);
            let momento = ahora - escenario.h * HORA;
            let tecnicoActual = null;
            let estadoActual = "registrada";
            let resolucion = null;
            let resueltaEn = null;
            let cerradaEn = null;

            const { rows } = await cliente.query(
                `INSERT INTO solicitudes
                    (codigo, cliente_id, sede_id, categoria_id, prioridad_id, estado_id, creada_por,
                     descripcion, equipo_afectado, fecha_limite, creada_en, actualizada_en)
                 VALUES (
                    'SOL-' || to_char(now() AT TIME ZONE 'America/Guayaquil', 'YYYY') || '-' ||
                        lpad(nextval('seq_codigo_solicitud')::text, 4, '0'),
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
                 RETURNING id, codigo`,
                [
                    duenio.id,
                    duenio.sedes[escenario.s],
                    categoria.id,
                    prioridad.id,
                    estados.registrada,
                    duenio.usuarioId,
                    escenario.d,
                    escenario.eq,
                    new Date(momento + prioridad.plazo_horas * HORA),
                    new Date(momento),
                ]
            );
            const solicitudId = rows[0].id;
            const codigo = rows[0].codigo;

            const historial = (usuarioId, tipo, anterior, nuevo, comentario, fecha) =>
                cliente.query(
                    `INSERT INTO historial_estados
                        (solicitud_id, usuario_id, tipo, estado_anterior_id, estado_nuevo_id, comentario, fecha)
                     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                    [solicitudId, usuarioId, tipo, anterior ? estados[anterior] : null, estados[nuevo], comentario, new Date(fecha)]
                );

            const avisar = (usuarioId, tipo, mensaje, fecha) =>
                cliente.query(
                    `INSERT INTO notificaciones(usuario_id, solicitud_id, tipo, mensaje, leida, creada_en)
                     VALUES ($1, $2, $3, $4, $5, $6)`,
                    [usuarioId, solicitudId, tipo, mensaje, ahora - fecha > 48 * HORA, new Date(fecha)]
                );

            const mover = async (nuevo, usuarioId, tipo, comentario) => {
                const anterior = estadoActual;
                await cliente.query(
                    `UPDATE solicitudes SET estado_id = $2, resolucion = $3, resuelta_en = $4, cerrada_en = $5,
                        actualizada_en = $6 WHERE id = $1`,
                    [solicitudId, estados[nuevo], resolucion, resueltaEn && new Date(resueltaEn), cerradaEn && new Date(cerradaEn), new Date(momento)]
                );
                await historial(usuarioId, tipo, anterior, nuevo, comentario, momento);
                estadoActual = nuevo;
            };

            await historial(duenio.usuarioId, "registro", null, "registrada", "Solicitud registrada", momento);
            await avisar(duenio.usuarioId, "registro", `Tu solicitud ${codigo} fue registrada y está pendiente de aprobación`, momento);
            if (ahora - momento < 48 * HORA) {
                await avisar(coordinadorId, "registro", `Nueva solicitud ${codigo} de ${duenio.nombre}: ${escenario.cat} (${escenario.p})`, momento);
                await avisar(adminId, "registro", `Nueva solicitud ${codigo} de ${duenio.nombre}: ${escenario.cat} (${escenario.p})`, momento);
            }

            for (const [accion, espera, extra, quien] of escenario.pasos) {
                momento += espera * HORA;

                if (accion === "aprobar") {
                    await mover("aprobada", coordinadorId, "estado", "Solicitud aprobada");
                    await avisar(duenio.usuarioId, "aprobacion", `La solicitud ${codigo} fue aprobada`, momento);
                } else if (accion === "asignar" || accion === "reasignar") {
                    const destino = accion === "reasignar" ? tecnicos[T[quien]] : tecnicoPorDefecto;
                    const previo = tecnicoActual;
                    if (previo) {
                        await cliente.query(
                            "UPDATE asignaciones SET vigente = FALSE, finalizada_en = $2 WHERE solicitud_id = $1 AND vigente",
                            [solicitudId, new Date(momento)]
                        );
                    }
                    const motivo = extra ?? `Especialidad de ${destino.especialidad} y carga disponible`;
                    await cliente.query(
                        `INSERT INTO asignaciones(solicitud_id, tecnico_id, asignado_por, justificacion, asignada_en)
                         VALUES ($1, $2, $3, $4, $5)`,
                        [solicitudId, destino.id, coordinadorId, motivo, new Date(momento)]
                    );
                    if (previo) {
                        await cliente.query("UPDATE solicitudes SET actualizada_en = $2 WHERE id = $1", [solicitudId, new Date(momento)]);
                        await historial(coordinadorId, "reasignacion", estadoActual, estadoActual, `Reasignada de ${previo.nombre} a ${destino.nombre}. Motivo: ${motivo}`, momento);
                        await avisar(previo.usuarioId, "reasignacion", `La solicitud ${codigo} fue reasignada a otro técnico`, momento);
                    } else {
                        await mover("asignada", coordinadorId, "asignacion", `Asignada a ${destino.nombre}. Motivo: ${motivo}`);
                    }
                    await avisar(destino.usuarioId, previo ? "reasignacion" : "asignacion", `Se te asignó la solicitud ${codigo}: ${escenario.cat}`, momento);
                    await avisar(duenio.usuarioId, "asignacion", `Tu solicitud ${codigo} fue asignada a ${destino.nombre}`, momento);
                    tecnicoActual = destino;
                } else if (accion === "iniciar") {
                    await mover("en proceso", tecnicoActual.usuarioId, "estado", "Se inicia la atención");
                    await avisar(duenio.usuarioId, "cambio_estado", `La solicitud ${codigo} cambió de "asignada" a "en proceso"`, momento);
                } else if (accion === "pedir_info") {
                    await mover("pendiente de información", tecnicoActual.usuarioId, "estado", extra);
                    await avisar(duenio.usuarioId, "solicitud_informacion", `La solicitud ${codigo} requiere más información: ${extra}`, momento);
                } else if (accion === "resolver") {
                    resolucion = extra;
                    resueltaEn = momento;
                    await mover("resuelta", tecnicoActual.usuarioId, "estado", extra);
                    await avisar(duenio.usuarioId, "cambio_estado", `La solicitud ${codigo} fue marcada como resuelta`, momento);
                } else if (accion === "cerrar") {
                    cerradaEn = momento;
                    await mover("cerrada", duenio.usuarioId, "estado", "Servicio recibido a conformidad");
                    await avisar(tecnicoActual.usuarioId, "cierre", `La solicitud ${codigo} fue cerrada`, momento);
                } else if (accion === "cancelar") {
                    const actor = quien === "cliente" ? duenio.usuarioId : coordinadorId;
                    const previo = estadoActual;
                    await mover("cancelada", actor, "estado", extra);
                    await avisar(duenio.usuarioId, "cambio_estado", `La solicitud ${codigo} cambió de "${previo}" a "cancelada"`, momento);
                } else if (accion === "reabrir") {
                    resueltaEn = null;
                    cerradaEn = null;
                    await mover("en proceso", coordinadorId, "reapertura", extra);
                    await avisar(tecnicoActual.usuarioId, "reapertura", `La solicitud ${codigo} fue reabierta`, momento);
                    await avisar(duenio.usuarioId, "reapertura", `La solicitud ${codigo} fue reabierta`, momento);
                }
            }
        }

        await cliente.query("COMMIT");
    } catch (error) {
        await cliente.query("ROLLBACK");
        throw error;
    } finally {
        cliente.release();
    }

    return { usuarios: PERSONAL.length + TECNICOS.length + CLIENTES.length, solicitudes: ESCENARIOS.length };
}
