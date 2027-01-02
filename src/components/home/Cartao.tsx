import { pedirContacto } from "@/components/auth/CompraRapida";
import Carro from "@/components/Carro";
import { useNavigate } from "react-router-dom";
import { Banknote, Check, Flame, Plus, ShoppingCart, Sparkles, Star, Truck } from "lucide-react";
import { useAddToCart } from "@/hooks/useCartActions";
import { voarParaCarrinho } from "@/lib/movimento";
import { useAuth } from "@/contexts/AuthContext";
import Coracao from "@/components/home/Coracao";
import { FotoViva } from "@/components/home/fotos";
import { leve } from "@/lib/fotoLeve";
import { kz, type P } from "@/components/home/dados";
import CartaoEbook from "@/components/ebook/CartaoEbook";
import { useDigitais } from "@/lib/digitais";

const LINK = "#0053E2";
const RED = "#E62E3C";
export const VERDE = "#2A7D12";

export const useComprar = (id: string) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const add = useAddToCart();
  const comprar = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) { pedirContacto(navigate, () => add.mutate({ productId: id, quantity: 1 })); return; }
    const cartao = e.currentTarget.closest<HTMLElement>("[data-produto]");
    voarParaCarrinho(cartao?.querySelector<HTMLImageElement>("img[data-activa]") || cartao?.querySelector("img"));
    add.mutate({ productId: id, quantity: 1 });
  };
  return { comprar, ocupado: add.isPending, feito: add.isSuccess };
};

const abrirComTecla = (abrir: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === "Enter" && e.target === e.currentTarget) abrir();
};

interface PropsCartao { p: P; branco?: boolean; extras?: string[] }

const Estrelas = ({ p }: { p: P }) =>
  p.total_reviews && p.rating ? (
    <span className="whitespace-nowrap"><span style={{ color: "#F5A623" }}>★</span> {Number(p.rating).toFixed(1)} <span style={{ color: LINK }}>({p.total_reviews})</span></span>
  ) : null;

// ── Cartão das filas: simples. Foto num fundo suave, botão redondo para
// levar, preço, nome e uma linha de informação.
const CartaoFila = ({ p, branco }: PropsCartao) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const antes = p.old_price && p.old_price > p.price ? p.old_price : null;
  const desconto = antes ? Math.round((1 - p.price / antes) * 100) : 0;
  return (
    <div data-produto role="link" tabIndex={0} onClick={abrir} onKeyDown={abrirComTecla(abrir)}
      className="group flex-shrink-0 w-[156px] md:w-[var(--w,198px)] snap-start cursor-pointer">
      <div className={`relative aspect-square rounded-[4px] overflow-hidden ${branco ? "bg-white" : "bg-[#F6F2EC]"}`}>
        <img src={leve(p.image_url, 420) || "/placeholder.svg"} alt={p.title} loading="lazy" decoding="async" draggable={false} className="w-full h-full object-contain p-2.5 mix-blend-multiply transition-transform duration-300 md:group-hover:scale-105" />
        {desconto > 0 && <span className="zg-brilho absolute left-0 top-2.5 pl-1.5 pr-2 py-0.5 rounded-r-full bg-[#E62E3C] text-white text-[11px] font-extrabold">-{desconto}%</span>}
        <Coracao id={p.id} titulo={p.title} className="top-1 right-1" />
        <button onClick={comprar} disabled={ocupado} aria-label={`Pôr ${p.title} no carrinho`}
          className="absolute right-1.5 bottom-1.5 w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-[0_3px_10px_rgba(60,30,5,0.2)] active:scale-90 transition-transform">
          <Carro tipo={feito ? "junto" : "juntar"} className="h-[19px]" />
        </button>
      </div>
      <p className="mt-2 flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-[18px] md:text-[19px] font-extrabold leading-tight text-[#14100c]">{kz(p.price)}</span>
        {antes && <span className="text-[11.5px] text-gray-400 line-through">{kz(antes).replace(" Kz", "")}</span>}
      </p>
      <h3 className="mt-0.5 text-[14px] leading-snug text-[#3d3530] line-clamp-2">{p.title}</h3>
      <p className="mt-0.5 text-[11.5px] leading-tight text-gray-500 truncate">
        {p.zonaGratis ? <span className="font-bold text-[#158A4A]">Entrega grátis</span>
          : p.total_reviews && p.rating ? <Estrelas p={p} />
          : p.sales_count ? `${p.sales_count} vendidos` : "Novo no Zangu"}
      </p>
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

const CartaoGrelha = ({ p, branco, extras }: PropsCartao) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const s = selo(p);
  const restam = p.stock != null && p.stock > 0 && p.stock <= 5 ? p.stock : null;
  const vendidos = p.sales_count || 0;
  return (
    <div data-produto role="link" tabIndex={0} onClick={abrir} onKeyDown={abrirComTecla(abrir)} className="w-full min-w-0 cursor-pointer group flex flex-col">
      <div className={`relative aspect-square rounded-[4px] overflow-hidden ${branco ? "bg-white" : "bg-[#F5F5F5]"}`}>
        <FotoViva src={leve(p.image_url, 420) || "/placeholder.svg"} extras={extras} alt={p.title} className="w-full h-full object-contain mix-blend-multiply transition-[opacity,transform] duration-700 md:group-hover:scale-105" />
        <Coracao id={p.id} titulo={p.title} className="top-1.5 right-1.5" />
        <button aria-label={`Pôr ${p.title} no carrinho`} onClick={comprar} disabled={ocupado}
          className="absolute bottom-1.5 right-1.5 w-9 h-9 rounded-full bg-white shadow-[0_3px_10px_rgba(60,30,5,0.22)] flex items-center justify-center active:scale-90 transition-transform">
          <Carro tipo={feito ? "junto" : "juntar"} className="h-[19px]" />
        </button>
      </div>

      <div className="mt-1.5 flex items-stretch min-h-[48px] rounded-[4px] overflow-hidden" style={{ background: s.fundo }}>
        <div className="flex-1 min-w-0 flex flex-col justify-center pl-2 py-1">
          <span className="text-[17.5px] md:text-[19px] font-extrabold leading-tight whitespace-nowrap" style={{ color: s.preco }}>{kz(p.price)}</span>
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

      <h3 className="mt-1.5 text-[14px] font-medium leading-snug text-[#1f1a16] line-clamp-2">{p.title}</h3>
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

const Cartao = ({ grelha = false, ...props }: PropsCartao & { grelha?: boolean }) => {
  const digitais = useDigitais();
  if (digitais.has(props.p.id)) return <CartaoEbook p={props.p} className={grelha ? "w-full" : "flex-shrink-0 w-[140px] md:w-[var(--w,180px)] snap-start"} />;
  return grelha ? <CartaoGrelha {...props} /> : <CartaoFila {...props} />;
};

export default Cartao;
