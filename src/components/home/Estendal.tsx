import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useColunas } from "@/hooks/useColunas";
import Carro from "@/components/Carro";
import { useComprar } from "@/components/home/Cartao";
import Coracao from "@/components/home/Coracao";
import { useArrasto } from "@/hooks/useArrasto";
import { kz, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Estendal: os produtos são etiquetas presas por molas a uma corda, que
// balançam quando se arrasta a fila. Cada etiqueta: foto, preço e nome.
// ─────────────────────────────────────────────────────────────────────────

const display = { fontFamily: "'Space Grotesk', sans-serif" };

export interface Tom { fundo: string; tinta: string }
const TONS: Record<string, Tom> = {
  relogios: { fundo: "#F8EBC2", tinta: "#7A5200" },
  smartwatches: { fundo: "#DFE8FB", tinta: "#1E3A8A" },
  audio: { fundo: "#EBE3F9", tinta: "#4C2889" },
  calcado: { fundo: "#FCE2CF", tinta: "#9A3B12" },
  "casacos-hoodies": { fundo: "#DCEEE2", tinta: "#14532D" },
  "malas-acessorios": { fundo: "#F9DFDC", tinta: "#8A1C2B" },
  electrodomesticos: { fundo: "#D9EEF3", tinta: "#0E4F63" },
  computadores: { fundo: "#E4E8EF", tinta: "#1F2937" },
  gaming: { fundo: "#E0ECD9", tinta: "#2F4F1F" },
  cozinha: { fundo: "#DEEBF2", tinta: "#1F4E63" },
  moda: { fundo: "#F3E6D6", tinta: "#6B4322" },
  beleza: { fundo: "#FAE0E8", tinta: "#8E1B4C" },
};
const RODA = ["moda", "cozinha", "gaming", "audio", "beleza", "computadores"];
export const tomDe = (chave: string, n = 0): Tom => TONS[chave] || TONS[RODA[n % RODA.length]];

const FORMA = "polygon(18px 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 0 100%, 0 18px)";

const Corda = () => (
  <svg aria-hidden viewBox="0 0 100 26" preserveAspectRatio="none" className="absolute left-0 top-0 w-full h-[26px]">
    <path d="M0 6 Q50 26 100 6" fill="none" stroke="#9A7650" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
  </svg>
);

const Mola = () => (
  <span aria-hidden className="absolute left-1/2 -translate-x-1/2 -top-[18px] z-10 w-[12px] h-[30px] rounded-[3px]"
    style={{ background: "linear-gradient(90deg,#E8C08A 0 44%,#8a5a2b 44% 56%,#D2A061 56%)", boxShadow: "0 2px 3px rgba(60,30,5,.3)" }}>
    <span className="absolute -inset-x-[1px] top-[11px] h-[4px] rounded-full bg-[#8d8d8d]" />
  </span>
);

// Parte que balança: mola + etiqueta
const Pendurado = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <div className="relative flex-1 flex flex-col motion-reduce:!transform-none"
    style={{ transform: `rotate(calc(var(--vento, 0deg) + ${n % 2 ? 0.7 : -0.7}deg))`, transformOrigin: "50% -10px", transition: "transform .6s cubic-bezier(.34,2.4,.5,1)" }}>
    <Mola />
    {children}
  </div>
);

const Etiqueta = ({ p, n, tom }: { p: P; n: number; tom: Tom }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const antes = p.old_price && p.old_price > p.price ? p.old_price : null;
  const desconto = antes ? Math.round((1 - p.price / antes) * 100) : p.discount_percent;
  return (
    <div className="relative flex-shrink-0 w-[168px] md:w-[var(--w,204px)] px-1.5 pt-[26px] flex flex-col snap-start">
      <Corda />
      <Pendurado n={n}>
        <div data-produto role="link" tabIndex={0} onClick={abrir} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) abrir(); }}
          className="relative flex-1 cursor-pointer pb-2.5" style={{ background: tom.fundo, clipPath: FORMA }}>
          <span aria-hidden className="block mx-auto pt-2 w-2.5"><span className="block w-2.5 h-2.5 rounded-full bg-white" /></span>
          <div className="relative mx-2 mt-1.5 aspect-square rounded-[8px] bg-white">
            <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" decoding="async" draggable={false} className="w-full h-full object-contain p-2" />
            <Coracao id={p.id} titulo={p.title} className="top-1 right-1" />
            <button onClick={comprar} disabled={ocupado} aria-label={`Pôr ${p.title} no carrinho`}
              className="absolute right-1.5 bottom-1.5 w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-[0_3px_10px_rgba(60,30,5,0.22)] active:scale-90 transition-transform">
              <Carro tipo={feito ? "junto" : "juntar"} className="h-[19px]" />
            </button>
          </div>
          <div className="px-2.5 pt-2">
            <p className="text-[19px] md:text-[22px] font-bold leading-none whitespace-nowrap text-[#14100c]" style={display}>{kz(p.price)}</p>
            <p className="mt-1 h-[16px] flex items-center gap-1.5 whitespace-nowrap text-[11.5px]">
              {antes && <span className="text-gray-500 line-through">{kz(antes)}</span>}
              {!!desconto && <span className="font-extrabold" style={{ color: tom.tinta }}>-{desconto}%</span>}
            </p>
            <h3 className="mt-0.5 text-[13px] md:text-[14px] leading-snug text-[#3a332e] truncate">{p.title}</h3>
          </div>
        </div>
      </Pendurado>
    </div>
  );
};

