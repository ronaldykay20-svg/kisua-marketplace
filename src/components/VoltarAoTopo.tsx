import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { semMovimento } from "@/lib/movimento";

// Botão para subir: aparece depois de deslizar bastante, e o anel mostra
// quanto da página já passou.
const VoltarAoTopo = () => {
  const [visivel, setVisivel] = useState(false);
  const anel = useRef<SVGCircleElement>(null);

  useEffect(() => {
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      const y = window.scrollY;
      setVisivel(y > 1200);
      const total = document.documentElement.scrollHeight - window.innerHeight;
      anel.current?.setAttribute("stroke-dashoffset", String(100 - (total > 0 ? Math.min(100, (y / total) * 100) : 0)));
    };
    const aoDeslizar = () => { if (!pedido) pedido = requestAnimationFrame(medir); };
    window.addEventListener("scroll", aoDeslizar, { passive: true });
    medir();
    return () => { window.removeEventListener("scroll", aoDeslizar); cancelAnimationFrame(pedido); };
  }, []);

  return (
    <button type="button" aria-label="Voltar ao topo" tabIndex={visivel ? 0 : -1} aria-hidden={!visivel}
      onClick={() => window.scrollTo({ top: 0, behavior: semMovimento() ? "auto" : "smooth" })}
      className="fixed left-3 bottom-[calc(70px+env(safe-area-inset-bottom))] md:left-6 md:bottom-6 z-[44] w-11 h-11 rounded-full bg-white shadow-[0_4px_16px_rgba(43,26,16,0.25)] flex items-center justify-center text-[#E8531F] transition-all duration-300 active:scale-90"
      style={{ opacity: visivel ? 1 : 0, transform: visivel ? "none" : "translateY(16px)", pointerEvents: visivel ? "auto" : "none" }}>
      <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 w-full h-full -rotate-90">
        <circle cx="18" cy="18" r="16" fill="none" stroke="#F0E8DD" strokeWidth="2.5" />
        <circle ref={anel} cx="18" cy="18" r="16" fill="none" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" pathLength={100} strokeDasharray="100" strokeDashoffset="100" />
      </svg>
      <ArrowUp className="relative w-5 h-5" strokeWidth={2.6} />
    </button>
  );
};

export default VoltarAoTopo;
