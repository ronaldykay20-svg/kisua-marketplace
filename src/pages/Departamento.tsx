import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Historias from "@/components/home/Historias";
import Montras from "@/components/home/Montras";
import Listagem, { type Grupo } from "@/components/category/Listagem";
import Subcategorias from "@/components/category/Subcategorias";
import Sala from "@/components/departamento/Sala";
import Prateleiras from "@/components/departamento/Prateleiras";
import { useVitrine, useCatalogo, recorte } from "@/components/home/dados";
import { useDeviceLayout } from "@/hooks/useDeviceLayout";
import { DEPARTAMENTOS } from "@/lib/departamentos";

// Página de um departamento: todas as lojas, empresas e vendedores que têm
// produtos nas categorias dele, e todos esses produtos.
const Departamento = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useVitrine();
  const catalogo = useCatalogo(data);
  const dep = DEPARTAMENTOS.find((d) => d.slug === slug);
  const pc = useDeviceLayout() === "desktop";

  const v = useMemo(() => {
    if (!data || !dep) return null;
    const mae = data.cats.find((c) => c.slug === dep.slug);
    const cats = data.cats.filter((c) => mae && c.parent_id === mae.id);
    const ids = new Set([...cats.map((c) => c.id), ...(mae ? [mae.id] : [])]);
    const products = catalogo.products.filter((p) => p.category_id && ids.has(p.category_id));
    const lojas = data.todas
      .map((l) => {
        const meus = products.filter((p) => (l.empresa ? p.company_id : p.seller_id) === l.id);
        return { l, n: meus.length, fotos: meus.slice(0, 3), meus };
      })
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n);
    const subs = cats.filter((c) => products.some((p) => p.category_id === c.id));
    return { products, lojas, subs };
  }, [data, dep, catalogo.products]);

  const grupos: Grupo[] = useMemo(
    () => (v?.subs || []).map((c) => ({ id: c.id, nome: c.name, tem: (p) => p.category_id === c.id })),
    [v?.subs],
  );

  if (!dep) return (
    <div className="px-4 py-16 text-center">
      <p className="text-[15px]">Este departamento não existe.</p>
      <button onClick={() => navigate("/categorias")} className="mt-3 h-11 px-5 rounded-md bg-[#3D1C08] text-white font-bold">Ver categorias</button>
    </div>
  );

  return (
    <div className="pdp-body mx-auto max-w-[2400px] px-3 md:px-6 pt-2 pb-8">
      {/* no computador os departamentos já estão no cabeçalho */}
      <nav aria-label="Departamentos" className="hidden md:flex xl:hidden gap-5 overflow-x-auto scrollbar-hide text-[14px] md:text-[15px] font-bold whitespace-nowrap -mx-3 px-3 md:mx-0 md:px-0 mb-2 text-[#3D1C08]">
        {DEPARTAMENTOS.map((d) => (
          <button key={d.slug} onClick={() => navigate(`/departamento/${d.slug}`, { replace: true })} aria-current={d.slug === dep.slug ? "page" : undefined}
            className={`h-10 border-b-[3px] ${d.slug === dep.slug ? "border-[#F97316]" : "border-transparent"}`}>{d.nome}</button>
        ))}
      </nav>

      {pc && v && v.products.length > 0 ? (
        <Sala key={dep.slug} dep={dep} subs={v.subs} products={v.products} nLojas={v.lojas.length} />
      ) : (
        <header className="relative overflow-hidden rounded-lg h-[140px] md:h-[220px] text-white" style={{ background: dep.fundo }}>
          <span aria-hidden className="absolute -right-16 -top-16 w-[260px] h-[260px] rounded-full bg-white/10" />
          <div className="relative z-10 p-4 md:p-8">
            <h1 className="text-[27px] md:text-[42px] font-extrabold leading-none" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{dep.nome}</h1>
            {v && <p className="mt-2 text-[13px] md:text-[16px] text-white/85">{v.lojas.length} {v.lojas.length === 1 ? "loja" : "lojas"} · {v.products.length} produtos</p>}
          </div>
          <div className="absolute right-2 bottom-2 w-[72%] md:w-[55%] h-[76px] md:h-[184px] flex items-end justify-end gap-1">
            {dep.imgs.map((i) => <img key={i} src={recorte(i)} alt="" className="min-w-0 w-1/3 h-full object-contain object-bottom" />)}
          </div>
        </header>
      )}

      {isLoading && <div className="h-[300px] mt-4 rounded-lg bg-[#f4ede4]" />}
      {isError && (
        <div className="py-8 text-center">
          <p className="text-[14px]">Não conseguimos carregar. Verifica a ligação à internet.</p>
          <button onClick={() => refetch()} className="mt-3 h-11 px-5 rounded-md bg-[#3D1C08] text-white font-bold">Tentar de novo</button>
        </div>
      )}

      {v && !v.products.length && <p className="py-10 text-center text-[14px] text-gray-500">Ainda não há lojas com produtos neste departamento.</p>}

      {v && v.products.length > 0 && (
        <>
          {!pc && v.subs.length > 1 && (
            <Subcategorias className="mt-3" itens={v.subs.map((c) => ({
              id: c.id, nome: c.name, img: c.image_url || v.products.find((p) => p.category_id === c.id)?.image_url || null, para: `/categoria/${c.slug}`,
            }))} />
          )}

          {pc ? (
            <>
              <div id="lojas-dep" className="scroll-mt-[150px] mt-9 mb-3 flex items-baseline gap-4">
                <h2 className="text-[27px] font-extrabold text-[#2B1A10]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>As lojas de {dep.nome}</h2>
                <p className="text-[14px] text-[#7a6756]">Clica numa peça para a ver, ou no círculo da loja para ver a história dela.</p>
              </div>
              <Prateleiras items={v.lojas} />
              <Historias soVisor soDestas lojas={v.lojas.filter((x) => !x.l.empresa).map((x) => x.l)} products={v.products} />
            </>
          ) : (
            <>
              <Historias soDestas className="mt-3" lojas={v.lojas.filter((x) => !x.l.empresa).map((x) => x.l)} products={v.products} />
              <h2 className="mt-4 mb-2.5 text-[17px] md:text-[21px] font-extrabold text-[#2B1A10]">Lojas de {dep.nome}</h2>
              <Montras items={v.lojas} />
            </>
          )}

          <h2 id="produtos-dep" className="scroll-mt-[150px] mt-9 mb-1 text-[19px] md:text-[27px] font-extrabold text-[#2B1A10]">Produtos de {dep.nome}</h2>
          <Listagem key={dep.slug} products={v.products} lojas={data?.todas} grupos={grupos} />
        </>
      )}
    </div>
  );
};

export default Departamento;
