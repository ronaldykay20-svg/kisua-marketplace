import { useNavigate } from "react-router-dom";
import { Banknote, Check, Flame, Plus, ShoppingCart, Star, Truck } from "lucide-react";
import Coracao from "@/components/home/Coracao";
import { useComprar } from "@/components/home/Cartao";
import { useRevelar, voarParaCarrinho } from "@/lib/movimento";
import { kz, semExemplo, type P } from "@/components/home/dados";

// Cartões das páginas de categoria: um para a grelha e outro, mais
// completo, para a vista em lista.

export const desconto = (p: P) =>
  p.discount_percent || (p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0);

const abrirComTecla = (abrir: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === "Enter" && e.target === e.currentTarget) abrir();
};

const Avaliacao = ({ p }: { p: P }) => {
  const nota = p.total_reviews && p.rating ? Number(p.rating) : 0;
  const vendidos = p.sales_count || 0;
  return (
    <p className="flex items-center gap-1 text-[12px] leading-tight text-gray-500 whitespace-nowrap overflow-hidden">
      {nota > 0 ? (
        <>
          <Star className="w-3 h-3 flex-shrink-0" style={{ fill: "#F5A623", color: "#F5A623" }} />
          <span className="font-bold text-[#2B1A10]">{nota.toFixed(1)}</span>
          <span className="text-[#0053E2]">({p.total_reviews})</span>
        </>
      ) : <span>Sem avaliações</span>}
      {vendidos > 0 && <span className="truncate">· {vendidos} vendido{vendidos > 1 ? "s" : ""}</span>}
    </p>
  );
};

const Entrega = ({ p }: { p: P }) =>
  p.zonaGratis ? (
    <p className="flex items-center gap-1 text-[12px] font-bold leading-tight text-[#158A4A] min-w-0">
      <Truck className="w-3.5 h-3.5 flex-shrink-0" />
      <span className="truncate">Grátis {p.zonaGratis.charAt(0).toLowerCase() + p.zonaGratis.slice(1)}</span>
    </p>
  ) : <p className="text-[12px] leading-tight text-gray-500 truncate">Pague na entrega</p>;

const poucos = (p: P) => (p.stock != null && p.stock > 0 && p.stock <= 3 ? p.stock : 0);

// O começo da descrição, corrido numa só frase: a apresentação e as
// características, sem repetir o título nem entrar em "Como usar".
export const resumir = (titulo: string, texto?: string | null) => {
  let t = (texto || "").trim();
  if (t.toLowerCase().startsWith(titulo.toLowerCase())) t = t.slice(titulo.length).replace(/^[\s.:–—-]+/, "");
  return t.split(/\n\s*(?:como usar|cuidados|o que vem|especificações|garantia)\b/i)[0]
    .replace(/principais características:?/i, "")
    .replace(/\s*\n\s*[•*-]\s*/g, " · ")
    .replace(/\s+/g, " ")
    .replace(/\.\s*·/g, ".")
    .trim();
};

const Estrelas = ({ p }: { p: P }) => {
  const nota = p.total_reviews && p.rating ? Number(p.rating) : 0;
  const vendidos = p.sales_count || 0;
  if (!nota && !vendidos) return <p className="text-[12px] font-bold leading-tight text-[#5B2A91]">Novo no Zangu</p>;
  return (
    <p className="flex items-center gap-1 text-[12px] leading-tight text-gray-500 whitespace-nowrap overflow-hidden">
      {nota > 0 && (
        <>
          <span aria-hidden className="relative inline-block flex-shrink-0 text-[12px] leading-none tracking-tighter text-[#E4DBCF]">
            ★★★★★
            <span className="absolute left-0 top-0 overflow-hidden text-[#F5A623]" style={{ width: `${(nota / 5) * 100}%` }}>★★★★★</span>
          </span>
          <span className="font-extrabold text-[#2B1A10]">{nota.toFixed(1)}</span>
          <span className="max-[374px]:hidden text-[#0053E2]">({p.total_reviews})</span>
        </>
      )}
      {vendidos > 0 && <span className="truncate">{nota > 0 ? "· " : ""}{vendidos} vend.</span>}
    </p>
  );
};

const selo = "inline-flex items-center gap-1 h-[19px] px-1.5 rounded-[3px] text-[11px] font-extrabold whitespace-nowrap";

