import { useCallback, useEffect, useRef, useState } from "react";

export function useConsulta(funcion, dependencias = []) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const [cargando, setCargando] = useState(true);
    const version = useRef(0);

    const ejecutar = useCallback(async () => {
        const actual = ++version.current;
        setCargando(true);
        setError(null);
        try {
            const resultado = await funcion();
            if (actual === version.current) setDatos(resultado);
        } catch (fallo) {
            if (actual === version.current) setError(fallo);
        } finally {
            if (actual === version.current) setCargando(false);
        }
    }, dependencias);

    useEffect(() => {
        ejecutar();
        return () => {
            version.current++;
        };
    }, [ejecutar]);

    return { datos, error, cargando, recargar: ejecutar, setDatos };
}
