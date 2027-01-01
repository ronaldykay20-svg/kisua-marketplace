// Movimento do site: leve, sem bibliotecas, e desligado para quem pede
// menos animações no telefone.
import { useLayoutEffect, useRef } from "react";

export const semMovimento = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Um só observador para a página toda
let observador: IntersectionObserver | null = null;
const observar = () =>
  (observador ||= new IntersectionObserver((entradas) => {
    // Os que aparecem ao mesmo tempo entram um a seguir ao outro
    entradas.filter((e) => e.isIntersecting).forEach((e, i) => {
      const el = e.target as HTMLElement;
      el.style.animationDelay = `${Math.min(i, 5) * 60}ms`;
      el.dataset.rev = "visto";
      observador!.unobserve(el);
    });
  }, { rootMargin: "0px 0px -32px 0px" }));

// Faz o elemento entrar a subir quando chega ao ecrã. O que já está visível
// ao abrir a página não se mexe, para nada piscar.
export function useRevelar<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || semMovimento() || !("IntersectionObserver" in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.rev = "oculto";
    observar().observe(el);
    return () => { observador?.unobserve(el); delete el.dataset.rev; };
  }, []);
  return ref;
}

// A foto do produto "voa" até ao carrinho visível no ecrã
export function voarParaCarrinho(origem: HTMLImageElement | null | undefined) {
  if (!origem || semMovimento() || !origem.animate) return;
  const destino = [...document.querySelectorAll<HTMLElement>("[data-cesto]")].find((d) => d.getBoundingClientRect().width > 0);
  if (!destino) return;
  const a = origem.getBoundingClientRect();
  const b = destino.getBoundingClientRect();
  if (!a.width) return;
  const foto = document.createElement("img");
  foto.src = origem.currentSrc || origem.src;
  foto.alt = "";
  foto.setAttribute("aria-hidden", "true");
  Object.assign(foto.style, {
    position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`,
    objectFit: "contain", background: "#fff", borderRadius: "50%", zIndex: "100", pointerEvents: "none",
    boxShadow: "0 8px 24px rgba(43,26,16,0.3)",
  });
  document.body.appendChild(foto);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const voo = foto.animate([
    { transform: "translate(0,0) scale(0.8)", opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 60}px) scale(0.45)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.4 },
  ], { duration: 650, easing: "cubic-bezier(.45,.05,.35,1)" });
  voo.onfinish = voo.oncancel = () => {
    foto.remove();
    destino.animate([{ transform: "scale(1)" }, { transform: "scale(1.45)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" });
  };
}
