import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { prepararBase, cerrarConexiones, ampliarCapacidad, como, registrar, avanzar, IDS, PNG_MINIMO } from "../ayudas.js";

before(async () => {
    await prepararBase();
    await ampliarCapacidad(IDS.tecnico.luis);
});
after(cerrarConexiones);

const PDF_MINIMO = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

test("el cliente adjunta una imagen y la descarga con su nombre original", async () => {
    const solicitud = await registrar("cg");
    const cliente = await como("cg");
    const subida = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PNG_MINIMO, "foto del tablero.png");
    assert.equal(subida.status, 201);
    assert.equal(subida.body.nombre_archivo, "foto del tablero.png");
    assert.equal(subida.body.tipo_mime, "image/png");
    assert.equal(subida.body.tamano, PNG_MINIMO.length);
    assert.equal(subida.body.ruta, undefined);

    const lista = await cliente.get(`/api/solicitudes/${solicitud.id}/adjuntos`);
    assert.equal(lista.body.length, 1);
    const detalle = await cliente.get(`/api/solicitudes/${solicitud.id}`);
    assert.equal(detalle.body.total_adjuntos, 1);

    const descarga = await cliente.get(`/api/adjuntos/${subida.body.id}/descargar`).buffer(true).parse((res, cb) => {
        const partes = [];
        res.on("data", (parte) => partes.push(parte));
        res.on("end", () => cb(null, Buffer.concat(partes)));
    });
    assert.equal(descarga.status, 200);
    assert.match(descarga.headers["content-disposition"], /attachment/);
    assert.match(descarga.headers["content-disposition"], /foto del tablero\.png/);
    assert.equal(descarga.headers["content-type"], "image/png");
    assert.deepEqual(descarga.body, PNG_MINIMO);
});

test("el tipo de archivo se valida por su contenido y no por su extensión", async () => {
    const solicitud = await registrar("cg");
    const cliente = await como("cg");
    const falso = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", Buffer.from("<script>alert(1)</script>"), "inocente.png");
    assert.equal(falso.status, 415);
    assert.equal(falso.body.error.codigo, "TIPO_NO_PERMITIDO");
    const ejecutable = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", Buffer.from("MZ\x90\x00 programa"), "programa.pdf");
    assert.equal(ejecutable.status, 415);
    const pdf = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PDF_MINIMO, "informe.pdf");
    assert.equal(pdf.status, 201);
    assert.equal(pdf.body.tipo_mime, "application/pdf");
});

test("el nombre del archivo se sanea y no permite rutas", async () => {
    const solicitud = await registrar("cg");
    const cliente = await como("cg");
    const subida = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PNG_MINIMO, "../../etc/passwd.png");
    assert.equal(subida.status, 201);
    assert.equal(subida.body.nombre_archivo.includes("/"), false);
    assert.equal(subida.body.nombre_archivo.includes(".."), false);
});

test("se rechaza una petición sin archivo, con campo incorrecto o demasiado grande", async () => {
    const solicitud = await registrar("cg");
    const cliente = await como("cg");
    assert.equal((await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).field("nota", "sin archivo")).status, 400);
    assert.equal((await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("otro", PNG_MINIMO, "x.png")).status, 400);
    const grande = Buffer.concat([PNG_MINIMO, Buffer.alloc(6 * 1024 * 1024)]);
    const respuesta = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", grande, "grande.png");
    assert.equal(respuesta.status, 413);
});

test("se respeta el máximo de adjuntos por solicitud", async () => {
    const solicitud = await registrar("cg");
    const cliente = await como("cg");
    for (let i = 0; i < 5; i++) {
        const subida = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PNG_MINIMO, `foto${i}.png`);
        assert.equal(subida.status, 201);
    }
    const sexto = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PNG_MINIMO, "foto6.png");
    assert.equal(sexto.status, 409);
    assert.equal(sexto.body.error.codigo, "LIMITE_ADJUNTOS");
});

test("los adjuntos solo los ven quienes tienen acceso a la solicitud", async () => {
    const solicitud = await registrar("cg");
    const cliente = await como("cg");
    const subida = await cliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PNG_MINIMO, "privada.png");
    const otroCliente = await como("sa");
    assert.equal((await otroCliente.get(`/api/adjuntos/${subida.body.id}/descargar`)).status, 403);
    assert.equal((await otroCliente.get(`/api/solicitudes/${solicitud.id}/adjuntos`)).status, 403);
    assert.equal((await otroCliente.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PNG_MINIMO, "intruso.png")).status, 403);
    const tecnicoSinAsignar = await como("luis");
    assert.equal((await tecnicoSinAsignar.get(`/api/adjuntos/${subida.body.id}/descargar`)).status, 403);
    const coord = await como("coord");
    assert.equal((await coord.get(`/api/adjuntos/${subida.body.id}/descargar`)).status, 200);
    assert.equal((await coord.get("/api/adjuntos/99999/descargar")).status, 404);
});

test("el técnico asignado también adjunta evidencia y no se adjunta a solicitudes cerradas", async () => {
    const solicitud = await registrar("cg");
    await avanzar(solicitud.id, "en proceso");
    const luis = await como("luis");
    const evidencia = await luis.post(`/api/solicitudes/${solicitud.id}/adjuntos`).attach("archivo", PNG_MINIMO, "evidencia.png");
    assert.equal(evidencia.status, 201);

    const cerrada = await registrar("cg");
    await avanzar(cerrada.id, "cerrada");
    const cliente = await como("cg");
    const tarde = await cliente.post(`/api/solicitudes/${cerrada.id}/adjuntos`).attach("archivo", PNG_MINIMO, "tarde.png");
    assert.equal(tarde.status, 409);
});
