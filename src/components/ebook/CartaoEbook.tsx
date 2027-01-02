import { useNavigate } from "react-router-dom";
import { BookOpen, Check, ShoppingBag } from "lucide-react";
import { useComprar } from "@/components/home/Cartao";
import { kz } from "@/components/home/dados";
import Livro from "./Livro";

interface Props {
  p: { id: string; title: string; price: number; old_price?: number | null; image_url: string | null };
  escuro?: boolean;
  className?: string;
}

const CartaoEbook = ({ p, escuro = false, className = "w-full" }: Props) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const antes = p.old_price && p.old_price > p.price ? p.old_price : null;
  return (
    <div data-produto role="link" tabIndex={0} onClick={abrir} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) abrir(); }}
      className={`min-w-0 cursor-pointer ${className}`}>
      <div className="px-2 pt-1"><Livro capa={p.image_url} titulo={p.title} /></div>
      <p className={`mt-3 flex items-center gap-1 text-[10.5px] font-extrabold tracking-[0.14em] ${escuro ? "text-[#f1c66b]" : "text-[#8a6116]"}`}>
        <BookOpen className="h-3 w-3" /> E-BOOK
      </p>
      <h3 className={`mt-0.5 line-clamp-2 min-h-[34px] text-[13.5px] font-medium leading-tight ${escuro ? "text-white" : "text-[#1f1a16]"}`}>{p.title}</h3>
      <div className="mt-1 flex items-center justify-between gap-1">
        <p className="min-w-0 whitespace-nowrap">
          <span className={`text-[16.5px] font-extrabold ${escuro ? "text-white" : "text-[#14100c]"}`}>{kz(p.price)}</span>
          {antes && <span className={`ml-1 text-[11px] line-through ${escuro ? "text-white/50" : "text-gray-400"}`}>{kz(antes).replace(" Kz", "")}</span>}
        </p>
        <button onClick={comprar} disabled={ocupado} aria-label={`Comprar ${p.title}`}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${escuro ? "bg-white/15 text-white" : "bg-[#17263d] text-white"}`}>
          {feito ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};

export default CartaoEbook;
