import { useEffect, useMemo } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import Listagem, { type Grupo } from "@/components/category/Listagem";
import Subcategorias, { type ItemSub } from "@/components/category/Subcategorias";
import LojasPatrocinadas from "@/components/category/LojasPatrocinadas";
import { useVitrine, useProdutosDe, type Cat } from "@/components/home/dados";
import { useCategoryTracking } from "@/hooks/useCategoryTracking";
import { DEPARTAMENTOS } from "@/lib/departamentos";

const eDepartamento = (c: Cat) => DEPARTAMENTOS.some((d) => d.slug === c.slug);
const paginaDe = (c: Cat) => (eDepartamento(c) ? `/departamento/${c.slug}` : `/categoria/${c.slug}`);

// Página de uma categoria ou subcategoria: caminho, as vizinhas para trocar
// depressa, e os produtos com filtros.
const CategoriaDetalhe = () => {
  const { nome } = useParams();
  const navigate = useNavigate();
  const param = decodeURIComponent(nome || "");
  const { data, isLoading, isError, refetch } = useVitrine();

  const cats = data?.cats || [];
  const cat = cats.find((c) => c.slug === param) || cats.find((c) => c.name === param && !c.parent_id) || cats.find((c) => c.name === param);
  const mae = cat?.parent_id ? cats.find((c) => c.id === cat.parent_id) : undefined;
  const filhas = useMemo(() => (data?.cats || []).filter((c) => c.parent_id === cat?.id), [data, cat?.id]);
  const produtos = useProdutosDe(data, cat ? [cat.id, ...filhas.map((c) => c.id)] : []);

  const { trackCategoryView } = useCategoryTracking();
  useEffect(() => { if (cat?.id) trackCategoryView(cat.id, "menu"); }, [cat?.id]);

  const grupos: Grupo[] = useMemo(
    () => filhas.map((c) => ({ id: c.id, nome: c.name, tem: (p) => p.category_id === c.id })),
    [filhas],
  );

  if (cat && eDepartamento(cat)) return <Navigate to={`/departamento/${cat.slug}`} replace />;

  if (!cat) {
    if (isLoading) return <div className="px-3 py-4"><div className="h-[110px] rounded-[14px] bg-[#f4ede4]" /><div className="h-[320px] mt-3 rounded-[14px] bg-[#f4ede4]" /></div>;
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-[15px]">{isError ? "Não conseguimos carregar. Verifica a ligação à internet." : "Não encontrámos esta categoria."}</p>
        <button onClick={() => (isError ? refetch() : navigate("/categorias"))} className="mt-3 h-11 px-5 rounded-full bg-[#F97316] text-white font-bold">
          {isError ? "Tentar de novo" : "Ver categorias"}
        </button>
      </div>
    );
  }

  const temProdutos = (c: Cat) => (data?.products || []).some((p) => p.category_id === c.id);
  const imagem = (c: Cat) => c.image_url || data?.products.find((p) => p.category_id === c.id)?.image_url || null;
  const item = (c: Cat): ItemSub => ({ id: c.id, nome: c.name, img: imagem(c), para: paginaDe(c), actual: c.id === cat.id });

  const itens: ItemSub[] = filhas.length
    ? filhas.filter(temProdutos).map(item)
    : mae
      ? [{ id: "tudo", nome: `Tudo em ${mae.name}`, img: mae.image_url, para: paginaDe(mae) },
         ...cats.filter((c) => c.parent_id === mae.id && (c.id === cat.id || temProdutos(c))).map(item)]
      : [];

  return (
    <div className="pdp-body mx-auto max-w-[1600px] px-3 md:px-6 pt-2 pb-10">
      <nav aria-label="Caminho" className="flex items-center gap-1 text-[12.5px] text-gray-500 overflow-x-auto scrollbar-hide whitespace-nowrap">
        <Link to="/">Início</Link><ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
        <Link to="/categorias">Categorias</Link>
        {mae && <><ChevronRight className="w-3.5 h-3.5 flex-shrink-0" /><Link to={paginaDe(mae)} className="font-bold text-[#0053E2]">{mae.name}</Link></>}
      </nav>
      <h1 className="mt-1 mb-3 text-[25px] md:text-[34px] font-extrabold leading-tight text-[#2B1A10]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{cat.name}</h1>

      {itens.length > 1 && <Subcategorias itens={itens} substituir className="mb-2" />}
      <LojasPatrocinadas />

      {produtos.length
        ? <div className="mt-2"><Listagem products={produtos} lojas={data?.todas} grupos={grupos} /></div>
        : <p className="py-14 text-center text-[14px] text-gray-500">Ainda não há produtos em {cat.name}.</p>}
    </div>
  );
};

export default CategoriaDetalhe;
