import { useState } from "react";
import { Aviso, Campo, Modal } from "./ui.jsx";
import { erroresDeApi, hayErrores } from "../utils/validaciones.js";

function valorInicial(campo, inicial) {
    const previo = inicial?.[campo.nombre];
    if (campo.tipo === "checkbox") return previo ?? campo.porDefecto ?? true;
    return previo === null || previo === undefined ? (campo.porDefecto ?? "") : String(previo);
}

export function FormularioModal({ titulo, campos, inicial, textoGuardar = "Guardar", alGuardar, alCerrar }) {
    const [valores, setValores] = useState(() => Object.fromEntries(campos.map((campo) => [campo.nombre, valorInicial(campo, inicial)])));
    const [errores, setErrores] = useState({});
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);

    function cambiar(campo, evento) {
        const valor = campo.tipo === "checkbox" ? evento.target.checked : evento.target.value;
        setValores((previos) => ({ ...previos, [campo.nombre]: valor }));
    }

    async function enviar(evento) {
        evento.preventDefault();
        const nuevos = {};
        for (const campo of campos) {
            nuevos[campo.nombre] = campo.validar ? campo.validar(valores[campo.nombre], valores) : "";
        }
        setErrores(nuevos);
        setMensaje("");
        if (hayErrores(nuevos)) return;
        setEnviando(true);
        try {
            await alGuardar(valores);
        } catch (fallo) {
            setMensaje(fallo.message);
            setErrores(erroresDeApi(fallo));
            setEnviando(false);
        }
    }

    return (
        <Modal titulo={titulo} alCerrar={alCerrar}>
            <form className="formulario" onSubmit={enviar} noValidate>
                <Aviso tipo="error">{mensaje}</Aviso>
                {campos.map((campo) => {
                    if (campo.visible && !campo.visible(valores)) return null;
                    return (
                        <Campo key={campo.nombre} etiqueta={campo.etiqueta} error={errores[campo.nombre]} ayuda={campo.ayuda} requerido={campo.requerido}>
                            {(props) => {
                                if (campo.tipo === "select") {
                                    return (
                                        <select {...props} value={valores[campo.nombre]} onChange={(evento) => cambiar(campo, evento)} disabled={campo.deshabilitado}>
                                            <option value="">Seleccione…</option>
                                            {campo.opciones.map((opcion) => (
                                                <option key={opcion.valor} value={opcion.valor}>
                                                    {opcion.texto}
                                                </option>
                                            ))}
                                        </select>
                                    );
                                }
                                if (campo.tipo === "checkbox") {
                                    return <input {...props} type="checkbox" style={{ width: "auto", alignSelf: "flex-start" }} checked={valores[campo.nombre]} onChange={(evento) => cambiar(campo, evento)} />;
                                }
                                return <input {...props} type={campo.tipo ?? "text"} autoComplete={campo.tipo === "password" ? "new-password" : "off"} value={valores[campo.nombre]} onChange={(evento) => cambiar(campo, evento)} />;
                            }}
                        </Campo>
                    );
                })}
                <div className="acciones-formulario">
                    <button type="button" className="boton boton-secundario" onClick={alCerrar} disabled={enviando}>
                        Cancelar
                    </button>
                    <button type="submit" className="boton boton-primario" disabled={enviando}>
                        {enviando ? "Guardando…" : textoGuardar}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
