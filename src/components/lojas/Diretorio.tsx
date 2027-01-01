import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Check, MapPin, Plus, Search, Star, Store, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { kz, semExemplo } from "@/components/home/dados";

// Vendedores e empresas juntos, com os números contados na base.

export interface LojaCompleta {
  id: string; tipo: "vendedor" | "empresa"; chave: string; nome: string; frase: string; zona: string;
  logo: string | null; capa: string | null; verificada: boolean; nota: number; opinioes: number;
  seguidores: number; vendas: number; total: number; desde: string;
  produtos: { id: string; titulo: string; preco: number; img: string; vendas: number }[];
}

export const linkLoja = (l: { tipo: string; id: string }) => (l.tipo === "empresa" ? `/empresa/${l.id}` : `/vendedor/${l.id}`);
const foto = (p: any) => (p.product_media?.find((m: any) => m.is_cover) || p.product_media?.[0])?.url || p.image_url || "";
const contarPor = (linhas: any[] | null, campo: string) =>
  (linhas || []).reduce<Record<string, number>>((a, l) => { a[l[campo]] = (a[l[campo]] || 0) + 1; return a; }, {});

export const useDiretorio = () =>
  useQuery({
    queryKey: ["diretorio_lojas"],
    staleTime: 1000 * 60 * 2,
    queryFn: async (): Promise<LojaCompleta[]> => {
      const bd = supabase as any;
      const [v, e, p, fv, fe, rv, re] = await Promise.all([
        bd.from("sellers").select("*").eq("is_active", true).order("featured_order"),
        bd.from("companies").select("*").eq("is_active", true),
        bd.from("products").select("id,title,price,image_url,sales_count,rating,total_reviews,seller_id,company_id,product_media(url,is_cover)").eq("is_active", true).order("sales_count", { ascending: false }).limit(1000),
        bd.from("seller_follows").select("seller_id"),
        bd.from("company_follows").select("company_id"),
        bd.from("seller_reviews").select("seller_id,rating"),
        bd.from("company_reviews").select("company_id,rating"),
      ]);
      if (v.error) throw v.error;
      const produtos: any[] = p.data || [];
      const seg = { vendedor: contarPor(fv.data, "seller_id"), empresa: contarPor(fe.data, "company_id") };
      const daLoja = { vendedor: rv.data || [], empresa: re.data || [] };
      const montar = (l: any, tipo: "vendedor" | "empresa"): LojaCompleta => {
        const meus = produtos.filter((x) => (tipo === "empresa" ? x.company_id === l.id : x.seller_id === l.id));
        const notas: number[] = (daLoja[tipo] as any[]).filter((r) => r[tipo === "empresa" ? "company_id" : "seller_id"] === l.id).map((r) => Number(r.rating));
        const nosProdutos = meus.reduce((s, x) => s + Number(x.total_reviews || 0), 0);
        const opinioes = notas.length || nosProdutos;
        const media = notas.length ? notas.reduce((s, n) => s + n, 0) / notas.length
          : nosProdutos ? meus.reduce((s, x) => s + Number(x.rating || 0) * Number(x.total_reviews || 0), 0) / nosProdutos : 0;
        return {
          id: l.id, tipo, chave: `${tipo}:${l.id}`, nome: l.name || "Loja", frase: l.description || l.bio || "",
          zona: l.province || l.city || "", logo: l.logo_url || l.avatar_url || null, capa: l.banner_url || l.cover_url || null,
          verificada: !!l.is_verified, nota: Math.round(media * 10) / 10, opinioes,
          seguidores: seg[tipo][l.id] || 0,
          vendas: Math.max(Number(l.total_sales) || 0, meus.reduce((s, x) => s + Number(x.sales_count || 0), 0)),
          total: meus.length, desde: l.created_at || "",
          produtos: meus.slice(0, 4).map((x) => ({ id: x.id, titulo: semExemplo(x.title), preco: Number(x.price), img: foto(x), vendas: Number(x.sales_count || 0) })),
        };
      };
      return [...(v.data || []).map((l: any) => montar(l, "vendedor")), ...(e.data || []).map((l: any) => montar(l, "empresa"))];
    },
  });

