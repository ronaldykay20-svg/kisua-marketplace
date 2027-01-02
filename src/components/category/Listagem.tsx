import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowUpDown, Check, ChevronDown, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CartaoGrade, CartaoLista, desconto } from "@/components/category/CartaoCatalogo";
import { kz, semExemplo, type Loja, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// A listagem das páginas de categoria: filtros (com a contagem de cada
// opção), ordenação e vista em grelha ou em lista. O que está escolhido fica
// no endereço da página, por isso não se perde ao voltar de um produto.
// ─────────────────────────────────────────────────────────────────────────

export interface Grupo { id: string; nome: string; tem: (p: P) => boolean }

const PASSO = 24;
const ORDENS: [string, string][] = [
  ["recomendados", "Recomendados"],
  ["vendidos", "Mais vendidos"],
  ["novos", "Mais recentes"],
  ["barato", "Menor preço"],
  ["caro", "Maior preço"],
  ["desconto", "Maior desconto"],
  ["nota", "Melhor avaliação"],
];
const FAIXAS: { nome: string; min: number | null; max: number | null }[] = [
  { nome: "Até 10 000 Kz", min: null, max: 10000 },
  { nome: "10 000 a 50 000 Kz", min: 10001, max: 50000 },
  { nome: "50 000 a 200 000 Kz", min: 50001, max: 200000 },
  { nome: "Mais de 200 000 Kz", min: 200001, max: null },
];
const HEX: Record<string, string> = {
  preto: "#111111", branco: "#ffffff", rosa: "#ec4899", azul: "#3b82f6", cinza: "#6b7280", cinzento: "#6b7280",
  verde: "#22c55e", vermelho: "#ef4444", amarelo: "#eab308", castanho: "#78350f", roxo: "#a855f7", laranja: "#f97316",
  bege: "#d6b893", dourado: "#c8932f", prateado: "#c0c0c0",
};

interface Escolhas {
  g: string[]; loja: string[]; cor: string[]; tam: string[];
  min: number | null; max: number | null; desc: number; gratis: boolean; nota: boolean;
}
type Chave = "g" | "loja" | "cor" | "tam" | "preco" | "desc" | "gratis" | "nota";

interface Dados {
  grupos: Grupo[];
  lojaDe: (p: P) => string;
  cores: Map<string, Set<string>>;
  tams: Map<string, Set<string>>;
}

const passa = (p: P, f: Escolhas, d: Dados, sem?: Chave) =>
  (sem === "g" || !f.g.length || d.grupos.some((g) => f.g.includes(g.id) && g.tem(p))) &&
  (sem === "loja" || !f.loja.length || f.loja.includes(d.lojaDe(p))) &&
  (sem === "preco" || ((f.min == null || p.price >= f.min) && (f.max == null || p.price <= f.max))) &&
  (sem === "desc" || !f.desc || desconto(p) >= f.desc) &&
  (sem === "gratis" || !f.gratis || !!p.zonaGratis) &&
  (sem === "nota" || !f.nota || (!!p.total_reviews && (p.rating || 0) >= 4)) &&
  (sem === "cor" || !f.cor.length || f.cor.some((c) => d.cores.get(p.id)?.has(c))) &&
  (sem === "tam" || !f.tam.length || f.tam.some((t) => d.tams.get(p.id)?.has(t)));

// Cores e tamanhos vêm das variantes que os vendedores registaram.
const useVariantes = () =>
  useQuery({
    queryKey: ["variantes_filtro"],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const { data } = await supabase.from("product_variants").select("product_id,variant_type,value,name")
        .eq("is_active", true).in("variant_type", ["color", "size"]).limit(2000);
      return (data || []) as { product_id: string; variant_type: string; value: string | null; name: string | null }[];
    },
  });

