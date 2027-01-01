import { useNavigate } from "react-router-dom";
import { ShoppingCart, Truck } from "lucide-react";
import { useAddToCart } from "@/hooks/useCartActions";
import { useAuth } from "@/contexts/AuthContext";
import { kz, type P } from "@/components/home/dados";

const LINK = "#0053E2";
const RED = "#E62E3C";

// ── Cartão de produto ────────────────────────────────────────────────────
// Promoção forte e entrega grátis têm cartão próprio (moldura e faixa), para
// se distinguirem dos restantes sem desalinhar a fila.
const Cartao = ({ p, grelha = false }: { p: P; grelha?: boolean }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const add = useAddToCart();
  const comprar = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) { navigate("/auth"); return; }
    add.mutate({ productId: p.id, quantity: 1 });
  };
  const tipo = p.free_shipping ? "gratis" : (p.discount_percent || 0) >= 20 ? "promo" : "normal";
  const cor = tipo === "promo" ? RED : tipo === "gratis" ? "#158A4A" : null;
  const poupa = tipo === "promo" && p.old_price && p.old_price > p.price ? p.old_price - p.price : 0;
  return (
    <div role="link" tabIndex={0} onClick={() => navigate(`/produto/${p.id}`)}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) navigate(`/produto/${p.id}`); }}
      className={`${grelha ? "w-full min-w-0" : "flex-shrink-0 w-[160px] md:w-[198px] snap-start"} cursor-pointer group flex flex-col rounded-lg overflow-hidden border-2`}
      style={{ borderColor: cor || "transparent", background: tipo === "promo" ? "#FFF4F4" : tipo === "gratis" ? "#F0FAF4" : undefined }}>
      <div className="relative aspect-square overflow-hidden bg-[#F5F5F5]">
        <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" className="w-full h-full object-contain mix-blend-multiply transition-transform duration-300 md:group-hover:scale-105" />
        {cor && (
          <span className="absolute top-0 inset-x-0 flex items-center justify-center gap-1 h-6 text-[11px] font-extrabold uppercase tracking-wide text-white" style={{ background: cor }}>
            {tipo === "promo" ? <>Promoção -{p.discount_percent}%</> : <><Truck className="w-3.5 h-3.5" />Entrega grátis</>}
          </span>
        )}
        <button aria-label={`Pôr ${p.title} no carrinho`} onClick={comprar} disabled={add.isPending}
          className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-white shadow-md border flex items-center justify-center active:scale-90 transition-transform" style={{ borderColor: LINK }}>
          <ShoppingCart className="w-4 h-4" style={{ color: LINK }} />
        </button>
      </div>
      <div className={cor ? "px-1.5 pb-1.5" : "pb-1.5"}>
        <h3 className="mt-1.5 text-[13px] md:text-[14px] leading-snug text-gray-800 line-clamp-2 min-h-[36px]">{p.title}</h3>
        <p className="mt-1 flex items-baseline gap-x-1.5 gap-y-1 flex-wrap">
          <span className="text-[17px] font-extrabold leading-none whitespace-nowrap" style={{ color: RED }}>{kz(p.price)}</span>
          {tipo !== "promo" && !!p.discount_percent && <span className="text-[11px] font-bold leading-none px-1 py-0.5 rounded" style={{ color: RED, background: "#FDECEE" }}>-{p.discount_percent}%</span>}
          {p.old_price && <span className="text-[11px] leading-none text-gray-400 line-through whitespace-nowrap">{kz(p.old_price)}</span>}
        </p>
        {p.zonaGratis && <p className="mt-1 text-[12px] font-extrabold leading-tight text-[#158A4A]">{p.zonaGratis}</p>}
        {!!poupa && <p className="mt-1 text-[12px] font-extrabold leading-tight" style={{ color: RED }}>Poupas {kz(poupa)}</p>}
        <p className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[11px] leading-none text-gray-500">
          {!!p.total_reviews && !!p.rating && (
            <span><span style={{ color: "#F5A623" }}>★</span> {Number(p.rating).toFixed(1)} <span style={{ color: LINK }}>({p.total_reviews})</span></span>
          )}
          <span className="px-1 py-0.5 rounded font-semibold" style={{ background: "#FFF3C4", color: "#6B4E00" }}>Pague na entrega</span>
        </p>
      </div>
    </div>
  );
};

export default Cartao;