const Estendal = ({ items, tom, fim }: {
  items: P[]; tom: Tom | ((p: P) => Tom); fim?: { t: string; abrir: () => void };
}) => {
  const arrasto = useArrasto<HTMLDivElement>();
  const corFim = typeof tom === "function" ? "#4a2812" : tom.tinta;
  const el = useRef<HTMLDivElement | null>(null);
  const antes = useRef(0);
  const parar = useRef(0);

  // No computador cabem etiquetas inteiras, com setas para ver as outras
  const grande = typeof window !== "undefined" && window.innerWidth >= 768;
  const [medir, cols] = useColunas(196, 0);
  const total = items.length + (fim ? 1 : 0);
  const prender = useCallback((no: HTMLDivElement | null) => { el.current = no; arrasto(no); medir(no); }, [arrasto, medir]);
  const passar = (d: number) => el.current?.scrollBy({ left: d * el.current.clientWidth, behavior: "smooth" });
  const seta = "hidden md:flex absolute top-1/2 z-10 w-11 h-11 rounded-full bg-white border border-[#EADFD0] shadow-lg items-center justify-center text-[#2B1A10] hover:bg-[#FFF6EC]";

  const vento = (graus: number, dura: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.current?.style.setProperty("--vento", `${graus}deg`);
    window.clearTimeout(parar.current);
    parar.current = window.setTimeout(() => el.current?.style.setProperty("--vento", "0deg"), dura);
  };

  useEffect(() => () => window.clearTimeout(parar.current), []);

  return (
    <div className="relative">
    <div
      ref={prender}
      style={grande && cols ? ({ "--w": `calc(100% / ${cols})` } as React.CSSProperties) : undefined}
      onScroll={(e) => {
        const x = e.currentTarget.scrollLeft;
        vento(Math.max(-6, Math.min(6, (antes.current - x) * 0.2)), 90);
        antes.current = x;
      }}
      className="flex items-stretch overflow-x-auto scrollbar-hide snap-x -mx-3 px-1.5 scroll-px-1.5 md:mx-0 md:px-0 md:scroll-px-0 pb-3"
    >
      {items.map((p, n) => (
        <Etiqueta key={p.id} p={p} n={n} tom={typeof tom === "function" ? tom(p) : tom} />
      ))}
      {fim && (
        <div className="relative flex-shrink-0 w-[140px] md:w-[var(--w,170px)] px-1.5 pt-[26px] flex flex-col snap-start">
          <Corda />
          <Pendurado n={items.length}>
            <button onClick={fim.abrir} className="flex-1 flex flex-col items-center justify-center gap-3 px-3 text-center text-white" style={{ background: corFim, clipPath: FORMA }}>
              <span className="text-[17px] font-bold leading-tight" style={display}>{fim.t}</span>
              <span className="w-11 h-11 rounded-full bg-white flex items-center justify-center"><ArrowRight className="w-5 h-5" style={{ color: corFim }} /></span>
            </button>
          </Pendurado>
        </div>
      )}
    </div>
      {grande && cols > 0 && total > cols && (
        <>
          <button type="button" aria-label="Peças anteriores" onClick={() => passar(-1)} className={`${seta} -left-3`}><ChevronLeft className="w-5 h-5" /></button>
          <button type="button" aria-label="Mais peças" onClick={() => passar(1)} className={`${seta} -right-3`}><ChevronRight className="w-5 h-5" /></button>
        </>
      )}
    </div>
  );
};

export default Estendal;
