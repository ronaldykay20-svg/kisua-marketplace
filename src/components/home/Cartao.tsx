import { useNavigate } from "react-router-dom";
import { ArrowDown, Banknote, Flame, Plus, ShoppingCart, Sparkles, Star, Truck } from "lucide-react";
import { useAddToCart } from "@/hooks/useCartActions";
import { useAuth } from "@/contexts/AuthContext";
import Coracao from "@/components/home/Coracao";
import { kz, type P } from "@/components/home/dados";

const LINK = "#0053E2";
const RED = "#E62E3C";
export const VERDE = "#2A7D12";

export const useComprar = (id: string) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const add = useAddToCart();
  const comprar = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) { navigate("/auth"); return; }
    add.mutate({ productId: id, quantity: 1 });
  };
  return { comprar, ocupado: add.isPending };
};

const abrirComTecla = (abrir: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === "Enter" && e.target === e.currentTarget) abrir();
};

const Estrelas = ({ p }: { p: P }) =>
  p.total_reviews && p.rating ? (
    <span className="whitespace-nowrap"><span style={{ color: "#F5A623" }}>★</span> {Number(p.rating).toFixed(1)} <span style={{ color: LINK }}>({p.total_reviews})</span></span>
  ) : null;

// ── Cartão das filas: sem moldura, etiqueta por cima da foto, botão por baixo
const CartaoFila = ({ p }: { p: P }) => {
  const navigate = useNavigate();
  const { comprar, ocupado } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const desc = p.discount_percent || 0;
  return (
    <div role="link" tabIndex={0} onClick={abrir} onKeyDown={abrirComTecla(abrir)}
      className="flex-shrink-0 w-[166px] md:w-[206px] snap-start cursor-pointer flex flex-col">
      <div className="h-[28px] flex items-end mb-1">
        {desc >= 20 ? (
          <span className="inline-flex items-center gap-1 h-6 px-2 rounded text-[12px] font-extrabold text-white" style={{ background: "#CB3230" }}><ArrowDown className="w-3.5 h-3.5" />Baixou</span>
        ) : desc > 0 ? (
          <span className="inline-flex items-center h-6 px-2 rounded border text-[12px] font-bold" style={{ borderColor: "#1D4F91", color: "#1D4F91" }}>Preço reduzido</span>
        ) : (
          <span className="inline-flex items-center gap-1 h-6 px-2 rounded text-[12px] font-extrabold" style={{ background: selo(p).fundo, color: selo(p).ponta }}>
            {(p.sales_count || 0) >= 300 ? "Mais vendido" : p.total_reviews && (p.rating || 0) >= 4.5 ? "Bem avaliado" : p.zonaGratis ? "Entrega grátis" : p.sales_count ? "Pague na entrega" : "Novo"}
          </span>
        )}
      </div>
      <div className="relative aspect-square">
        <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" draggable={false} className="w-full h-full object-contain mix-blend-multiply" />
        <Coracao id={p.id} titulo={p.title} className="top-1 right-1" />
      </div>
      <button onClick={comprar} disabled={ocupado} aria-label={`Adicionar ${p.title} ao carrinho`}
        className="self-start mt-2 inline-flex items-center gap-1 h-9 px-4 rounded-full border border-[#2b2b2b] bg-white text-[13.5px] font-bold text-[#1a1a1a] active:scale-95 transition-transform">
        <Plus className="w-4 h-4" />Adicionar
      </button>
      <p className="mt-2 flex items-baseline gap-x-1.5 flex-wrap leading-tight">
        <span className="text-[18px] font-extrabold whitespace-nowrap" style={{ color: desc ? VERDE : "#111" }}>
          {!!desc && <span className="text-[14px]">Agora </span>}{kz(p.price)}
        </span>
        {!!p.old_price && <span className="text-[12.5px] text-gray-500 line-through whitespace-nowrap">{kz(p.old_price)}</span>}
      </p>
      <h3 className="mt-1 text-[13.5px] leading-snug text-gray-800 line-clamp-2">{p.title}</h3>
      <p className="mt-1 text-[11.5px] leading-tight text-gray-500"><Estrelas p={p} /></p>
      {p.zonaGratis && <p className="mt-0.5 text-[12px] font-extrabold leading-tight text-[#158A4A]">Entrega grátis {p.zonaGratis.charAt(0).toLowerCase() + p.zonaGratis.slice(1)}</p>}
    </div>
  );
};

