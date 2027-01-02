// Movimento do site: leve, sem bibliotecas, e desligado para quem pede
// menos animações no telefone.
export const semMovimento = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

// Nos telemóveis nenhum vídeo da página arranca sozinho: só quando se toca.
export const videoSozinho = () =>
  typeof window.matchMedia === "function" && !window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
