import { useEffect, useState } from "react";

export function useRetardo(valor, milisegundos = 350) {
    const [retardado, setRetardado] = useState(valor);
    useEffect(() => {
        const temporizador = setTimeout(() => setRetardado(valor), milisegundos);
        return () => clearTimeout(temporizador);
    }, [valor, milisegundos]);
    return retardado;
}
