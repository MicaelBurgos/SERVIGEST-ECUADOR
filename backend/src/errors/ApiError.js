export class ApiError extends Error {
    constructor(status, codigo, mensaje, detalles) {
        super(mensaje);
        this.status = status;
        this.codigo = codigo;
        this.detalles = detalles;
    }
}
