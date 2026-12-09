import { useEffect, useId, useRef } from "react";
import { capitalizar } from "../utils/formato.js";

export function Cargando({ texto = "Cargando…" }) {
    return (
        <div className="estado estado-cargando" role="status" aria-live="polite">
            <span className="rueda" aria-hidden="true" />
            <span>{texto}</span>
        </div>
    );
}

export function CajaError({ error, alReintentar }) {
    return (
        <div className="estado estado-error" role="alert">
            <strong>No se pudo completar la operación</strong>
            <span>{error?.message ?? "Ocurrió un error inesperado"}</span>
            {alReintentar && (
                <button type="button" className="boton boton-secundario" onClick={alReintentar}>
                    Reintentar
                </button>
            )}
        </div>
    );
}

export function Vacio({ titulo = "Sin resultados", detalle, children }) {
    return (
        <div className="estado estado-vacio">
            <strong>{titulo}</strong>
            {detalle && <span>{detalle}</span>}
            {children}
        </div>
    );
}

export function Estado({ cargando, error, alReintentar, vacio, tituloVacio, detalleVacio, children }) {
    if (cargando) return <Cargando />;
    if (error) return <CajaError error={error} alReintentar={alReintentar} />;
    if (vacio) return <Vacio titulo={tituloVacio} detalle={detalleVacio} />;
    return children;
}

export function Aviso({ tipo = "info", children }) {
    if (!children) return null;
    return (
        <div className={`aviso aviso-${tipo}`} role={tipo === "error" ? "alert" : "status"}>
            {children}
        </div>
    );
}

export function Insignia({ valor, clase }) {
    if (!valor) return <span className="insignia">—</span>;
    const sufijo = clase ?? valor.replace(/\s+/g, "-").normalize("NFD").replace(/[̀-ͯ]/g, "");
    return <span className={`insignia insignia-${sufijo}`}>{capitalizar(String(valor).replaceAll("_", " "))}</span>;
}

export function Campo({ etiqueta, error, ayuda, children, requerido }) {
    const id = useId();
    const control = children({ id, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined });
    return (
        <div className={`campo${error ? " campo-con-error" : ""}`}>
            <label htmlFor={id}>
                {etiqueta}
                {requerido && <span className="requerido" aria-hidden="true"> *</span>}
            </label>
            {control}
            {ayuda && !error && <small className="ayuda">{ayuda}</small>}
            {error && (
                <small id={`${id}-error`} className="mensaje-error" role="alert">
                    {error}
                </small>
            )}
        </div>
    );
}

export function Paginacion({ paginacion, alCambiar }) {
    if (!paginacion || paginacion.paginas <= 1) return null;
    return (
        <nav className="paginacion" aria-label="Paginación">
            <button type="button" className="boton boton-secundario" disabled={paginacion.page <= 1} onClick={() => alCambiar(paginacion.page - 1)}>
                Anterior
            </button>
            <span>
                Página {paginacion.page} de {paginacion.paginas} · {paginacion.total} registros
            </span>
            <button type="button" className="boton boton-secundario" disabled={paginacion.page >= paginacion.paginas} onClick={() => alCambiar(paginacion.page + 1)}>
                Siguiente
            </button>
        </nav>
    );
}

export function Modal({ titulo, alCerrar, children, ancho }) {
    const caja = useRef(null);
    const idTitulo = useId();

    useEffect(() => {
        const previo = document.activeElement;
        caja.current?.focus();
        const alTecla = (evento) => {
            if (evento.key === "Escape") alCerrar();
        };
        document.addEventListener("keydown", alTecla);
        return () => {
            document.removeEventListener("keydown", alTecla);
            previo?.focus?.();
        };
    }, [alCerrar]);

    return (
        <div className="modal-fondo" onMouseDown={(evento) => evento.target === evento.currentTarget && alCerrar()}>
            <div className="modal" role="dialog" aria-modal="true" aria-labelledby={idTitulo} tabIndex={-1} ref={caja} style={ancho ? { maxWidth: ancho } : undefined}>
                <header className="modal-cabecera">
                    <h2 id={idTitulo}>{titulo}</h2>
                    <button type="button" className="boton-icono" onClick={alCerrar} aria-label="Cerrar">
                        ×
                    </button>
                </header>
                <div className="modal-cuerpo">{children}</div>
            </div>
        </div>
    );
}

export function Confirmar({ titulo, mensaje, textoAccion = "Confirmar", peligro, ocupado, alConfirmar, alCancelar }) {
    return (
        <Modal titulo={titulo} alCerrar={alCancelar} ancho="440px">
            <p>{mensaje}</p>
            <div className="acciones-formulario">
                <button type="button" className="boton boton-secundario" onClick={alCancelar} disabled={ocupado}>
                    Cancelar
                </button>
                <button type="button" className={`boton ${peligro ? "boton-peligro" : "boton-primario"}`} onClick={alConfirmar} disabled={ocupado}>
                    {ocupado ? "Procesando…" : textoAccion}
                </button>
            </div>
        </Modal>
    );
}

export function CabeceraPagina({ titulo, descripcion, children }) {
    return (
        <div className="cabecera-pagina">
            <div>
                <h1>{titulo}</h1>
                {descripcion && <p className="descripcion">{descripcion}</p>}
            </div>
            {children && <div className="acciones-cabecera">{children}</div>}
        </div>
    );
}
