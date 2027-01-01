import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronRight, Search, Trophy } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Listagem, { type Grupo } from "@/components/category/Listagem";
import Cartao from "@/components/home/Cartao";
import { useVitrine, recorte, kz, type Cat, type P } from "@/components/home/dados";
import { DEPARTAMENTOS } from "@/lib/departamentos";

// Página de todas as categorias. No telemóvel: as categorias numa coluna à
// esquerda e as subcategorias ao lado. No computador: um bloco por categoria.
// Por baixo, o catálogo inteiro com filtros.

const FUNDO = "linear-gradient(120deg,#6e2718,#cf7436)";

// Os produtos que o administrador patrocina (tabela `ads`)
const usePatrocinados = () =>
  useQuery({
    queryKey: ["ads_produtos"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("ads").select("ref_id")
        .eq("type", "produto").eq("is_active", true).order("created_at", { ascending: false });
      return [...new Set(((data || []) as any[]).map((a) => a.ref_id as string))];
    },
  });

const Azulejo = ({ c, img }: { c: Cat; img: string | null }) => (
  <Link to={`/categoria/${c.slug}`} className="min-w-0 text-center group">
    <span className="block aspect-square rounded-[14px] bg-white border border-[#EFE7DC] p-1.5">
      {img && <img src={img} alt="" loading="lazy" className="w-full h-full object-contain mix-blend-multiply transition-transform md:group-hover:scale-105" />}
    </span>
    <span className="mt-1 block text-[11.5px] md:text-[12.5px] font-semibold leading-tight text-[#2B1A10] line-clamp-2">{c.name}</span>
  </Link>
);

