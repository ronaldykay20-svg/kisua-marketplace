import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Flame, Ticket, Truck, Zap, type LucideIcon } from "lucide-react";
import Cartao from "@/components/home/Cartao";
import { useVitrine, useCatalogo, type Cat, type P } from "@/components/home/dados";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

// Promoções e campanhas: a mesma página, com o que muda em cada uma.

export type Modo = "promocoes" | "ofertas-relampago" | "frete-gratis";

const MODOS: Record<Modo, { titulo: string; resumo: string; Icone: LucideIcon; fundo: string; filtro: (p: P) => boolean }> = {
  promocoes: { titulo: "Promoções", resumo: "Preços que baixaram.", Icone: Flame, fundo: "linear-gradient(120deg,#5c0b14,#e0303f)", filtro: (p) => !!p.discount_percent && p.discount_percent > 0 },
  "ofertas-relampago": { titulo: "Ofertas relâmpago", resumo: "Os maiores descontos, por pouco tempo.", Icone: Zap, fundo: "linear-gradient(120deg,#3d1c08,#d9741f)", filtro: (p) => !!p.discount_percent && p.discount_percent >= 15 },
  "frete-gratis": { titulo: "Entrega grátis", resumo: "Produtos em que não pagas o transporte nas zonas indicadas.", Icone: Truck, fundo: "linear-gradient(120deg,#0f5c34,#27a567)", filtro: (p) => !!p.zonaGratis },
};

type Ordem = "desconto" | "vendidos" | "barato";
const POR_VEZ = 24;

// Quando termina a primeira promoção com data marcada.
const useFim = () =>
  useQuery({
    queryKey: ["promocao_fim"],
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const { data } = await (supabase as any).from("products").select("promotion_ends_at")
        .eq("is_active", true).gt("discount_percent", 0).gt("promotion_ends_at", new Date().toISOString())
        .order("promotion_ends_at", { ascending: true }).limit(1);
      return (data?.[0]?.promotion_ends_at as string) || null;
    },
  });

const Relogio = ({ fim }: { fim: string }) => {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const resta = new Date(fim).getTime() - agora;
  if (resta <= 0) return null;
  const partes = [
    { v: Math.floor(resta / 86400000), n: "dias" }, { v: Math.floor(resta / 3600000) % 24, n: "horas" },
    { v: Math.floor(resta / 60000) % 60, n: "min" }, { v: Math.floor(resta / 1000) % 60, n: "seg" },
  ];
  return (
    <div className="relative mt-3 flex items-center gap-2">
      <span className="text-[12px] font-bold text-white/85">A primeira acaba em</span>
      {partes.filter((p, i) => i > 0 || p.v > 0).map((p) => (
        <span key={p.n} className="min-w-[38px] rounded-[6px] bg-white/15 px-1.5 py-1 text-center">
          <span className="block text-[16px] font-extrabold leading-none tabular-nums">{String(p.v).padStart(2, "0")}</span>
          <span className="block text-[9.5px] text-white/75">{p.n}</span>
        </span>
      ))}
    </div>
  );
};

// A categoria de topo de cada produto, para filtrar sem listas enormes.
const raiz = (cats: Cat[], id?: string | null) => {
  let c = cats.find((x) => x.id === id);
  for (let i = 0; c?.parent_id && i < 4; i++) c = cats.find((x) => x.id === c!.parent_id) || c;
  return c;
};

