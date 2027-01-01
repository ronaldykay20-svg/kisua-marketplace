import { useCallback, useRef } from "react";

// Permite arrastar uma fila horizontal com o rato no computador. No
// telemóvel o dedo já faz isto sozinho. Depois de arrastar, o clique que o
// browser dispara é anulado, para não abrir o produto sem querer.
export function useArrasto<T extends HTMLElement>() {
  const limpar = useRef<() => void>();
  return useCallback((el: T | null) => {
    limpar.current?.();
    if (!el) return;
    let x0 = 0, s0 = 0, activo = false, mexeu = false;
    const baixar = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      activo = true; mexeu = false; x0 = e.clientX; s0 = el.scrollLeft;
    };
    const mover = (e: PointerEvent) => {
      if (!activo) return;
      const d = e.clientX - x0;
      if (Math.abs(d) > 6) { mexeu = true; el.style.scrollSnapType = "none"; el.scrollLeft = s0 - d; }
    };
    const largar = () => { activo = false; el.style.scrollSnapType = ""; };
    const clique = (e: MouseEvent) => { if (mexeu) { e.preventDefault(); e.stopPropagation(); mexeu = false; } };
    const semFantasma = (e: Event) => e.preventDefault();
    el.addEventListener("pointerdown", baixar);
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", largar);
    el.addEventListener("click", clique, true);
    el.addEventListener("dragstart", semFantasma);
    limpar.current = () => {
      el.removeEventListener("pointerdown", baixar);
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", largar);
      el.removeEventListener("click", clique, true);
      el.removeEventListener("dragstart", semFantasma);
    };
  }, []);
}