const Categorias = () => {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [procura, setProcura] = useState("");
  const { hash } = useLocation();
  const { data, isLoading, isError, refetch } = useVitrine();
  const { data: idsPatrocinados } = usePatrocinados();

  const maes = useMemo(() => {
    if (!data) return [];
    return data.cats.filter((c) => !c.parent_id).map((m) => {
      const todasFilhas = data.cats.filter((c) => c.parent_id === m.id);
      const ids = new Set([m.id, ...todasFilhas.map((c) => c.id)]);
      const produtos = data.products.filter((p) => p.category_id && ids.has(p.category_id));
      const filhas = todasFilhas.filter((c) => produtos.some((p) => p.category_id === c.id))
        .map((c) => ({ c, img: c.image_url || produtos.find((p) => p.category_id === c.id)?.image_url || null }));
      const dep = DEPARTAMENTOS.find((d) => d.slug === m.slug);
      const maisPedidos = [...produtos].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).slice(0, 6);
      return { m, ids, produtos, filhas, dep, maisPedidos, para: dep ? `/departamento/${m.slug}` : `/categoria/${m.slug}` };
    }).filter((x) => x.produtos.length > 0);
  }, [data]);

  const grupos: Grupo[] = useMemo(
    () => maes.map((x) => ({ id: x.m.id, nome: x.m.name, tem: (p: P) => !!p.category_id && x.ids.has(p.category_id) })),
    [maes],
  );

  // Quem chega por «…#todos» (entrega grátis, por exemplo) cai logo na lista
  useEffect(() => {
    if (hash !== "#todos" || !data) return;
    const t = setTimeout(() => document.getElementById("todos")?.scrollIntoView({ block: "start" }), 250);
    return () => clearTimeout(t);
  }, [hash, !!data]);

  const escolhida = maes.find((x) => x.m.slug === sp.get("ver")) || maes[0];
  const escolher = (slug: string) => {
    const novo = new URLSearchParams(sp);
    novo.set("ver", slug);
    setSp(novo, { replace: true });
  };
  const patrocinados = (idsPatrocinados || []).map((id) => data?.products.find((p) => p.id === id)).filter(Boolean) as P[];

  const procurar = (e: React.FormEvent) => {
    e.preventDefault();
    if (procura.trim()) navigate(`/pesquisa?q=${encodeURIComponent(procura.trim())}`);
  };

  return (
    <div className="pdp-body mx-auto max-w-[2400px] px-3 md:px-6 pt-2 pb-10">
      <h1 className="text-[25px] md:text-[34px] font-extrabold leading-tight text-[#2B1A10]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Categorias</h1>

      <form onSubmit={procurar} role="search" className="md:hidden mt-2 flex items-center gap-2 h-11 px-3.5 rounded-full bg-[#F6F2EC]">
        <Search className="w-4 h-4 text-[#8a6a4a]" />
        <input value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="O que procuras?" aria-label="Pesquisar" enterKeyHint="search"
          className="flex-1 min-w-0 bg-transparent text-[16px] text-[#2B1A10] focus:outline-none" />
      </form>

      {isLoading && <div className="h-[420px] mt-3 rounded-[14px] bg-[#f4ede4]" />}
      {isError && !data && (
        <div className="py-10 text-center">
          <p className="text-[14px]">Não conseguimos carregar. Verifica a ligação à internet.</p>
          <button onClick={() => refetch()} className="mt-3 h-11 px-5 rounded-full bg-[#F97316] text-white font-bold">Tentar de novo</button>
        </div>
      )}

      {escolhida && (
        <div className="md:hidden mt-3 -mx-3 flex border-y border-[#F0E8DD]">
          <div role="tablist" aria-orientation="vertical" className="w-[88px] flex-shrink-0 bg-[#F6F2EC]">
            {maes.map((x) => {
              const sim = x.m.id === escolhida.m.id;
              return (
                <button key={x.m.id} role="tab" aria-selected={sim} onClick={() => escolher(x.m.slug)}
                  className={`relative w-full px-1.5 py-2.5 flex flex-col items-center gap-1 ${sim ? "bg-white" : ""}`}>
                  {sim && <span aria-hidden className="absolute left-0 inset-y-3 w-1 rounded-r-full bg-[#F97316]" />}
                  <span className="w-12 h-12 rounded-full bg-white overflow-hidden">
                    <img src={x.m.image_url || x.produtos[0].image_url || "/placeholder.svg"} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </span>
                  <span className={`text-[11px] leading-tight text-center ${sim ? "font-extrabold text-[#B4530A]" : "font-semibold text-[#3D1C08]"}`}>{x.m.name}</span>
                </button>
              );
            })}
          </div>

          <div role="tabpanel" aria-label={escolhida.m.name} className="flex-1 min-w-0 p-2.5">
            <Link to={escolhida.para} className="relative block h-[84px] overflow-hidden rounded-[14px] text-white p-3" style={{ background: escolhida.dep?.fundo || FUNDO }}>
              <span className="relative z-10 block text-[17px] font-extrabold leading-tight max-w-[62%]">{escolhida.m.name}</span>
              <span className="relative z-10 mt-1 flex items-center text-[12px] font-bold text-white/90">Ver tudo ({escolhida.produtos.length}) <ChevronRight className="w-3.5 h-3.5" /></span>
              {escolhida.dep && <img src={recorte(escolhida.dep.imgs[0])} alt="" className="absolute right-1 bottom-0 h-[80px] w-[38%] object-contain object-bottom" />}
            </Link>

            {escolhida.filhas.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-x-2 gap-y-3">
                {escolhida.filhas.map((f) => <Azulejo key={f.c.id} c={f.c} img={f.img} />)}
              </div>
            )}

            <h2 className="mt-4 mb-2 text-[14px] font-extrabold text-[#2B1A10]">Mais pedidos</h2>
            <div className="grid grid-cols-3 gap-x-2 gap-y-2.5">
              {escolhida.maisPedidos.map((p) => (
                <Link key={p.id} to={`/produto/${p.id}`} aria-label={`${p.title}, ${kz(p.price)}`} className="min-w-0 text-center">
                  <span className="block aspect-square rounded-[10px] bg-white border border-[#EFE7DC] p-1">
                    <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" className="w-full h-full object-contain mix-blend-multiply" />
                  </span>
                  <span className="mt-1 block text-[11.5px] font-extrabold text-[#14100c] whitespace-nowrap">{kz(p.price)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="hidden md:grid mt-4 grid-cols-2 xl:grid-cols-3 gap-4">
        {maes.map((x) => (
          <section key={x.m.id} aria-label={x.m.name} className="rounded-[16px] border border-[#EDE3D6] bg-white overflow-hidden">
            <Link to={x.para} className="relative block h-[116px] overflow-hidden text-white p-4" style={{ background: x.dep?.fundo || FUNDO }}>
              <span className="relative z-10 block text-[22px] font-extrabold leading-tight">{x.m.name}</span>
              <span className="relative z-10 mt-1.5 flex items-center text-[13px] font-bold text-white/90">Ver {x.produtos.length} produtos <ChevronRight className="w-4 h-4" /></span>
              <span className="absolute right-2 bottom-0 w-[52%] h-[108px] flex items-end justify-end gap-1">
                {x.dep?.imgs.slice(0, 2).map((i) => <img key={i} src={recorte(i)} alt="" loading="lazy" className="min-w-0 w-1/2 h-full object-contain object-bottom" />)}
              </span>
            </Link>
            {x.filhas.length > 0 && (
              <div className="grid grid-cols-4 min-[1700px]:grid-cols-5 gap-x-2.5 gap-y-3 p-3">
                {x.filhas.map((f) => <Azulejo key={f.c.id} c={f.c} img={f.img} />)}
              </div>
            )}
          </section>
        ))}
      </div>

      {patrocinados.length > 0 && (
        <section aria-label="Patrocinados" className="mt-6">
          <h2 className="mb-2.5 text-[19px] md:text-[23px] font-extrabold text-[#2B1A10]">Patrocinados</h2>
          <div className="flex gap-2.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0">
            {patrocinados.map((p) => <Cartao key={p.id} p={p} branco />)}
          </div>
        </section>
      )}

      {data && data.products.length > 0 && (
        <>
          <div id="todos" className="mt-6 mb-1 flex items-center justify-between gap-3 scroll-mt-28">
            <h2 className="text-[19px] md:text-[23px] font-extrabold text-[#2B1A10]">Todos os produtos</h2>
            <Link to="/ranking" className="flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#FFF1E6] text-[#B4530A] text-[12.5px] font-extrabold whitespace-nowrap">
              <Trophy className="w-4 h-4" /> Campeões
            </Link>
          </div>
          <Listagem products={data.products} lojas={data.todas} grupos={grupos} rotuloGrupo="Categoria" />
        </>
      )}
    </div>
  );
};

export default Categorias;
