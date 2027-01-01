import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Cartao from "@/components/home/Cartao";
import { getViewedCategories } from "@/lib/recentBrowsing";
import { semExemplo, paginaLoja, type Loja, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Lista de produtos que não acaba: filtros no topo, mais produtos à medida
// que se desce e, pelo meio, uma faixa com a capa de uma loja.
// ─────────────────────────────────────────────────────────────────────────

export interface Filtro { id: string; nome: string; passa: (p: P) => boolean }

const BASE: Filtro[] = [
  { id: "tudo", nome: "Para ti", passa: () => true },
  { id: "promo", nome: "Promoções", passa: (p) => (p.discount_percent || 0) > 0 },
  { id: "gratis", nome: "Entrega grátis", passa: (p) => !!p.free_shipping },
  { id: "barato", nome: "Até 10 000 Kz", passa: (p) => p.price <= 10000 },
];
const PASSO = 12;
const CADA = 12;

// Alterna lojas para não saírem produtos seguidos da mesma, e puxa para a
// frente as categorias que a pessoa viu há pouco.
function misturar(items: P[], vistas: string[]) {
  const grupos = new Map<string, P[]>();
  items.forEach((p) => {
    const k = p.seller_id || p.company_id || "";
    const g = grupos.get(k);
    if (g) g.push(p); else grupos.set(k, [p]);
  });
  const filas = [...grupos.values()].map((g) => [...g].sort((a, b) => a.id.localeCompare(b.id)));
  const out: P[] = [];
  for (let i = 0; out.length < items.length; i++) filas.forEach((f) => { if (f[i]) out.push(f[i]); });
  const peso = (p: P) => { const n = vistas.indexOf(p.category_id || ""); return n < 0 ? 99 : n; };
  const dePerto = out.filter((p) => peso(p) < 3).slice(0, 4);
  return [...dePerto, ...out.filter((p) => !dePerto.includes(p))];
}

const Faixa = ({ l }: { l: Loja }) => {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(paginaLoja(l))} className="col-span-full relative h-[120px] md:h-[170px] rounded-lg overflow-hidden text-left bg-[#3D1C08]">
      {l.cover_url && <img src={l.cover_url} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 px-3 py-2 bg-black/55 text-white">
        <img src={l.logo_url || "/placeholder.svg"} alt="" loading="lazy" className="w-9 h-9 rounded-full object-cover border-2 border-white" />
        <span className="flex-1 min-w-0 text-[14px] font-extrabold truncate">{semExemplo(l.name)}</span>
        <span className="h-8 px-3 rounded-md bg-[#F97316] text-[12.5px] font-extrabold flex items-center">Ver loja</span>
      </span>
    </button>
  );
};

const Feed = ({ products, lojas, extra = [], titulo = "Mais para descobrir", escolhido, onEscolher, className = "" }: {
  products: P[]; lojas: Loja[]; extra?: Filtro[]; titulo?: string;
  escolhido?: string; onEscolher?: (id: string) => void; className?: string;
}) => {
  const [proprio, setProprio] = useState("tudo");
  const id = escolhido ?? proprio;
  const escolher = onEscolher ?? setProprio;
  const [n, setN] = useState(PASSO);
  const [vistas] = useState(getViewedCategories);
  const topo = useRef<HTMLElement>(null);
  const [fim, setFim] = useState<HTMLDivElement | null>(null);
  const filtros = [...BASE, ...extra];
  const filtro = filtros.find((f) => f.id === id) || BASE[0];

  const lista = useMemo(() => misturar(products.filter(filtro.passa), vistas), [products, filtro.id, vistas]);

  useEffect(() => { setN(PASSO); }, [id]);

  useEffect(() => {
    if (!fim || n >= lista.length) return;
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) setN((v) => v + PASSO); }, { rootMargin: "600px" });
    o.observe(fim);
    return () => o.disconnect();
  }, [fim, n, lista.length]);

  // Os atalhos da página inicial pedem um filtro por este evento
  useEffect(() => {
    const ouvir = (e: Event) => {
      escolher((e as CustomEvent<string>).detail);
      requestAnimationFrame(() => topo.current?.scrollIntoView({ behavior: "smooth" }));
    };
    window.addEventListener("zangu:filtro", ouvir);
    return () => window.removeEventListener("zangu:filtro", ouvir);
  }, [escolher]);

  if (!products.length) return null;
  const visiveis = lista.slice(0, n);

  return (
    <section ref={topo} aria-label={titulo} className={`scroll-mt-28 ${className}`}>
      <h2 className="flex items-center gap-2 text-[17px] md:text-[21px] font-extrabold text-[#2B1A10]">
        <span aria-hidden className="h-[3px] flex-1 rounded-full bg-[#F97316]" />
        {titulo}
        <span aria-hidden className="h-[3px] flex-1 rounded-full bg-[#F97316]" />
      </h2>
      <div className="flex gap-2 overflow-x-auto scrollbar-hide py-3 md:justify-center">
        {filtros.map((f) => (
          <button key={f.id} onClick={() => escolher(f.id)} aria-pressed={f.id === filtro.id}
            className={`flex-shrink-0 h-9 px-3.5 rounded-md text-[13px] font-bold border ${f.id === filtro.id ? "bg-[#2B1A10] border-[#2B1A10] text-white" : "bg-white border-[#E5DACB] text-[#3D1C08]"}`}>
            {f.nome}
          </button>
        ))}
      </div>
      {!lista.length && <p className="py-8 text-center text-[14px] text-gray-500">Não há produtos neste filtro.</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6 gap-x-2 gap-y-4 md:gap-x-3">
        {visiveis.map((p, i) => {
          const faixa = i > 0 && i % CADA === 0 && lojas.length ? lojas[(i / CADA - 1) % lojas.length] : null;
          return (
            <div key={p.id} className="contents">
              {faixa && <Faixa l={faixa} />}
              <Cartao p={p} grelha />
            </div>
          );
        })}
      </div>
      {n < lista.length
        ? <div ref={setFim} className="py-6 text-center text-[13px] text-gray-400">A carregar mais…</div>
        : lista.length > PASSO && <p className="py-6 text-center text-[13px] text-gray-400">Viste tudo.</p>}
    </section>
  );
};

export default Feed;