// ── Cartão da grelha: todos têm a barra de preço com a ponta em diagonal.
// A ponta diz o que o produto tem de melhor: desconto, entrega grátis,
// muito vendido, boa nota ou, se nada disso, que se paga na entrega.
const selo = (p: P) => {
  if (p.discount_percent) return { tipo: "desconto", fundo: "#FFEBDD", preco: RED, ponta: "#2B1A10", risco: "#F97316", texto: `-${p.discount_percent}%`, Icone: null, voz: `Desconto de ${p.discount_percent}%` };
  if (p.zonaGratis) return { tipo: "gratis", fundo: "#E2F4E9", preco: "#0F5C34", ponta: "#158A4A", risco: "#9AD9B4", texto: "Grátis", Icone: Truck, voz: "Entrega grátis" };
  if ((p.sales_count || 0) >= 300) return { tipo: "top", fundo: "#FFF1C2", preco: "#3D2500", ponta: "#B4570A", risco: "#FFC933", texto: "Top", Icone: Flame, voz: "Muito vendido" };
  if (p.total_reviews && (p.rating || 0) >= 4.5) return { tipo: "nota", fundo: "#E6EEFF", preco: "#0B2D6B", ponta: "#0B45B5", risco: "#86AEFF", texto: Number(p.rating).toFixed(1), Icone: Star, voz: `Nota ${Number(p.rating).toFixed(1)}` };
  if (p.sales_count) return { tipo: "entrega", fundo: "#F6E9DA", preco: "#2B1A10", ponta: "#6B4322", risco: "#D9A46C", texto: "Na porta", Icone: Banknote, voz: "Pague na entrega" };
  return { tipo: "novo", fundo: "#F1E9FB", preco: "#2E1150", ponta: "#5B2A91", risco: "#C7A3F2", texto: "Novo", Icone: Sparkles, voz: "Novo" };
};

const CartaoGrelha = ({ p }: { p: P }) => {
  const navigate = useNavigate();
  const { comprar, ocupado } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const s = selo(p);
  const restam = p.stock != null && p.stock > 0 && p.stock <= 5 ? p.stock : null;
  const vendidos = p.sales_count || 0;
  return (
    <div role="link" tabIndex={0} onClick={abrir} onKeyDown={abrirComTecla(abrir)} className="w-full min-w-0 cursor-pointer group flex flex-col">
      <div className="relative aspect-square rounded-md overflow-hidden bg-[#F5F5F5]">
        <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" className="w-full h-full object-contain mix-blend-multiply transition-transform duration-300 md:group-hover:scale-105" />
        <Coracao id={p.id} titulo={p.title} className="top-1.5 right-1.5" />
        <button aria-label={`Pôr ${p.title} no carrinho`} onClick={comprar} disabled={ocupado}
          className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-white shadow-md border flex items-center justify-center active:scale-90 transition-transform" style={{ borderColor: LINK }}>
          <ShoppingCart className="w-4 h-4" style={{ color: LINK }} />
        </button>
      </div>

      <div className="mt-1.5 flex items-stretch min-h-[48px] rounded-md overflow-hidden" style={{ background: s.fundo }}>
        <div className="flex-1 min-w-0 flex flex-col justify-center pl-2 py-1">
          <span className="text-[16.5px] md:text-[19px] font-extrabold leading-tight whitespace-nowrap" style={{ color: s.preco }}>{kz(p.price)}</span>
          {restam ? <span className="text-[11.5px] font-bold leading-tight" style={{ color: "#C2410C" }}>{restam === 1 ? "Só resta 1" : `Apenas ${restam} restantes`}</span>
            : p.old_price ? <span className="text-[11.5px] leading-tight text-gray-500 line-through">{kz(p.old_price)}</span> : null}
        </div>
        <div aria-label={s.voz} className="relative w-[56px] flex-shrink-0">
          <span aria-hidden className="absolute inset-y-0 -left-1.5 right-0" style={{ background: s.risco, clipPath: "polygon(34% 0,100% 0,100% 100%,0 100%)" }} />
          <span className="absolute inset-0 flex flex-col items-center justify-center pl-2 text-white font-extrabold leading-none" style={{ background: s.ponta, clipPath: "polygon(34% 0,100% 0,100% 100%,0 100%)" }}>
            {s.Icone && <s.Icone className="w-4 h-4 mb-0.5" />}
            <span className={s.Icone ? "text-[10px] whitespace-nowrap" : "text-[13px]"}>{s.texto}</span>
          </span>
        </div>
      </div>

      <h3 className="mt-1.5 text-[13.5px] md:text-[14px] font-medium leading-snug text-[#1f1a16] line-clamp-2">{p.title}</h3>
      {p.zonaGratis
        ? <p className="mt-0.5 text-[12px] font-extrabold leading-tight text-[#158A4A] truncate">Entrega grátis {p.zonaGratis.charAt(0).toLowerCase() + p.zonaGratis.slice(1)}</p>
        : <p className="mt-0.5 text-[12px] leading-tight text-gray-500 truncate">Pague na entrega</p>}
      <p className="mt-0.5 flex items-center gap-1.5 text-[12px] leading-tight text-gray-500">
        {vendidos > 0 && <span className="whitespace-nowrap">{vendidos} vendido{vendidos > 1 ? "s" : ""}</span>}
        <Estrelas p={p} />
      </p>
    </div>
  );
};

const Cartao = ({ p, grelha = false }: { p: P; grelha?: boolean }) => (grelha ? <CartaoGrelha p={p} /> : <CartaoFila p={p} />);

export default Cartao;
