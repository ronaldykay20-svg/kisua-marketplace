import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Historias from "@/components/home/Historias";
import Feed, { type Filtro } from "@/components/home/Feed";
import { Montra } from "@/components/home/Montras";
import { useVitrine, recorte } from "@/components/home/dados";
import { DEPARTAMENTOS } from "@/lib/departamentos";

// Página de um departamento: todas as lojas, empresas e vendedores que têm
// produtos nas categorias dele, e todos esses produtos.
const Departamento = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useVitrine();
  const [filtro, setFiltro] = useState("tudo");
  const dep = DEPARTAMENTOS.find((d) => d.slug === slug);

  useEffect(() => { setFiltro("tudo"); }, [slug]);

  const v = useMemo(() => {
    if (!data || !dep) return null;
    const mae = data.cats.find((c) => c.slug === dep.slug);
    const cats = data.cats.filter((c) => mae && c.parent_id === mae.id);
    const ids = new Set([...cats.map((c) => c.id), ...(mae ? [mae.id] : [])]);
    const products = data.products.filter((p) => p.category_id && ids.has(p.category_id));
    const lojas = data.todas
      .map((l) => {
        const meus = products.filter((p) => (l.empresa ? p.company_id : p.seller_id) === l.id);
        return { l, n: meus.length, fotos: meus.slice(0, 3), meus };
      })
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n);
    const subs = cats.filter((c) => products.some((p) => p.category_id === c.id));
    return { products, lojas, subs };
  }, [data, dep]);

  const extra: Filtro[] = useMemo(
    () => (v?.subs || []).map((c) => ({ id: c.id, nome: c.name, passa: (p) => p.category_id === c.id })),
    [v?.subs],
  );

  if (!dep) return (
    <div className="px-4 py-16 text-center">
      <p className="text-[15px]">Este departamento não existe.</p>
      <button onClick={() => navigate("/categorias")} className="mt-3 h-11 px-5 rounded-md bg-[#3D1C08] text-white font-bold">Ver categorias</button>
    </div>
  );

  return (
    <div className="pdp-body mx-auto max-w-[1600px] px-3 md:px-6 pt-2 pb-8">
      <nav aria-label="Departamentos" className="flex gap-5 overflow-x-auto scrollbar-hide text-[14px] md:text-[15px] font-bold whitespace-nowrap -mx-3 px-3 md:mx-0 md:px-0 mb-2 text-[#3D1C08]">
        {DEPARTAMENTOS.map((d) => (
          <button key={d.slug} onClick={() => navigate(`/departamento/${d.slug}`, { replace: true })} aria-current={d.slug === dep.slug ? "page" : undefined}
            className={`h-10 border-b-[3px] ${d.slug === dep.slug ? "border-[#F97316]" : "border-transparent"}`}>{d.nome}</button>
        ))}
      </nav>

      <header className="relative overflow-hidden rounded-lg h-[170px] md:h-[240px] text-white" style={{ background: dep.fundo }}>
        <span aria-hidden className="absolute -right-16 -top-16 w-[260px] h-[260px] rounded-full bg-white/10" />
        <div className="relative z-10 p-4 md:p-8">
          <h1 className="text-[27px] md:text-[42px] font-extrabold leading-none" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{dep.nome}</h1>
          {v && <p className="mt-2 text-[13px] md:text-[16px] text-white/85">{v.lojas.length} {v.lojas.length === 1 ? "loja" : "lojas"} · {v.products.length} produtos</p>}
        </div>
        <div className="absolute right-2 bottom-2 w-[72%] md:w-[55%] h-[92px] md:h-[200px] flex items-end justify-end gap-1">
          {dep.imgs.map((i) => <img key={i} src={recorte(i)} alt="" className="min-w-0 w-1/3 h-full object-contain object-bottom" />)}
        </div>
      </header>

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
          {v.subs.length > 1 && (
            <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 mt-3">
              {v.subs.map((c) => c.image_url && (
                <button key={c.id} aria-label={c.name} title={c.name} onClick={() => window.dispatchEvent(new CustomEvent("zangu:filtro", { detail: c.id }))}
                  className="flex-shrink-0 w-[76px] h-[76px] md:w-[96px] md:h-[96px] rounded-lg bg-[#F5F3F0] p-1.5">
                  <img src={c.image_url} alt="" loading="lazy" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}

          <Historias soDestas className="mt-3" lojas={v.lojas.filter((x) => !x.l.empresa).map((x) => x.l)} products={v.products} />

          <h2 className="mt-5 mb-3 text-[17px] md:text-[21px] font-extrabold text-[#2B1A10]">Lojas de {dep.nome}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {v.lojas.map((x) => <Montra key={x.l.id} l={x.l} n={x.n} fotos={x.fotos} />)}
          </div>

          <Feed className="mt-8" titulo={`Produtos de ${dep.nome}`} products={v.products} lojas={v.lojas.map((x) => x.l)}
            extra={extra} escolhido={filtro} onEscolher={setFiltro} />
        </>
      )}
    </div>
  );
};

export default Departamento;
