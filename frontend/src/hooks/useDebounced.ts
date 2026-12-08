import { useEffect, useState } from "react";

// Atrasa a atualização de um valor (ex.: texto digitado em filtro) para não consultar a API a cada tecla.
export function useDebounced<T>(value: T, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
