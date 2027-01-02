import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Smartphone } from "lucide-react";
import { EBOOK_INTIMO, useEbooks } from "@/lib/digitais";
import CartaoEbook from "./CartaoEbook";

// A estante da página inicial: passa um livro de cada vez enquanto está à vista
// e pára assim que a pessoa lhe toca.
const Estante = ({ className = "" }: { className?: string }) => {
  const navigate = useNavigate();
  const { data = [] } = useEbooks();
  const fila = useRef<HTMLDivElement>(null);
  const parada = useRef(false);

  useEffect(() => {
    const el = fila.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let aVista = false;
    const olho = new IntersectionObserver(([e]) => { aVista = e.isIntersecting; }, { threshold: 0.5 });
    olho.observe(el);
    const t = window.setInterval(() => {
      if (!aVista || parada.current || document.hidden) return;
      const passo = (el.firstElementChild as HTMLElement | null)?.offsetWidth || 150;
      const fim = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      el.scrollTo({ left: fim ? 0 : el.scrollLeft + passo + 14, behavior: "smooth" });
    }, 3500);
    return () => { window.clearInterval(t); olho.disconnect(); };
  }, [data.length]);

  if (!data.length) return null;
  return (
    <section aria-label="Livraria digital" className={`overflow-hidden rounded-[6px] text-white ${className}`} style={{ background: "radial-gradient(120% 90% at 15% 0%,#2a4066 0%,#17263d 45%,#0d1626 100%)" }}>
      <div className="flex items-end justify-between gap-3 px-3.5 pt-4 md:px-6 md:pt-5">
        <div className="min-w-0">
          <h2 className="text-[20px] font-extrabold leading-tight md:text-[26px]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>Livraria digital</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-white/70"><Smartphone className="h-3.5 w-3.5 shrink-0" /> {data.length} e-books para ler no ecrã</p>
        </div>
        <button onClick={() => navigate("/ebooks")} className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-[#f1c66b]">Ver todos <ArrowRight className="h-4 w-4" /></button>
      </div>
      <div ref={fila} onPointerDown={() => { parada.current = true; }} onWheel={() => { parada.current = true; }}
        className="mt-3 flex gap-3.5 overflow-x-auto scrollbar-hide px-3.5 pb-4 md:px-6 md:pb-6">
        {data.filter((p) => !EBOOK_INTIMO.test(p.title)).slice(0, 20).map((p) => <CartaoEbook key={p.id} p={p} escuro className="w-[132px] shrink-0 md:w-[168px]" />)}
      </div>
    </section>
  );
};

export default Estante;
