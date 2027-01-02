import { useNavigate } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import Coracao from "@/components/home/Coracao";
import { useComprar } from "@/components/home/Cartao";
import { FotoViva } from "@/components/home/fotos";
import { kz, type Oferta } from "@/components/home/dados";
import { desconto, poupanca, restam } from "./precos";
import type { Tema } from "./tema";

// O cartão das ofertas: etiqueta com o desconto, barra de cor com o preço e
// o que se poupa. A foto não se mexe; só o reflexo passa pela etiqueta.
const CartaoPromo = ({ p, tema, extras, lugar }: { p: Oferta; tema: Tema; extras?: string[]; lugar?: number }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  const abrir = () => navigate(`/produto/${p.id}`);
  const menos = desconto(p);
  const poupa = poupanca(p);
  const poucos = restam(p);

  return (
    <div data-produto role="link" tabIndex={0} onClick={abrir}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) abrir(); }}
      className="w-full min-w-0 cursor-pointer flex flex-col rounded-[5px] overflow-hidden bg-white border shadow-[0_2px_10px_rgba(120,0,16,0.08)]"
      style={{ borderColor: tema.borda }}>
      <div className="relative aspect-square bg-white">
        <FotoViva src={p.image_url || "/placeholder.svg"} extras={extras} alt={p.title} className="w-full h-full object-contain p-1.5 mix-blend-multiply transition-opacity duration-700" />
        {menos > 0 && (
          <span className="zg-brilho absolute left-0 top-2 pl-2 pr-4 py-1 text-white text-[15px] font-black leading-none"
            style={{ background: tema.forte, clipPath: "polygon(0 0,100% 0,84% 50%,100% 100%,0 100%)" }}>
            -{menos}%
          </span>
        )}
        {lugar != null && (
          <span aria-label={`${lugar}.º mais levado`} className="absolute left-0 bottom-0 min-w-[34px] px-1.5 py-0.5 rounded-tr-[8px] text-center text-[24px] font-black leading-tight text-white"
            style={{ background: tema.escuro, fontFamily: "'Space Grotesk', sans-serif" }}>{lugar}</span>
        )}
        <Coracao id={p.id} titulo={p.title} className="top-1.5 right-1.5" />
        <button aria-label={`Pôr ${p.title} no carrinho`} onClick={comprar} disabled={ocupado}
          className="absolute bottom-1.5 right-1.5 w-10 h-10 rounded-full text-white shadow-[0_4px_12px_rgba(120,0,16,0.4)] flex items-center justify-center active:scale-90 transition-transform disabled:opacity-70"
          style={{ background: tema.barra }}>
          {feito ? <Check className="w-5 h-5" strokeWidth={3} /> : <Plus className="w-6 h-6" strokeWidth={3} />}
        </button>
      </div>

      <div className="px-2 py-1.5 text-white flex items-baseline flex-wrap gap-x-1.5" style={{ background: tema.barra }}>
        <span className="text-[18px] md:text-[19px] font-black leading-tight whitespace-nowrap">{kz(p.price)}</span>
        {poupa > 0 && <span className="text-[11.5px] text-white/75 line-through whitespace-nowrap">{kz(p.old_price!)}</span>}
      </div>

      <div className="flex-1 flex flex-col px-2 pt-1.5 pb-2">
        {poupa > 0 && <span className="self-start rounded-[3px] bg-[#ffe45c] px-1.5 py-px text-[11.5px] font-extrabold" style={{ color: tema.escuro }}>Poupas {kz(poupa)}</span>}
        <h3 className="mt-1 text-[13.5px] font-semibold leading-snug text-[#1f1a16] line-clamp-2">{p.title}</h3>
        <p className={`mt-0.5 text-[11.5px] leading-tight truncate ${p.zonaGratis ? "font-extrabold text-[#158a4a]" : "text-gray-500"}`}>
          {p.zonaGratis ? `Entrega grátis ${p.zonaGratis.charAt(0).toLowerCase()}${p.zonaGratis.slice(1)}` : "Pague na entrega"}
        </p>
        <div className="mt-auto pt-1">
          {poucos ? (
            <>
              <div aria-hidden className="h-[5px] rounded-full overflow-hidden" style={{ background: tema.borda }}>
                <span className="block h-full rounded-full" style={{ width: `${poucos * 18}%`, background: tema.forte }} />
              </div>
              <p className="mt-0.5 text-[11.5px] font-extrabold leading-tight" style={{ color: tema.forte }}>{poucos === 1 ? "Só resta 1" : `Só restam ${poucos}`}</p>
            </>
          ) : (
            <p className="text-[11.5px] leading-tight text-gray-500 truncate">
              {p.total_reviews && p.rating ? <><span style={{ color: "#f5a623" }}>★</span> {Number(p.rating).toFixed(1)} ({p.total_reviews})</> : null}
              {p.sales_count ? `${p.total_reviews && p.rating ? " · " : ""}${p.sales_count} vendido${p.sales_count > 1 ? "s" : ""}` : null}
              {!p.sales_count && !(p.total_reviews && p.rating) ? "Acabou de chegar" : null}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default CartaoPromo;