// Quem a pessoa segue, e o botão que muda isso.
export const useSeguir = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const chave = ["sigo_lojas", user?.id];
  const { data: sigo = [] } = useQuery({
    queryKey: chave,
    enabled: !!user,
    queryFn: async () => {
      const bd = supabase as any;
      const [v, e] = await Promise.all([
        bd.from("seller_follows").select("seller_id").eq("user_id", user!.id),
        bd.from("company_follows").select("company_id").eq("user_id", user!.id),
      ]);
      return [...(v.data || []).map((x: any) => `vendedor:${x.seller_id}`), ...(e.data || []).map((x: any) => `empresa:${x.company_id}`)] as string[];
    },
  });

  const alternar = async (l: LojaCompleta) => {
    if (!user) { navigate("/auth"); return; }
    const ja = sigo.includes(l.chave);
    const tabela = l.tipo === "empresa" ? "company_follows" : "seller_follows";
    const coluna = l.tipo === "empresa" ? "company_id" : "seller_id";
    qc.setQueryData<string[]>(chave, (v = []) => (ja ? v.filter((x) => x !== l.chave) : [...v, l.chave]));
    const bd = (supabase as any).from(tabela);
    const { error } = ja ? await bd.delete().eq(coluna, l.id).eq("user_id", user.id) : await bd.insert({ [coluna]: l.id, user_id: user.id });
    if (error) toast.error("Não deu para guardar. Tenta de novo.");
    qc.invalidateQueries({ queryKey: chave });
    qc.invalidateQueries({ queryKey: ["diretorio_lojas"] });
  };

  return { segue: (chaveLoja: string) => sigo.includes(chaveLoja), alternar };
};

export const Logo = ({ l, className = "" }: { l: { nome: string; logo: string | null }; className?: string }) => (
  <span className={`flex-shrink-0 overflow-hidden bg-white flex items-center justify-center font-extrabold text-[#B4530A] ${className}`}>
    {l.logo ? <img src={l.logo} alt="" loading="lazy" className="w-full h-full object-cover" /> : l.nome.charAt(0).toUpperCase()}
  </span>
);

