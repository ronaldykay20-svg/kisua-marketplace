import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, ShoppingCart } from "lucide-react";
import { useComprar } from "@/components/home/Cartao";
import Coracao from "@/components/home/Coracao";
import { useArrasto } from "@/hooks/useArrasto";
import { kz, semExemplo, paginaLoja, type P, type Loja } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Estendal: os produtos são etiquetas presas por molas a uma corda. Ao
// arrastar a fila, as etiquetas balançam. Cada etiqueta mostra onde o preço
// fica entre os produtos do mesmo tipo e tem um talão para levar.
// ─────────────────────────────────────────────────────────────────────────

const LINK = "#0053E2";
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

// Onde o preço fica entre os produtos da mesma categoria
export interface Nivel { n: number; t: string; curto: string }
export const nivelDePreco = (products: P[]) => {
  const porCat = new Map<string, number[]>();
  products.forEach((p) => {
    if (!p.category_id) return;
    const g = porCat.get(p.category_id);
    if (g) g.push(Number(p.price)); else porCat.set(p.category_id, [Number(p.price)]);
  });
  porCat.forEach((g) => g.sort((a, b) => a - b));
  return (p: P): Nivel | null => {
    const g = p.category_id ? porCat.get(p.category_id) : undefined;
    if (!g || g.length < 4 || g[0] === g[g.length - 1]) return null;
    const r = Math.min(1, g.filter((v) => v < Number(p.price)).length / (g.length - 1));
    const [t, curto] = r <= 0.25 ? ["Dos mais em conta", "em conta"] : r < 0.7 ? ["Preço médio", "médio"] : ["Gama alta", "topo"];
    return { n: 1 + Math.round(r * 4), t, curto };
  };
};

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

const Etiqueta = ({ p, n, tom, loja, nivel }: { p: P; n: number; tom: Tom; loja?: Loja; nivel: Nivel | null }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const poupa = p.old_price && p.old_price > p.price ? p.old_price - p.price : 0;
  return (
    <div className="relative flex-shrink-0 w-[178px] md:w-[214px] px-1.5 pt-[26px] flex flex-col snap-start">
      <Corda />
      <Pendurado n={n}>
        <div role="link" tabIndex={0} onClick={abrir} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) abrir(); }}
          className="relative flex-1 flex flex-col cursor-pointer" style={{ background: tom.fundo, clipPath: FORMA }}>
          <div className="relative aspect-square" style={{ background: "radial-gradient(circle at 50% 52%, #fff 0 48%, rgba(255,255,255,0) 72%)" }}>
            <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" decoding="async" draggable={false} className="w-full h-full object-contain p-2.5 pt-4 mix-blend-multiply" />
            <Coracao id={p.id} titulo={p.title} className="top-2 right-2" />
          </div>

          <div className="px-2.5 pb-1">
            <p className="text-[20px] md:text-[23px] font-bold leading-none whitespace-nowrap" style={{ ...display, color: "#14100c" }}>{kz(p.price)}</p>
            <p className="mt-1 h-[17px] flex items-center gap-1.5 whitespace-nowrap">
              {poupa > 0 && (
                <>
                  <span className="px-1 rounded-[2px] text-[10.5px] font-extrabold text-white bg-[#158A4A]">Poupas {kz(poupa)}</span>
                  <span className="text-[10.5px] text-gray-500 line-through hidden md:inline">{kz(p.old_price!)}</span>
                </>
              )}
            </p>
            <h3 className="mt-1 min-h-[35px] text-[13px] md:text-[14px] font-semibold leading-snug text-[#1f1a16] line-clamp-2">{p.title}</h3>

            <div className="mt-1.5 min-h-[23px]">
              {nivel && (
                <div aria-label={`${nivel.t} entre os produtos do mesmo tipo`}>
                  <span aria-hidden className="flex gap-[2px]">
                    {[1, 2, 3, 4, 5].map((i) => <span key={i} className="h-[5px] flex-1 rounded-[1px]" style={{ background: i <= nivel.n ? tom.tinta : "rgba(0,0,0,0.13)" }} />)}
                  </span>
                  <span className="block mt-0.5 text-[11px] font-extrabold leading-tight" style={{ color: tom.tinta }}>{nivel.t}</span>
                </div>
              )}
            </div>

            <p className="mt-1 text-[11.5px] leading-tight text-gray-600 truncate">
              {p.total_reviews && p.rating
                ? <><span style={{ color: "#C27C0E" }}>★</span> {Number(p.rating).toFixed(1)} <span style={{ color: LINK }}>({p.total_reviews})</span></>
                : p.sales_count ? `${p.sales_count} vendidos` : "Acabou de chegar"}
              {p.zonaGratis && <span className="font-extrabold text-[#0F6B3A]"> · Entrega grátis</span>}
            </p>
            <p className="h-[17px] text-[11.5px] leading-tight truncate">
              {loja && (
                <button onClick={(e) => { e.stopPropagation(); navigate(paginaLoja(loja)); }} className="font-bold" style={{ color: LINK }}>{semExemplo(loja.name)}</button>
              )}
            </p>
          </div>

          {/* picotado */}
          <div aria-hidden className="relative mt-auto h-[14px]">
            <span className="absolute inset-x-3 top-1/2 border-t-2 border-dashed" style={{ borderColor: tom.tinta, opacity: 0.4 }} />
            <span className="absolute -left-[7px] top-0 w-[14px] h-[14px] rounded-full bg-white" />
            <span className="absolute -right-[7px] top-0 w-[14px] h-[14px] rounded-full bg-white" />
          </div>

          <button onClick={comprar} disabled={ocupado} aria-label={`Levar ${p.title}: pôr no carrinho`}
            className="h-11 w-full flex items-center justify-center gap-1.5 text-[13.5px] font-extrabold transition-transform duration-200 origin-left"
            style={{ color: feito ? "#fff" : tom.tinta, background: feito ? "#158A4A" : "transparent", transform: ocupado ? "rotate(3deg) translateY(3px)" : "none" }}>
            {feito ? <><Check className="w-4 h-4" />No carrinho</> : <><ShoppingCart className="w-4 h-4" />Levar</>}
          </button>
        </div>
      </Pendurado>
    </div>
  );
};