export const Montra = ({ modo }: { modo: Modo }) => {
  const m = MODOS[modo];
  const { data, isLoading, isError, refetch } = useVitrine();
  const { products } = useCatalogo(data);
  const { data: fim } = useFim();
  const [ordem, setOrdem] = useState<Ordem>(modo === "frete-gratis" ? "vendidos" : "desconto");
  const [cat, setCat] = useState("");
  const [quantos, setQuantos] = useState(POR_VEZ);
  useEffect(() => { setCat(""); setQuantos(POR_VEZ); setOrdem(modo === "frete-gratis" ? "vendidos" : "desconto"); }, [modo]);

  const todos = useMemo(() => products.filter(m.filtro), [products, modo]);
  const cats = useMemo(() => {
    const conta = new Map<string, { nome: string; n: number }>();
    todos.forEach((p) => {
      const r = raiz(data?.cats || [], p.category_id);
      if (r) conta.set(r.id, { nome: r.name, n: (conta.get(r.id)?.n || 0) + 1 });
    });
    return [...conta.entries()].sort((a, b) => b[1].n - a[1].n);
  }, [todos]);

  const lista = todos
    .filter((p) => !cat || raiz(data?.cats || [], p.category_id)?.id === cat)
    .sort((a, b) => ordem === "barato" ? a.price - b.price : ordem === "vendidos" ? (b.sales_count || 0) - (a.sales_count || 0) : (b.discount_percent || 0) - (a.discount_percent || 0));

  const chip = (activo: boolean) => `flex-shrink-0 h-9 px-3.5 rounded-[4px] border text-[13px] whitespace-nowrap ${activo ? "bg-[#2B1A10] border-[#2B1A10] text-white font-extrabold" : "bg-white border-[#E5DACB] text-[#3D1C08] font-semibold"}`;

  return (
    <div className="pdp-body mx-auto max-w-[2400px] px-3 md:px-6 pt-1 pb-10">
      <header className="relative overflow-hidden rounded-[6px] text-white p-4 md:p-7" style={{ background: m.fundo }}>
        <m.Icone aria-hidden className="absolute -right-5 -bottom-6 w-32 h-32 md:w-48 md:h-48 text-white/15" strokeWidth={1.4} />
        <h1 className="relative text-[27px] md:text-[38px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{m.titulo}</h1>
        <p className="relative text-[13.5px] md:text-[15.5px] text-white/90">{m.resumo}{todos.length > 0 && ` ${todos.length} produtos.`}</p>
        {modo !== "frete-gratis" && fim && <Relogio fim={fim} />}
      </header>

      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {[
          { para: "/cupoes", nome: "Cupões", Icone: Ticket },
          { para: modo === "ofertas-relampago" ? "/promocoes" : "/campanha/ofertas-relampago", nome: modo === "ofertas-relampago" ? "Promoções" : "Relâmpago", Icone: modo === "ofertas-relampago" ? Flame : Zap },
          { para: modo === "frete-gratis" ? "/promocoes" : "/campanha/frete-gratis", nome: modo === "frete-gratis" ? "Promoções" : "Entrega grátis", Icone: modo === "frete-gratis" ? Flame : Truck },
        ].map(({ para, nome, Icone }) => (
          <Link key={nome} to={para} className="h-12 rounded-[6px] border border-[#EFE7DC] bg-white flex items-center justify-center gap-1.5 text-[12.5px] font-extrabold text-[#2B1A10] active:bg-[#FFF8F1]">
            <Icone className="w-4 h-4 text-[#E8531F]" /> {nome}
          </Link>
        ))}
      </div>

      <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 pt-2.5">
        {([["desconto", "Maior desconto"], ["vendidos", "Mais vendidos"], ["barato", "Mais baratos"]] as const)
          .filter(([id]) => modo !== "frete-gratis" || id !== "desconto")
          .map(([id, nome]) => <button key={id} aria-pressed={ordem === id} onClick={() => setOrdem(id)} className={chip(ordem === id)}>{nome}</button>)}
      </div>
      {cats.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 py-2">
          <button aria-pressed={!cat} onClick={() => setCat("")} className={chip(!cat)}>Tudo</button>
          {cats.map(([id, c]) => (
            <button key={id} aria-pressed={cat === id} onClick={() => { setCat(cat === id ? "" : id); setQuantos(POR_VEZ); }} className={chip(cat === id)}>{c.nome} <span className="opacity-60">{c.n}</span></button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="mt-2 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2.5 animate-pulse">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[3/5] rounded-[6px] bg-[#F6F2EC]" />)}</div>
      ) : isError ? (
        <p className="py-10 text-center text-[14px]">Não conseguimos carregar. <button onClick={() => refetch()} className="font-extrabold text-[#0053E2]">Tentar de novo</button></p>
      ) : !lista.length ? (
        <div className="mt-2 rounded-[6px] border border-[#EFE7DC] bg-white px-4 py-10 text-center">
          <m.Icone className="w-10 h-10 mx-auto text-[#E8531F]" />
          <p className="mt-2 text-[15px] font-extrabold text-[#2B1A10]">Nada por agora</p>
          <Link to="/categorias" className="mt-3 inline-flex h-10 px-5 items-center rounded-[4px] bg-[#F97316] text-white text-[13px] font-extrabold">Ver todos os produtos</Link>
        </div>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-8 gap-x-2.5 gap-y-5">
            {lista.slice(0, quantos).map((p) => <Cartao key={p.id} p={p} grelha />)}
          </div>
          {lista.length > quantos && (
            <button onClick={() => setQuantos(quantos + POR_VEZ)} className="mt-5 mx-auto block h-11 px-8 rounded-[4px] border border-[#E5DACB] bg-white text-[14px] font-extrabold text-[#3D1C08]">Ver mais ({lista.length - quantos})</button>
          )}
        </>
      )}
    </div>
  );
};

const Promocoes = () => <Montra modo="promocoes" />;

export default Promocoes;