// As descrições só se pedem para os produtos que estão no ecrã, aos blocos,
// para a lista de produtos continuar leve.
const useDescricoes = (ids: string[]) => {
  const blocos: string[][] = [];
  for (let i = 0; i < ids.length; i += PASSO) blocos.push(ids.slice(i, i + PASSO));
  const pedidos = useQueries({
    queries: blocos.map((b) => ({
      queryKey: ["descricoes", b.join()],
      staleTime: 1000 * 60 * 30,
      queryFn: async () => {
        const { data } = await supabase.from("products").select("id,description").in("id", b);
        return (data || []) as { id: string; description: string | null }[];
      },
    })),
  });
  // undefined = ainda a chegar; "" = este produto não tem descrição
  const textos = new Map<string, string>();
  pedidos.forEach((r, i) => {
    if (!r.data) return;
    blocos[i].forEach((id) => textos.set(id, ""));
    r.data.forEach((x) => textos.set(x.id, x.description || ""));
  });
  return textos;
};

// "Recomendados": os mais pedidos de cada loja, alternando as lojas.
const alternar = (items: P[], lojaDe: (p: P) => string) => {
  const grupos = new Map<string, P[]>();
  [...items].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).forEach((p) => {
    const g = grupos.get(lojaDe(p));
    if (g) g.push(p); else grupos.set(lojaDe(p), [p]);
  });
  const filas = [...grupos.values()];
  const out: P[] = [];
  for (let i = 0; out.length < items.length; i++) filas.forEach((f) => { if (f[i]) out.push(f[i]); });
  return out;
};

const chip = (sim: boolean) =>
  `flex-shrink-0 h-9 px-3.5 rounded-[4px] border text-[13px] font-bold whitespace-nowrap transition-colors ${sim ? "border-[#F97316] bg-[#FFF1E6] text-[#B4530A]" : "border-[#E5DACB] bg-white text-[#3D1C08]"}`;

const chipRapido = (sim: boolean) =>
  `flex-shrink-0 h-7 px-2.5 rounded-[4px] border text-[12px] font-semibold whitespace-nowrap transition-colors ${sim ? "border-[#F97316] bg-[#FFF1E6] text-[#B4530A]" : "border-[#E5DACB] bg-white text-[#3D1C08]"}`;

const Seccao = ({ titulo, aberta = true, children }: { titulo: string; aberta?: boolean; children: React.ReactNode }) => (
  <details open={aberta} className="group border-b border-[#F0E8DD] py-1">
    <summary className="flex items-center justify-between h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[14px] font-extrabold text-[#2B1A10]">
      {titulo}
      <ChevronDown className="w-4 h-4 text-gray-400 transition-transform group-open:rotate-180" />
    </summary>
    <div className="pb-3">{children}</div>
  </details>
);

const Opcao = ({ sim, nome, n, onClick, antes }: { sim: boolean; nome: string; n: number; onClick: () => void; antes?: React.ReactNode }) => (
  <button type="button" onClick={onClick} aria-pressed={sim} disabled={!n && !sim}
    className="w-full flex items-center gap-2.5 min-h-[40px] text-left disabled:opacity-40">
    <span className={`w-[18px] h-[18px] flex-shrink-0 rounded-[5px] border-2 flex items-center justify-center ${sim ? "border-[#F97316] bg-[#F97316]" : "border-[#D5C8B6] bg-white"}`}>
      {sim && <Check className="w-3 h-3 text-white" strokeWidth={4} />}
    </span>
    {antes}
    <span className={`flex-1 min-w-0 text-[13.5px] leading-tight ${sim ? "font-bold text-[#2B1A10]" : "text-[#4a423c]"}`}>{nome}</span>
    <span className="text-[12px] text-gray-400 tabular-nums">{n}</span>
  </button>
);