export const CartaoGrade = ({ p, descricao }: { p: P; descricao?: string | null }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const entrada = useRevelar<HTMLDivElement>();
  const menos = desconto(p);
  const restam = poucos(p);
  const poupa = menos > 0 && p.old_price && p.old_price > p.price ? p.old_price - p.price : 0;
  const resumo = resumir(p.title, descricao);
  return (
    <div ref={entrada} data-produto role="link" tabIndex={0} onClick={abrir} onKeyDown={abrirComTecla(abrir)} className="zg-toque group min-w-0 cursor-pointer flex flex-col">
      <div className="relative aspect-square rounded-[4px] overflow-hidden bg-white">
        <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" decoding="async" className="w-full h-full object-contain mix-blend-multiply transition-transform duration-300 md:group-hover:scale-105" />
        {menos > 0 && <span className="zg-brilho absolute left-0 top-2 pl-1.5 pr-2 py-0.5 rounded-r-full bg-[#E62E3C] text-white text-[12px] font-extrabold">-{menos}%</span>}
        <Coracao id={p.id} titulo={p.title} className="top-1 right-1" />
        {restam > 0
          ? <span className="absolute left-0 bottom-1 px-2 py-0.5 rounded-r-full bg-[#FFF1E6] text-[10.5px] font-extrabold text-[#C2410C]">{restam === 1 ? "Só resta 1" : `Restam ${restam}`}</span>
          : (p.sales_count || 0) >= 300 && <span className="absolute left-0 bottom-1 flex items-center gap-1 pl-1.5 pr-2 py-0.5 rounded-r-full bg-[#2B1A10] text-[10.5px] font-extrabold text-[#FFD08A]"><Flame className="w-3 h-3" />Muito vendido</span>}
      </div>

      <div className="mt-1 flex items-center gap-1.5">
        {/* a segunda linha existe sempre, para os dois cartões da fila ficarem alinhados */}
        <div className="flex-1 min-w-0">
          <p className="text-[20px] md:text-[22px] font-black tracking-tight leading-tight whitespace-nowrap" style={{ color: menos > 0 ? "#C81E2C" : "#14100c" }}>
            {kz(p.price).replace(" Kz", "")}<span className="ml-0.5 text-[12px] font-extrabold">Kz</span>
          </p>
          <p className="h-[15px] text-[11px] leading-[15px] whitespace-nowrap overflow-hidden">
            {poupa > 0 && <><span className="text-gray-400 line-through">{kz(p.old_price!).replace(" Kz", "")}</span> <span className="font-extrabold text-[#C81E2C]">poupa {kz(poupa).replace(" Kz", "")}</span></>}
          </p>
        </div>
        <button onClick={comprar} disabled={ocupado} aria-label={`Pôr ${p.title} no carrinho`}
          className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
          style={{ background: feito ? "#158A4A" : "#F97316" }}>
          {feito ? <Check className="w-5 h-5" /> : <Plus className="w-[22px] h-[22px]" strokeWidth={2.8} />}
        </button>
      </div>

      <h3 className="mt-0.5 text-[14px] font-bold leading-[1.25] text-[#2B1A10] line-clamp-2">{p.title}</h3>
      {descricao === undefined
        ? <span aria-hidden className="mt-0.5 block h-[32px]" />
        : resumo && <p className="mt-0.5 text-[12px] leading-[1.32] text-[#75665a] line-clamp-2 break-words">{resumo}</p>}
      <div className="mt-1"><Estrelas p={p} /></div>
      <div className="mt-1 flex">
        {p.zonaGratis
          ? <span className={`${selo} bg-[#E6F6EC] text-[#0F6B3A] max-w-full overflow-hidden`}><Truck className="w-3 h-3 flex-shrink-0" />Grátis {p.zonaGratis.charAt(0).toLowerCase() + p.zonaGratis.slice(1)}</span>
          : <span className={`${selo} bg-[#F6F2EC] text-[#5b4a3c]`}><Banknote className="w-3 h-3" />Pague na entrega</span>}
      </div>
    </div>
  );
};

export const CartaoLista = ({ p, loja, descricao }: { p: P; loja?: string; descricao?: string | null }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const entrada = useRevelar<HTMLDivElement>();
  const menos = desconto(p);
  const restam = poucos(p);
  return (
    <div ref={entrada} data-produto role="link" tabIndex={0} onClick={abrir} onKeyDown={abrirComTecla(abrir)}
      className="group flex gap-3 py-2 rounded-[4px] bg-white cursor-pointer">
      <div className="relative w-[128px] h-[128px] md:w-[180px] md:h-[180px] flex-shrink-0 rounded-[4px] overflow-hidden bg-white">
        <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" decoding="async" className="w-full h-full object-contain p-2 mix-blend-multiply" />
        {menos > 0 && <span className="zg-brilho absolute left-0 top-2 pl-1.5 pr-2 py-0.5 rounded-r-full bg-[#E62E3C] text-white text-[11px] font-extrabold">-{menos}%</span>}
        <Coracao id={p.id} titulo={p.title} className="top-1 right-1" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col">
        <h3 className="text-[14.5px] md:text-[17px] font-semibold leading-snug text-[#1f1a16] line-clamp-2">{p.title}</h3>
        {resumir(p.title, descricao) && <p className="mt-0.5 text-[12px] md:text-[13.5px] leading-[1.32] text-[#75665a] line-clamp-2 break-words">{resumir(p.title, descricao)}</p>}
        <div className="mt-1"><Avaliacao p={p} /></div>
        <p className="mt-1 flex items-baseline flex-wrap gap-x-1.5">
          <span className="text-[19px] md:text-[23px] font-extrabold leading-tight whitespace-nowrap" style={{ color: menos > 0 ? "#C81E2C" : "#14100c" }}>{kz(p.price)}</span>
          {menos > 0 && p.old_price ? <span className="text-[12px] text-gray-400 line-through whitespace-nowrap">{kz(p.old_price)}</span> : null}
        </p>
        <div className="mt-0.5"><Entrega p={p} /></div>
        {restam > 0 && <p className="mt-0.5 text-[12px] font-bold text-[#C2410C]">{restam === 1 ? "Só resta 1" : `Restam ${restam}`}</p>}
        <div className="mt-auto pt-1.5 flex items-end justify-between gap-2">
          <span className="min-w-0 truncate text-[11.5px] text-gray-500">{loja ? `Vendido por ${semExemplo(loja)}` : ""}</span>
          <button onClick={comprar} disabled={ocupado} aria-label={`Pôr ${p.title} no carrinho`}
            className="flex-shrink-0 h-9 px-3.5 rounded-full flex items-center gap-1.5 text-[13px] font-extrabold text-white active:scale-95 transition-transform"
            style={{ background: feito ? "#158A4A" : "#F97316" }}>
            {feito ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
            {feito ? "No carrinho" : "Levar"}
          </button>
        </div>
      </div>
    </div>
  );
};
