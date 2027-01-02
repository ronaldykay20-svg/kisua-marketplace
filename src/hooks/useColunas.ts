import { useEffect, useState } from "react";

// Quantos cartões cabem numa linha desta caixa, cada um com pelo menos
// "min" píxeis. Serve para mostrar só linhas completas, sem buracos.
export const useColunas = (min: number, gap = 12) => {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [cols, setCols] = useState(0);
  useEffect(() => {
    if (!el) return;
    const medir = () => setCols(Math.max(1, Math.floor((el.clientWidth + gap) / (min + gap))));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el, min, gap]);
  return [setEl, cols] as const;
};