// Preço escrito à mão: só se aplica ao tocar em "Aplicar" ou em Enter.
const PrecoLivre = ({ min, max, onAplicar }: { min: number | null; max: number | null; onAplicar: (a: number | null, b: number | null) => void }) => {
  const [a, setA] = useState(min == null ? "" : String(min));
  const [b, setB] = useState(max == null ? "" : String(max));
  useEffect(() => { setA(min == null ? "" : String(min)); setB(max == null ? "" : String(max)); }, [min, max]);
  const num = (t: string) => (t.replace(/\D/g, "") ? Number(t.replace(/\D/g, "")) : null);
  const aplicar = (e: React.FormEvent) => {
    e.preventDefault();
    let x = num(a), y = num(b);
    if (x != null && y != null && x > y) [x, y] = [y, x];
    onAplicar(x, y);
  };
  const caixa = "w-full min-w-0 h-10 px-2.5 rounded-lg border border-[#E5DACB] bg-white text-[16px] md:text-[13.5px] focus:outline-none focus:border-[#F97316]";
  return (
    <form onSubmit={aplicar} className="mt-2.5 flex items-center gap-1.5">
      <input value={a} onChange={(e) => setA(e.target.value)} inputMode="numeric" placeholder="De" aria-label="Preço mínimo em Kz" className={caixa} />
      <input value={b} onChange={(e) => setB(e.target.value)} inputMode="numeric" placeholder="Até" aria-label="Preço máximo em Kz" className={caixa} />
      <button type="submit" className="flex-shrink-0 h-10 px-3 rounded-lg bg-[#F97316] text-white text-[13px] font-extrabold">OK</button>
    </form>
  );
};

interface PainelProps {
  base: P[]; f: Escolhas; d: Dados; rotuloGrupo: string; lojas: Loja[];
  mudar: (x: Partial<Escolhas>) => void;
}