export const CartaoLoja = ({ l }: { l: LojaCompleta }) => {
  const { segue, alternar } = useSeguir();
  const sim = segue(l.chave);
  return (
    <article className="rounded-[14px] border border-[#EFE7DC] bg-white overflow-hidden flex flex-col">
      <Link to={linkLoja(l)} className="block relative h-[92px] md:h-[110px]" aria-label={`Visitar ${l.nome}`}>
        {l.capa
          ? <img src={l.capa} alt="" loading="lazy" className="w-full h-full object-cover" />
          : <span className="block w-full h-full" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }} />}
        {l.tipo === "empresa" && <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#2B1A10] text-white text-[10.5px] font-extrabold">Empresa</span>}
      </Link>
      <div className="px-3 pb-3 flex-1 flex flex-col">
        <div className="flex items-end gap-2.5 -mt-6">
          <Logo l={l} className="relative w-16 h-16 rounded-[12px] border-[3px] border-white shadow text-[24px]" />
          <button onClick={() => alternar(l)} aria-pressed={sim}
            className={`ml-auto relative h-8 px-3.5 rounded-full text-[12.5px] font-extrabold flex items-center gap-1 border ${sim ? "bg-[#E2F4E9] border-[#CDEBD9] text-[#0F5C34]" : "bg-white border-[#0053E2] text-[#0053E2]"}`}>
            {sim ? <><Check className="w-3.5 h-3.5" /> A seguir</> : <><Plus className="w-3.5 h-3.5" /> Seguir</>}
          </button>
        </div>
        <Link to={linkLoja(l)} className="mt-2 block">
          <p className="flex items-center gap-1 text-[16px] font-extrabold text-[#2B1A10]">
            <span className="truncate">{semExemplo(l.nome)}</span>
            {l.verificada && <BadgeCheck className="w-4 h-4 flex-shrink-0 text-[#0053E2]" aria-label="Loja verificada" />}
          </p>
          {l.frase && <p className="text-[12.5px] leading-snug text-gray-500 line-clamp-2">{semExemplo(l.frase).replace(/\s*Loja de exemplo do site de teste\./i, "")}</p>}
        </Link>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#5b5047]">
          {l.nota > 0 && l.opinioes > 0 && <span className="flex items-center gap-0.5 font-extrabold text-[#14100c]"><Star className="w-3.5 h-3.5 text-[#F5A623] fill-[#F5A623]" /> {l.nota.toFixed(1)}<span className="font-normal text-gray-500">({l.opinioes})</span></span>}
          <span><b>{l.total}</b> {l.total === 1 ? "produto" : "produtos"}</span>
          {l.vendas > 0 && <span><b>{l.vendas}</b> vendidos</span>}
          <span><b>{l.seguidores}</b> {l.seguidores === 1 ? "seguidor" : "seguidores"}</span>
          {l.zona && <span className="flex items-center gap-0.5"><MapPin className="w-3 h-3" />{l.zona}</span>}
        </p>
        {l.produtos.length > 0 && (
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {l.produtos.slice(0, 3).map((p) => (
              <Link key={p.id} to={`/produto/${p.id}`} aria-label={p.titulo} className="block">
                <span className="block aspect-square rounded-[8px] border border-[#F0E8DD] overflow-hidden">
                  <img src={p.img || "/placeholder.svg"} alt="" loading="lazy" className="w-full h-full object-contain p-1" />
                </span>
                <span className="block mt-0.5 text-[12px] font-extrabold text-[#14100c] truncate">{kz(p.preco)}</span>
              </Link>
            ))}
          </div>
        )}
        <Link to={linkLoja(l)} className="mt-auto pt-2.5 block">
          <span className="h-9 rounded-full bg-[#2B1A10] text-white text-[12.5px] font-extrabold flex items-center justify-center gap-1.5"><Store className="w-3.5 h-3.5" /> Visitar loja</span>
        </Link>
      </div>
    </article>
  );
};