const Estendal = ({ items, tom, lojaDe, nivel, fim }: {
  items: P[]; tom: Tom | ((p: P) => Tom); lojaDe?: Map<string, Loja>; nivel?: (p: P) => Nivel | null;
  fim?: { t: string; abrir: () => void };
}) => {
  const arrasto = useArrasto<HTMLDivElement>();
  const corFim = typeof tom === "function" ? "#4a2812" : tom.tinta;
  const el = useRef<HTMLDivElement | null>(null);
  const antes = useRef(0);
  const parar = useRef(0);
  const [alvo, setAlvo] = useState<HTMLDivElement | null>(null);

  const vento = (graus: number, dura: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.current?.style.setProperty("--vento", `${graus}deg`);
    window.clearTimeout(parar.current);
    parar.current = window.setTimeout(() => el.current?.style.setProperty("--vento", "0deg"), dura);
  };

  // Um pequeno balanço quando a fila aparece no ecrã
  useEffect(() => {
    if (!alvo) return;
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { vento(4, 220); o.disconnect(); } }, { threshold: 0.5 });
    o.observe(alvo);
    return () => { o.disconnect(); window.clearTimeout(parar.current); };
  }, [alvo]);

  return (
    <div
      ref={(no) => { el.current = no; arrasto(no); if (no && no !== alvo) setAlvo(no); }}
      onScroll={(e) => {
        const x = e.currentTarget.scrollLeft;
        vento(Math.max(-6, Math.min(6, (antes.current - x) * 0.2)), 90);
        antes.current = x;
      }}
      className="flex items-stretch overflow-x-auto scrollbar-hide snap-x -mx-3 px-1.5 scroll-px-1.5 md:mx-0 md:px-0 md:scroll-px-0 pb-3"
    >
      {items.map((p, n) => (
        <Etiqueta key={p.id} p={p} n={n} tom={typeof tom === "function" ? tom(p) : tom} loja={lojaDe?.get((p.company_id || p.seller_id) ?? "")} nivel={nivel ? nivel(p) : null} />
      ))}
      {fim && (
        <div className="relative flex-shrink-0 w-[140px] md:w-[170px] px-1.5 pt-[26px] flex flex-col snap-start">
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
  );
};

export default Estendal;