const Painel = ({ base, f, d, rotuloGrupo, lojas, mudar }: PainelProps) => {
  const sem = (c: Chave) => base.filter((p) => passa(p, f, d, c));
  const trocar = (lista: string[], x: string) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

  const paraGrupo = sem("g"), paraPreco = sem("preco"), paraLoja = sem("loja"), paraDesc = sem("desc");
  const grupos = d.grupos.filter((g) => base.some(g.tem));
  const lojasAqui = lojas.filter((l) => base.some((p) => d.lojaDe(p) === l.id));

  const valores = (mapa: Map<string, Set<string>>) => [...new Set(base.flatMap((p) => [...(mapa.get(p.id) || [])]))];
  const cores = valores(d.cores), tams = valores(d.tams);
  const paraCor = sem("cor"), paraTam = sem("tam");

  return (
    <div>
      {grupos.length > 1 && (
        <Seccao titulo={rotuloGrupo}>
          {grupos.map((g) => <Opcao key={g.id} sim={f.g.includes(g.id)} nome={g.nome} n={paraGrupo.filter(g.tem).length} onClick={() => mudar({ g: trocar(f.g, g.id) })} />)}
        </Seccao>
      )}

      <Seccao titulo="Preço">
        <div className="flex flex-wrap gap-1.5">
          {FAIXAS.map((x) => {
            const sim = f.min === x.min && f.max === x.max;
            const n = paraPreco.filter((p) => (x.min == null || p.price >= x.min) && (x.max == null || p.price <= x.max)).length;
            if (!n && !sim) return null;
            return (
              <button type="button" key={x.nome} aria-pressed={sim} onClick={() => mudar(sim ? { min: null, max: null } : { min: x.min, max: x.max })} className={chip(sim)}>
                {x.nome} <span className="font-medium text-gray-400">{n}</span>
              </button>
            );
          })}
        </div>
        <PrecoLivre min={f.min} max={f.max} onAplicar={(min, max) => mudar({ min, max })} />
      </Seccao>

      <Seccao titulo="Entrega e avaliação">
        <Opcao sim={f.gratis} nome="Entrega grátis" n={sem("gratis").filter((p) => p.zonaGratis).length} onClick={() => mudar({ gratis: !f.gratis })} />
        <Opcao sim={f.nota} nome="4 estrelas ou mais" n={sem("nota").filter((p) => p.total_reviews && (p.rating || 0) >= 4).length} onClick={() => mudar({ nota: !f.nota })} />
      </Seccao>

      <Seccao titulo="Desconto">
        <div className="flex flex-wrap gap-1.5">
          {[1, 10, 15, 20].map((v) => {
            const sim = f.desc === v;
            const n = paraDesc.filter((p) => desconto(p) >= v).length;
            if (!n && !sim) return null;
            return (
              <button type="button" key={v} aria-pressed={sim} onClick={() => mudar({ desc: sim ? 0 : v })} className={chip(sim)}>
                {v === 1 ? "Em promoção" : `${v}% ou mais`} <span className="font-medium text-gray-400">{n}</span>
              </button>
            );
          })}
        </div>
      </Seccao>

      {cores.length > 1 && (
        <Seccao titulo="Cor">
          <div className="flex flex-wrap gap-1.5">
            {cores.map((c) => (
              <button type="button" key={c} aria-pressed={f.cor.includes(c)} onClick={() => mudar({ cor: trocar(f.cor, c) })} className={`${chip(f.cor.includes(c))} flex items-center gap-1.5`}>
                <span aria-hidden className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ background: c.split("|")[1] }} />
                {c.split("|")[0]} <span className="font-medium text-gray-400">{paraCor.filter((p) => d.cores.get(p.id)?.has(c)).length}</span>
              </button>
            ))}
          </div>
        </Seccao>
      )}

      {tams.length > 1 && (
        <Seccao titulo="Tamanho">
          <div className="flex flex-wrap gap-1.5">
            {tams.map((t) => (
              <button type="button" key={t} aria-pressed={f.tam.includes(t)} onClick={() => mudar({ tam: trocar(f.tam, t) })} className={chip(f.tam.includes(t))}>
                {t} <span className="font-medium text-gray-400">{paraTam.filter((p) => d.tams.get(p.id)?.has(t)).length}</span>
              </button>
            ))}
          </div>
        </Seccao>
      )}

      {lojasAqui.length > 1 && (
        <Seccao titulo="Loja ou vendedor" aberta={false}>
          {lojasAqui.map((l) => (
            <Opcao key={l.id} sim={f.loja.includes(l.id)} nome={semExemplo(l.name)} n={paraLoja.filter((p) => d.lojaDe(p) === l.id).length}
              onClick={() => mudar({ loja: trocar(f.loja, l.id) })}
              antes={<img src={l.logo_url || "/placeholder.svg"} alt="" loading="lazy" className="w-6 h-6 rounded-full object-cover flex-shrink-0" />} />
          ))}
        </Seccao>
      )}
    </div>
  );
};

