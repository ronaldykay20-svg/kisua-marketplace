import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Crown, Search, Star, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { kz, semExemplo } from "@/components/home/dados";
import { linkLoja, Logo, useDiretorio } from "@/components/lojas/Diretorio";

type Aba = "produtos" | "vendedor" | "empresa";
const ABAS: { id: Aba; nome: string }[] = [{ id: "produtos", nome: "Produtos" }, { id: "vendedor", nome: "Vendedores" }, { id: "empresa", nome: "Empresas" }];
interface Linha { id: string; nome: string; img: string | null; vendas: number; nota: number; detalhe: string; para: string; verificada?: boolean }

const useProdutosVendidos = () =>
  useQuery({
    queryKey: ["ranking_produtos"],
    staleTime: 1000 * 60 * 2,
    queryFn: async (): Promise<Linha[]> => {
      const { data, error } = await (supabase as any).from("products")
        .select("id,title,price,image_url,sales_count,rating,product_media(url,is_cover)")
        .eq("is_active", true).order("sales_count", { ascending: false, nullsFirst: false }).limit(30);
      if (error) throw error;
      return [...(data || [])].sort((a: any, b: any) => Number(b.sales_count || 0) - Number(a.sales_count || 0)).map((p: any) => ({
        id: p.id, nome: semExemplo(p.title), img: (p.product_media?.find((m: any) => m.is_cover) || p.product_media?.[0])?.url || p.image_url,
        vendas: Number(p.sales_count || 0), nota: Number(p.rating || 0), detalhe: kz(p.price), para: `/produto/${p.id}`,
      }));
    },
  });

const MEDALHAS = ["#E8A400", "#8A94A6", "#B4570A"];