type Ordem = "destaque" | "nota" | "vendas" | "seguidores" | "produtos" | "sigo";
const ORDENS: { id: Ordem; nome: string }[] = [
  { id: "destaque", nome: "Em destaque" }, { id: "vendas", nome: "Mais vendidas" }, { id: "nota", nome: "Melhor nota" },
  { id: "seguidores", nome: "Mais seguidas" }, { id: "produtos", nome: "Mais produtos" }, { id: "sigo", nome: "Que sigo" },
];
const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const Diretorio = ({ titulo, resumo, Icone, filtro, tipos, vazio, rodape }: {
  titulo: string; resumo: string; Icone: LucideIcon; filtro: (l: LojaCompleta) => boolean;
  tipos?: boolean; vazio: string; rodape?: React.ReactNode;
}) => {
  const { data = [], isLoading, isError, refetch } = useDiretorio();
  const { segue } = useSeguir();
  const [procura, setProcura] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("destaque");
  const [zona, setZona] = useState("");
  const [tipo, setTipo] = useState<"" | "vendedor" | "empresa">("");

  const todas = useMemo(() => data.filter(filtro), [data]);
  const zonas = [...new Set(todas.map((l) => l.zona).filter(Boolean))].sort();
  const q = simples(procura.trim());
  const lista = todas
    .filter((l) => (!q || simples(`${l.nome} ${l.frase} ${l.produtos.map((p) => p.titulo).join(" ")}`).includes(q))
      && (!zona || l.zona === zona) && (!tipo || l.tipo === tipo) && (ordem !== "sigo" || segue(l.chave)))
    .sort((a, b) => ordem === "nota" ? b.nota - a.nota || b.opinioes - a.opinioes : ordem === "vendas" ? b.vendas - a.vendas
      : ordem === "seguidores" ? b.seguidores - a.seguidores : ordem === "produtos" ? b.total - a.total : 0);
  const chip = (activo: boolean) => `flex-shrink-0 h-9 px-3.5 rounded-full border text-[13px] whitespace-nowrap ${activo ? "bg-[#2B1A10] border-[#2B1A10] text-white font-extrabold" : "bg-white border-[#E5DACB] text-[#3D1C08] font-semibold"}`;
  const limpar = () => { setProcura(""); setZona(""); setTipo(""); setOrdem("destaque"); };

  return (
    <div className="pdp-body mx-auto max-w-[2400px] px-3 md:px-6 pt-1 pb-10">
      <header className="relative overflow-hidden rounded-[16px] text-white p-4 md:p-7" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>
        <Icone aria-hidden className="absolute -right-5 -bottom-6 w-32 h-32 md:w-48 md:h-48 text-white/15" strokeWidth={1.4} />
        <h1 className="relative text-[25px] md:text-[36px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{titulo}</h1>
        <p className="relative mt-0.5 text-[13.5px] md:text-[15.5px] text-white/90">{resumo}</p>
        <label className="relative mt-3 flex items-center gap-2 h-12 px-4 rounded-full bg-white text-[#2B1A10] max-w-xl">
          <Search className="w-4 h-4 flex-shrink-0 text-[#8a6a4a]" />
          <input value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="Nome da loja ou produto" aria-label="Procurar loja" enterKeyHint="search" className="flex-1 min-w-0 bg-transparent text-[16px] focus:outline-none" />
          {procura && <button onClick={() => setProcura("")} aria-label="Limpar" className="w-8 h-8 -mr-2 flex items-center justify-center"><X className="w-4 h-4" /></button>}
        </label>
      </header>

      <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 py-2.5">
        {tipos && (["vendedor", "empresa"] as const).map((t) => (
          <button key={t} aria-pressed={tipo === t} onClick={() => setTipo(tipo === t ? "" : t)} className={chip(tipo === t)}>{t === "empresa" ? "Empresas" : "Vendedores"}</button>
        ))}
        {ORDENS.map((o) => <button key={o.id} aria-pressed={ordem === o.id} onClick={() => setOrdem(o.id)} className={chip(ordem === o.id)}>{o.nome}</button>)}
        {zonas.length > 1 && (
          <select aria-label="Província" value={zona} onChange={(e) => setZona(e.target.value)} className={`${chip(!!zona)} appearance-none`}>
            <option value="">Todas as zonas</option>
            {zonas.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        )}
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 animate-pulse">{[0, 1, 2, 3].map((i) => <div key={i} className="h-72 rounded-[14px] bg-[#F6F2EC]" />)}</div>
      ) : isError ? (
        <p className="py-10 text-center text-[14px]">Não conseguimos carregar as lojas. <button onClick={() => refetch()} className="font-extrabold text-[#0053E2]">Tentar de novo</button></p>
      ) : !lista.length ? (
        <div className="rounded-[14px] border border-[#EFE7DC] bg-white px-4 py-10 text-center">
          <Store className="w-10 h-10 mx-auto text-[#E8531F]" />
          <p className="mt-2 text-[15px] font-extrabold text-[#2B1A10]">{todas.length ? (ordem === "sigo" ? "Ainda não segues nenhuma destas lojas" : "Nenhuma loja com esses filtros") : vazio}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {todas.length
              ? <button onClick={limpar} className="h-10 px-5 rounded-full border border-[#E5DACB] text-[13px] font-extrabold text-[#3D1C08]">Ver todas</button>
              : <Link to="/vendedores" className="h-10 px-5 rounded-full bg-[#F97316] text-white text-[13px] font-extrabold flex items-center">Ver vendedores</Link>}
          </div>
        </div>
      ) : (
        <>
          <p className="mb-2 text-[12.5px] text-gray-500">{lista.length} {lista.length === 1 ? "loja" : "lojas"}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">{lista.map((l) => <CartaoLoja key={l.chave} l={l} />)}</div>
        </>
      )}
      {rodape}
    </div>
  );
};