const Listagem = ({ products, lojas = [], grupos = [], rotuloGrupo = "Tipo" }: {
  products: P[]; lojas?: Loja[]; grupos?: Grupo[]; rotuloGrupo?: string;
}) => {
  const [sp, setSp] = useSearchParams();
  const [aberto, setAberto] = useState(false);
  const [n, setN] = useState(PASSO);
  const [fim, setFim] = useState<HTMLDivElement | null>(null);
  const { data: variantes } = useVariantes();

  const { cores, tams } = useMemo(() => {
    const cores = new Map<string, Set<string>>();
    const tams = new Map<string, Set<string>>();
    (variantes || []).forEach((v) => {
      const cor = v.variant_type === "color";
      const nome = ((cor ? v.name || v.value : v.value || v.name) || "").trim();
      if (!nome) return;
      const chave = cor ? `${nome}|${v.value?.startsWith("#") ? v.value : HEX[nome.toLowerCase()] || "#cccccc"}` : nome;
      const mapa = cor ? cores : tams;
      const s = mapa.get(v.product_id);
      if (s) s.add(chave); else mapa.set(v.product_id, new Set([chave]));
    });
    return { cores, tams };
  }, [variantes]);

  const d: Dados = { grupos, lojaDe: (p) => p.seller_id || p.company_id || "", cores, tams };

  const lista = (k: string) => (sp.get(k) ? sp.get(k)!.split("~") : []);
  const num = (k: string) => (sp.get(k) && !Number.isNaN(Number(sp.get(k))) ? Number(sp.get(k)) : null);
  const f: Escolhas = {
    g: lista("tipo"), loja: lista("loja"), cor: lista("cor"), tam: lista("tam"),
    min: num("min"), max: num("max"), desc: num("desc") || 0, gratis: sp.get("gratis") === "1", nota: sp.get("nota") === "1",
  };
  const ordem = ORDENS.some(([k]) => k === sp.get("ordem")) ? sp.get("ordem")! : "recomendados";
  const emLista = sp.get("vista") === "lista";

  const gravar = (x: Record<string, string | null>) => {
    const novo = new URLSearchParams(sp);
    Object.entries(x).forEach(([k, v]) => (v ? novo.set(k, v) : novo.delete(k)));
    setSp(novo, { replace: true });
  };
  const mudar = (x: Partial<Escolhas>) => {
    const e = { ...f, ...x };
    gravar({
      tipo: e.g.join("~") || null, loja: e.loja.join("~") || null, cor: e.cor.join("~") || null, tam: e.tam.join("~") || null,
      min: e.min == null ? null : String(e.min), max: e.max == null ? null : String(e.max),
      desc: e.desc ? String(e.desc) : null, gratis: e.gratis ? "1" : null, nota: e.nota ? "1" : null,
    });
  };
  const limpar = () => mudar({ g: [], loja: [], cor: [], tam: [], min: null, max: null, desc: 0, gratis: false, nota: false });

  const chaveFiltros = sp.toString();
  const resultado = useMemo(() => {
    const r = products.filter((p) => passa(p, f, d));
    if (ordem === "barato") return r.sort((a, b) => a.price - b.price);
    if (ordem === "caro") return r.sort((a, b) => b.price - a.price);
    if (ordem === "vendidos") return r.sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));
    if (ordem === "desconto") return r.sort((a, b) => desconto(b) - desconto(a));
    if (ordem === "nota") return r.sort((a, b) => (b.total_reviews ? b.rating || 0 : 0) - (a.total_reviews ? a.rating || 0 : 0) || (b.total_reviews || 0) - (a.total_reviews || 0));
    if (ordem === "novos") return r;
    return alternar(r, d.lojaDe);
  }, [products, chaveFiltros, grupos, cores, tams]);

  useEffect(() => { setN(PASSO); }, [chaveFiltros]);
  useEffect(() => {
    if (!fim || n >= resultado.length) return;
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) setN((v) => v + PASSO); }, { rootMargin: "600px" });
    o.observe(fim);
    return () => o.disconnect();
  }, [fim, n, resultado.length]);

  // Com a gaveta aberta, a página por trás não se mexe
  useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, [aberto]);

  // As escolhas activas, cada uma com o seu "×"
  const activos: { nome: string; tirar: () => void }[] = [
    ...f.g.map((id) => ({ nome: grupos.find((g) => g.id === id)?.nome || "Tipo", tirar: () => mudar({ g: f.g.filter((x) => x !== id) }) })),
    ...(f.min != null || f.max != null ? [{
      nome: FAIXAS.find((x) => x.min === f.min && x.max === f.max)?.nome
        || (f.min == null ? `Até ${kz(f.max!)}` : f.max == null ? `Desde ${kz(f.min)}` : `${kz(f.min)} a ${kz(f.max)}`),
      tirar: () => mudar({ min: null, max: null }),
    }] : []),
    ...(f.gratis ? [{ nome: "Entrega grátis", tirar: () => mudar({ gratis: false }) }] : []),
    ...(f.nota ? [{ nome: "4 estrelas ou mais", tirar: () => mudar({ nota: false }) }] : []),
    ...(f.desc ? [{ nome: f.desc === 1 ? "Em promoção" : `Desconto ${f.desc}%+`, tirar: () => mudar({ desc: 0 }) }] : []),
    ...f.cor.map((c) => ({ nome: c.split("|")[0], tirar: () => mudar({ cor: f.cor.filter((x) => x !== c) }) })),
    ...f.tam.map((t) => ({ nome: `Tamanho ${t}`, tirar: () => mudar({ tam: f.tam.filter((x) => x !== t) }) })),
    ...f.loja.map((id) => ({ nome: semExemplo(lojas.find((l) => l.id === id)?.name || "Loja"), tirar: () => mudar({ loja: f.loja.filter((x) => x !== id) }) })),
  ];

  const rapidos = [
    { nome: "Promoções", sim: f.desc === 1, ir: () => mudar({ desc: f.desc === 1 ? 0 : 1 }) },
    { nome: "Entrega grátis", sim: f.gratis, ir: () => mudar({ gratis: !f.gratis }) },
    { nome: "4★ ou mais", sim: f.nota, ir: () => mudar({ nota: !f.nota }) },
    { nome: "Até 10 000 Kz", sim: f.max === 10000 && f.min == null, ir: () => mudar(f.max === 10000 && f.min == null ? { max: null } : { min: null, max: 10000 }) },
  ];

  const painel = <Painel base={products} f={f} d={d} rotuloGrupo={rotuloGrupo} lojas={lojas} mudar={mudar} />;
  const visiveis = resultado.slice(0, n);
  const descricoes = useDescricoes(visiveis.map((p) => p.id));
  const nomeLoja = (p: P) => lojas.find((l) => l.id === d.lojaDe(p))?.name;

  return (
    <div className="lg:flex lg:gap-6 lg:items-start">
      <aside aria-label="Filtros" className="hidden lg:block w-[260px] flex-shrink-0 sticky top-[112px] max-h-[calc(100vh-128px)] overflow-y-auto scrollbar-hide rounded-[6px] bg-white pr-3 py-2">
        <div className="flex items-center justify-between h-10">
          <span className="text-[16px] font-extrabold text-[#2B1A10]">Filtros</span>
          {activos.length > 0 && <button onClick={limpar} className="text-[12.5px] font-bold text-[#0053E2]">Limpar tudo</button>}
        </div>
        {painel}
      </aside>

      <div className="flex-1 min-w-0">
        {/* Barra de filtros e ordenação */}
        <div className="sticky top-[calc(96px+env(safe-area-inset-top))] md:top-[104px] z-30 -mx-3 px-3 lg:mx-0 lg:px-0 bg-white/95 backdrop-blur border-b border-[#F0E8DD]">
          <div className="flex items-center gap-1.5 pt-1.5 pb-1">
            <button onClick={() => setAberto(true)} className="lg:hidden flex-shrink-0 h-8 px-2.5 rounded-[4px] border border-[#E5DACB] bg-white flex items-center gap-1 text-[12px] font-bold text-[#2B1A10]">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filtros
              {activos.length > 0 && <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#F97316] text-white text-[10px] flex items-center justify-center">{activos.length}</span>}
            </button>
            <label className="relative min-w-0 h-8 rounded-[4px] border border-[#E5DACB] bg-white flex items-center gap-1 px-2.5 focus-within:border-[#F97316]">
              <ArrowUpDown className="w-3.5 h-3.5 flex-shrink-0 text-[#2B1A10]" />
              <span aria-hidden className="text-[12px] font-bold text-[#2B1A10] truncate">{ORDENS.find(([k]) => k === ordem)![1]}</span>
              <ChevronDown className="w-3.5 h-3.5 flex-shrink-0 text-gray-400" />
              <select aria-label="Ordenar por" value={ordem} onChange={(e) => gravar({ ordem: e.target.value === "recomendados" ? null : e.target.value })}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">
                {ORDENS.map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}
              </select>
            </label>
            <span className="flex-1" />
            <div role="group" aria-label="Vista" className="flex-shrink-0 flex h-8 rounded-[4px] border border-[#E5DACB] bg-white p-0.5">
              {[{ l: false, I: LayoutGrid, nome: "Ver em grelha" }, { l: true, I: List, nome: "Ver em lista" }].map((v) => (
                <button key={v.nome} aria-label={v.nome} aria-pressed={emLista === v.l} onClick={() => gravar({ vista: v.l ? "lista" : null })}
                  className={`w-7 rounded-[3px] flex items-center justify-center ${emLista === v.l ? "bg-[#FFF1E6] text-[#E8531F]" : "text-gray-400"}`}>
                  <v.I className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>
          <div className="lg:hidden flex gap-1.5 overflow-x-auto scrollbar-hide pb-1.5 -mx-3 px-3">
            {rapidos.map((r) => <button key={r.nome} onClick={r.ir} aria-pressed={r.sim} className={chipRapido(r.sim)}>{r.nome}</button>)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 py-2">
          <span className="mr-1 text-[13px] text-gray-500" aria-live="polite">{resultado.length} {resultado.length === 1 ? "produto" : "produtos"}</span>
          {activos.map((a, i) => (
            <button key={`${a.nome}${i}`} onClick={a.tirar} aria-label={`Tirar o filtro ${a.nome}`} className="h-7 pl-2.5 pr-1.5 rounded-[4px] bg-[#FFF1E6] text-[#B4530A] text-[12px] font-bold flex items-center gap-1">
              {a.nome} <X className="w-3.5 h-3.5" />
            </button>
          ))}
          {activos.length > 1 && <button onClick={limpar} className="h-7 px-1.5 text-[12px] font-bold text-[#0053E2]">Limpar tudo</button>}
        </div>

        {!resultado.length && (
          <div className="py-14 text-center">
            <p className="text-[15px] font-bold text-[#2B1A10]">Nenhum produto com estes filtros</p>
            <button onClick={limpar} className="mt-3 h-11 px-5 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold">Limpar filtros</button>
          </div>
        )}

        {emLista ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
            {visiveis.map((p) => <CartaoLista key={p.id} p={p} loja={nomeLoja(p)} descricao={descricoes.get(p.id)} />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 min-[1800px]:grid-cols-6 min-[2200px]:grid-cols-7 -mx-1.5 md:mx-0 gap-x-2 gap-y-4 md:gap-x-4 md:gap-y-6">
            {visiveis.map((p) => <CartaoGrade key={p.id} p={p} descricao={descricoes.get(p.id)} />)}
          </div>
        )}
        {n < resultado.length && <div ref={setFim} className="py-6 text-center text-[13px] text-gray-400">A carregar mais…</div>}
      </div>

      {aberto && createPortal(
        <div className="pdp-body lg:hidden fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Filtros">
          <button aria-label="Fechar filtros" onClick={() => setAberto(false)} className="absolute inset-0 w-full bg-black/40" />
          <div className="absolute inset-x-0 bottom-0 max-h-[86vh] flex flex-col rounded-t-[6px] bg-white">
            <div className="flex items-center justify-between px-4 h-14 border-b border-[#F0E8DD]">
              <span className="text-[17px] font-extrabold text-[#2B1A10]">Filtros</span>
              <button onClick={() => setAberto(false)} aria-label="Fechar" className="w-9 h-9 rounded-full bg-[#F6F2EC] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-4">{painel}</div>
            <div className="flex gap-2 p-3 border-t border-[#F0E8DD]" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
              <button onClick={limpar} disabled={!activos.length} className="h-12 px-5 rounded-[4px] border border-[#E5DACB] text-[14px] font-extrabold text-[#2B1A10] disabled:opacity-40">Limpar</button>
              <button onClick={() => setAberto(false)} className="flex-1 h-12 rounded-[4px] bg-[#F97316] text-white text-[14.5px] font-extrabold">
                Ver {resultado.length} {resultado.length === 1 ? "produto" : "produtos"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};

export default Listagem;
