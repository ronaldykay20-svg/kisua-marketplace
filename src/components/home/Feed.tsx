import { useEffect, useMemo, useRef, useState } from "react";
import Cartao from "@/components/home/Cartao";
import { useFotosExtra } from "@/components/home/fotos";
import { getViewedCategories } from "@/lib/recentBrowsing";
import type { Cat, Loja, P } from "@/components/home/dados";
import { montarQuadros, QuadroGrande } from "@/components/home/Quadros";
import { useDeviceLayout } from "@/hooks/useDeviceLayout";
import { useColunas } from "@/hooks/useColunas";

// ─────────────────────────────────────────────────────────────────────────
// Lista de produtos que não acaba: filtros no topo e mais produtos à medida
// que se desce. Só produtos.
// ─────────────────────────────────────────────────────────────────────────

interface Filtro { id: string; nome: string; passa: (p: P) => boolean }

const BASE: Filtro[] = [
  { id: "tudo", nome: "Para ti", passa: () => true },
  { id: "promo", nome: "Promoções", passa: (p) => (p.discount_percent || 0) > 0 },
  { id: "gratis", nome: "Entrega grátis", passa: (p) => !!p.free_shipping },
  { id: "barato", nome: "Até 10 000 Kz", passa: (p) => p.price <= 10000 },
];
const PASSO = 12;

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

const Feed = ({ products, titulo = "Mais para descobrir", cats, lojas }: { products: P[]; titulo?: string; cats?: Cat[]; lojas?: Loja[] }) => {
  const [id, escolher] = useState("tudo");
  const [n, setN] = useState(PASSO);
  const [vistas] = useState(getViewedCategories);
  const topo = useRef<HTMLElement>(null);
  const [fim, setFim] = useState<HTMLDivElement | null>(null);
  const filtro = BASE.find((f) => f.id === id) || BASE[0];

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

  // No computador só linhas completas: nada de buracos no fim
  const [medir, cols] = useColunas(200, 12);
  const grande = typeof window !== "undefined" && window.innerWidth >= 768;
  // No computador é um mosaico: quadros grandes (2×2) no meio dos produtos
  const pc = useDeviceLayout() === "desktop";
  const quadros = useMemo(() => (pc && cats && lojas ? montarQuadros(products, cats, lojas) : []), [pc, products, cats, lojas]);
  const mostrados = lista.slice(0, quadros.length && cols >= 5 ? n * 2 : n);
  let nQuadros = 0;
  if (filtro.id === "tudo" && cols >= 5) {
    while (nQuadros < quadros.length && Math.floor((mostrados.length + 4 * (nQuadros + 1)) / cols) >= 3 * (nQuadros + 1) - 1) nQuadros++;
  }
  const cabem = cols ? Math.floor((mostrados.length + 4 * nQuadros) / cols) * cols - 4 * nQuadros : 0;
  const visiveis = grande && cols && mostrados.length >= cols ? mostrados.slice(0, cabem) : mostrados;
  // Os quadros alternam: à direita, à esquerda e ao meio
  const colunaDo = (k: number) => [cols - 1, 1, Math.floor(cols / 2)][k % 3];
  const extras = useFotosExtra(visiveis.map((p) => p.id));

  if (!products.length) return null;

  return (
    <section ref={topo} aria-label={titulo} className="scroll-mt-28">
      <h2 className="flex items-center gap-2 text-[17px] md:text-[21px] font-extrabold text-[#2B1A10]">
        <span aria-hidden className="h-[3px] flex-1 rounded-full bg-[#F97316]" />
        {titulo}
        <span aria-hidden className="h-[3px] flex-1 rounded-full bg-[#F97316]" />
      </h2>
      <div className="flex gap-2 overflow-x-auto scrollbar-hide py-3 md:justify-center">
        {BASE.map((f) => (
          <button key={f.id} onClick={() => escolher(f.id)} aria-pressed={f.id === filtro.id}
            className={`flex-shrink-0 h-9 px-3.5 rounded-md text-[13px] font-bold border ${f.id === filtro.id ? "bg-[#2B1A10] border-[#2B1A10] text-white" : "bg-white border-[#E5DACB] text-[#3D1C08]"}`}>
            {f.nome}
          </button>
        ))}
      </div>
      {!lista.length && <p className="py-8 text-center text-[14px] text-gray-500">Não há produtos neste filtro.</p>}
      <div ref={medir} style={grande && cols ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } : undefined} className="grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-4 md:gap-x-3">
        {quadros.slice(0, nQuadros).map((q, k) => (
          <div key={`q-${k}`} className="relative overflow-hidden rounded-[10px] min-h-[560px]" style={{ gridColumn: `${colunaDo(k)} / span 2`, gridRow: `${1 + k * 3} / span 2` }}>
            <QuadroGrande q={q} n={k} />
          </div>
        ))}
        {visiveis.map((p) => <Cartao key={p.id} p={p} grelha branco extras={extras[p.id]} />)}
      </div>
      {mostrados.length < lista.length
        ? <div ref={setFim} className="py-6 text-center text-[13px] text-gray-400">A carregar mais…</div>
        : lista.length > PASSO && <p className="py-6 text-center text-[13px] text-gray-400">Viste tudo.</p>}
    </section>
  );
};

export default Feed;