const Ranking = () => {
  const [aba, setAba] = useState<Aba>("produtos");
  const [procura, setProcura] = useState("");
  const produtos = useProdutosVendidos();
  const lojas = useDiretorio();
  const carregar = aba === "produtos" ? produtos.isLoading : lojas.isLoading;

  const linhas: Linha[] = aba === "produtos" ? produtos.data || [] : (lojas.data || [])
    .filter((l) => l.tipo === aba)
    .sort((a, b) => b.vendas - a.vendas || b.nota - a.nota)
    .map((l) => ({ id: l.id, nome: semExemplo(l.nome), img: l.logo, vendas: l.vendas, nota: l.opinioes > 0 ? l.nota : 0, detalhe: `${l.total} produtos`, para: linkLoja(l), verificada: l.verificada }));

  const posicoes = new Map(linhas.map((l, i) => [l.id, i + 1]));
  const q = procura.trim().toLowerCase();
  const podio = q ? [] : linhas.slice(0, 3);
  const resto = q ? linhas.filter((l) => l.nome.toLowerCase().includes(q)) : linhas.slice(3);
  const maximo = Math.max(1, ...linhas.map((l) => l.vendas));

  return (
    <div className="pdp-body mx-auto max-w-[900px] px-3 md:px-6 pt-1 pb-10">
      <header className="relative overflow-hidden rounded-[16px] text-white p-4 md:p-6" style={{ background: "linear-gradient(120deg,#2B1A10,#8a3d16)" }}>
        <Trophy aria-hidden className="absolute -right-4 -bottom-5 w-32 h-32 text-white/15" strokeWidth={1.4} />
        <h1 className="relative text-[25px] md:text-[34px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Os mais vendidos</h1>
        <p className="relative text-[13.5px] text-white/85">O que Angola está a comprar no Zangu.</p>
      </header>

      <div role="tablist" className="mt-2.5 grid grid-cols-3 gap-1 rounded-full bg-[#F6F2EC] p-1">
        {ABAS.map((a) => (
          <button key={a.id} role="tab" aria-selected={aba === a.id} onClick={() => { setAba(a.id); setProcura(""); }}
            className={`h-10 rounded-full text-[13px] font-extrabold ${aba === a.id ? "bg-white text-[#2B1A10] shadow" : "text-[#8a6a4a]"}`}>{a.nome}</button>
        ))}
      </div>

      {carregar ? (
        <div className="mt-3 space-y-2 animate-pulse">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-16 rounded-[12px] bg-[#F6F2EC]" />)}</div>
      ) : !linhas.length ? (
        <div className="mt-3 rounded-[14px] border border-[#EFE7DC] bg-white py-10 px-4 text-center">
          <Trophy className="w-10 h-10 mx-auto text-[#E8531F]" />
          <p className="mt-2 text-[15px] font-extrabold text-[#2B1A10]">Ainda não há classificação aqui</p>
          <Link to="/vendedores" className="mt-3 inline-flex h-10 px-5 items-center rounded-full bg-[#F97316] text-white text-[13px] font-extrabold">Ver vendedores</Link>
        </div>
      ) : (
        <>
          {podio.length > 0 && (
            <div className="mt-6 grid grid-cols-3 gap-2 items-end">
              {[1, 0, 2].map((i) => {
                const l = podio[i];
                if (!l) return <span key={i} />;
                return (
                  <Link key={l.id} to={l.para} className={`relative rounded-[14px] border bg-white px-1.5 pb-2.5 pt-5 text-center ${i === 0 ? "border-[#E8A400] shadow-md -translate-y-3" : "border-[#EFE7DC]"}`}>
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full text-white text-[13px] font-extrabold flex items-center justify-center" style={{ background: MEDALHAS[i] }}>
                      {i === 0 ? <Crown className="w-4 h-4" /> : i + 1}
                    </span>
                    <Logo l={{ nome: l.nome, logo: l.img }} className={`mx-auto ${i === 0 ? "w-20 h-20" : "w-16 h-16"} ${aba === "produtos" ? "rounded-[10px]" : "rounded-full"} border border-[#F0E8DD] text-[22px]`} />
                    <p className="mt-1.5 text-[12px] font-bold leading-tight text-[#2B1A10] line-clamp-2 min-h-[30px]">{l.nome}</p>
                    <p className="text-[12px] font-extrabold text-[#E8531F]">{l.vendas} vendidos</p>
                  </Link>
                );
              })}
            </div>
          )}

          <label className="mt-2 flex items-center gap-2 h-11 px-3.5 rounded-full border border-[#E5DACB] bg-white">
            <Search className="w-4 h-4 text-[#8a6a4a]" />
            <input value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="Procurar na classificação" aria-label="Procurar na classificação" className="flex-1 min-w-0 bg-transparent text-[16px] md:text-[14px] focus:outline-none" />
          </label>

          <ol className="mt-2 rounded-[14px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD]">
            {resto.map((l) => (
              <li key={l.id}>
                <Link to={l.para} className="flex items-center gap-2.5 p-2.5">
                  <span className="w-7 text-center text-[15px] font-extrabold text-[#8a6a4a] tabular-nums">{posicoes.get(l.id)}</span>
                  <Logo l={{ nome: l.nome, logo: l.img }} className={`w-12 h-12 border border-[#F0E8DD] ${aba === "produtos" ? "rounded-[8px]" : "rounded-full"}`} />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-1 text-[13.5px] font-bold text-[#2B1A10]"><span className="truncate">{l.nome}</span>{l.verificada && <BadgeCheck className="w-3.5 h-3.5 flex-shrink-0 text-[#0053E2]" />}</span>
                    <span className="flex items-center gap-2 text-[11.5px] text-gray-500">{l.detalhe}{l.nota > 0 && <span className="flex items-center gap-0.5"><Star className="w-3 h-3 text-[#F5A623] fill-[#F5A623]" />{l.nota.toFixed(1)}</span>}</span>
                    <span className="block mt-1 h-1.5 rounded-full bg-[#F6F2EC]"><span className="block h-full rounded-full bg-[#F97316]" style={{ width: `${Math.round((l.vendas / maximo) * 100)}%` }} /></span>
                  </span>
                  <span className="text-right text-[12px] font-extrabold text-[#14100c] tabular-nums">{l.vendas}<span className="block text-[10px] font-normal text-gray-500">vendidos</span></span>
                </Link>
              </li>
            ))}
            {!resto.length && <li className="p-4 text-center text-[13px] text-gray-500">{q ? "Nada com esse nome." : "São só estes por agora."}</li>}
          </ol>
        </>
      )}
    </div>
  );
};

export default Ranking;
