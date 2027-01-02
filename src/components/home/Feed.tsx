import { useEffect, useMemo, useRef, useState } from "react";
import Cartao from "@/components/home/Cartao";
import { useFotosExtra } from "@/components/home/fotos";
import { getViewedCategories } from "@/lib/recentBrowsing";
import type { Cat, Loja, P } from "@/components/home/dados";
import { montarQuadros, QuadroGrande, type Quadro } from "@/components/home/Quadros";
import { useColunas } from "@/hooks/useColunas";

// ─────────────────────────────────────────────────────────────────────────
// Lista de produtos que não acaba: filtros no topo e mais produtos à medida
// que se desce. No computador é um mosaico em blocos de três linhas, com um
// quadro grande em cada bloco e as outras secções da página pelo meio.
// ─────────────────────────────────────────────────────────────────────────

interface Filtro { id: string; nome: string; passa: (p: P) => boolean }
export interface Intervalo { id: string; el: React.ReactNode }

const BASE: Filtro[] = [
  { id: "tudo", nome: "Para ti", passa: () => true },
  { id: "promo", nome: "Promoções", passa: (p) => (p.discount_percent || 0) > 0 },
  { id: "gratis", nome: "Entrega grátis", passa: (p) => !!p.free_shipping },
  { id: "barato", nome: "Até 10 000 Kz", passa: (p) => p.price <= 10000 },
];
const PASSO = 12;
const LINHAS = 3;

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

interface Props {
  products: P[]; titulo?: string;
  cats?: Cat[]; lojas?: Loja[];
  intervalos?: Intervalo[]; // secções que aparecem entre os blocos (computador)
}

const Feed = ({ products, titulo = "Mais para descobrir", cats, lojas, intervalos }: Props) => {
  const [id, escolher] = useState("tudo");
  const [n, setN] = useState(PASSO);
  const [quantos, setQuantos] = useState(2);
  const [vistas] = useState(getViewedCategories);
  const topo = useRef<HTMLElement>(null);
  const [fim, setFim] = useState<HTMLDivElement | null>(null);
  const filtro = BASE.find((f) => f.id === id) || BASE[0];

  const lista = useMemo(() => misturar(products.filter(filtro.passa), vistas), [products, filtro.id, vistas]);

  useEffect(() => { setN(PASSO); setQuantos(2); }, [id]);

  // Os atalhos da página inicial pedem um filtro por este evento
  useEffect(() => {
    const ouvir = (e: Event) => {
      escolher((e as CustomEvent<string>).detail);
      requestAnimationFrame(() => topo.current?.scrollIntoView({ behavior: "smooth" }));
    };
    window.addEventListener("zangu:filtro", ouvir);
    return () => window.removeEventListener("zangu:filtro", ouvir);
  }, [escolher]);

  // Só linhas completas: nada de buracos no fim
  const [medir, cols] = useColunas(200, 12);
  const grande = typeof window !== "undefined" && window.innerWidth >= 768;
  const emBlocos = !!intervalos && filtro.id === "tudo" && cols >= 5;

  const quadros = useMemo(() => (intervalos && cats && lojas ? montarQuadros(products, cats, lojas) : []), [!!intervalos, products, cats, lojas]);
  const blocos: { quadro?: Quadro; itens: P[] }[] = [];
  let usados = 0;
  while (emBlocos && usados < lista.length && blocos.length < quantos) {
    const resto = lista.length - usados;
    const quadro = resto + 4 >= cols * 2 ? quadros[blocos.length] : undefined;
    const ocupa = quadro ? 4 : 0; // um quadro grande vale quatro cartões
    const celulas = Math.min(cols * LINHAS, Math.floor((resto + ocupa) / cols) * cols);
    if (!celulas) break;
    blocos.push({ quadro, itens: lista.slice(usados, usados + celulas - ocupa) });
    usados += celulas - ocupa;
  }

  const mostrados = lista.slice(0, n);
  const visiveis = emBlocos ? lista.slice(0, usados)
    : grande && cols && mostrados.length >= cols ? mostrados.slice(0, Math.floor(mostrados.length / cols) * cols) : mostrados;
  const haMais = emBlocos ? blocos.length === quantos && lista.length - usados >= cols : n < lista.length;
  const extras = useFotosExtra(visiveis.map((p) => p.id));

  useEffect(() => {
    if (!fim) return;
    const o = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return;
      if (emBlocos) setQuantos((v) => v + 1); else setN((v) => v + PASSO);
    }, { rootMargin: "600px" });
    o.observe(fim);
    return () => o.disconnect();
  }, [fim, n, quantos, emBlocos]);

  if (!products.length) return null;

  const colunas = grande && cols ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } : undefined;
  const grelha = "grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-4 md:gap-x-3";
  const cartao = (p: P) => <Cartao key={p.id} p={p} grelha branco extras={extras[p.id]} />;
  // Os quadros alternam: à direita, à esquerda e ao meio
  const colunaDo = (k: number) => [cols - 1, 1, Math.floor(cols / 2)][k % 3];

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
      <div ref={medir}>
        {emBlocos ? blocos.map((b, k) => (
          <div key={k} className={k ? "mt-10" : ""}>
            <div style={colunas} className={grelha}>
              {b.quadro && (
                <div className="relative overflow-hidden rounded-[10px] min-h-[560px]" style={{ gridColumn: `${colunaDo(k)} / span 2`, gridRow: "1 / span 2" }}>
                  <QuadroGrande q={b.quadro} n={k} />
                </div>
              )}
              {b.itens.map(cartao)}
            </div>
            {intervalos![k] && <div key={intervalos![k].id}>{intervalos![k].el}</div>}
          </div>
        )) : <div style={colunas} className={grelha}>{visiveis.map(cartao)}</div>}
      </div>
      {/* Acabados os produtos, mostra as secções que ainda faltavam */}
      {emBlocos && !haMais && intervalos!.slice(blocos.length).map((x) => <div key={x.id}>{x.el}</div>)}
      {haMais
        ? <div ref={setFim} className="py-6 text-center text-[13px] text-gray-400">A carregar mais…</div>
        : lista.length > PASSO && <p className="py-6 text-center text-[13px] text-gray-400">Viste tudo.</p>}
    </section>
  );
};

export default Feed;
