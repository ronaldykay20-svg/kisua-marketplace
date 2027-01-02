import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import Coracao from "@/components/home/Coracao";
import { useComprar } from "@/components/home/Cartao";
import { FotoViva } from "@/components/home/fotos";
import { kz, type Oferta } from "@/components/home/dados";
import { desconto, poupanca, restam } from "./precos";
import { Fita, Peca, Poupanca, SeloEntrega, SeloRestam, SeloVendas } from "./pecas";
import type { Tema } from "./tema";

// O cartão das ofertas: fita com o desconto, barra de cor com o preço e, por
// baixo, os selos com o que se poupa, a entrega e as vendas. A foto não se
// mexe; só o reflexo passa pela fita.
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
        {menos > 0 && <Fita menos={menos} className="absolute -left-0.5 top-1.5" />}
        {lugar != null && (lugar <= 3 ? (
          <Peca nome="top-venda" alt={`${lugar}.º mais levado`} className="absolute left-1 bottom-2.5 h-[21px] md:h-[24px]" />
        ) : (
          <span aria-label={`${lugar}.º mais levado`} className="absolute left-0 bottom-0 min-w-[34px] px-1.5 py-0.5 rounded-tr-[8px] text-center text-[22px] font-black leading-tight text-[#fdf1df] bg-[#3f1603]"
            style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{lugar}</span>
        ))}
        <Coracao id={p.id} titulo={p.title} creme className="top-1 right-1" />
        <button aria-label={`Pôr ${p.title} no carrinho`} onClick={comprar} disabled={ocupado}
          className="absolute bottom-1 right-1 w-[42px] h-[42px] rounded-full flex items-center justify-center drop-shadow-[0_4px_6px_rgba(150,40,0,0.35)] active:scale-90 transition-transform disabled:opacity-70">
          {feito
            ? <span className="w-[38px] h-[38px] rounded-full bg-[#158a4a] text-white flex items-center justify-center"><Check className="w-5 h-5" strokeWidth={3} /></span>
            : <Peca nome="carrinho" className="w-full h-full" />}
        </button>
      </div>

      <div className="px-2 py-1.5 text-white flex items-baseline flex-wrap gap-x-1.5" style={{ background: tema.barra }}>
        <span className="text-[18px] md:text-[19px] font-black leading-tight whitespace-nowrap">{kz(p.price)}</span>
        {poupa > 0 && <span className="text-[11.5px] text-white/75 line-through whitespace-nowrap">{kz(p.old_price!)}</span>}
      </div>

      <div className="flex-1 flex flex-col px-1.5 md:px-2 pt-1.5 pb-2">
        {poupa > 0 && <Poupanca valor={poupa} />}
        <h3 className="mt-1 text-[13.5px] font-semibold leading-snug text-[#1f1a16] line-clamp-2">{p.title}</h3>
        <div className="mt-auto pt-1.5 flex flex-col gap-1">
          <SeloEntrega zona={p.zonaGratis} />
          {poucos
            ? <SeloRestam n={poucos} />
            : <SeloVendas nota={Number(p.rating) || null} avaliacoes={p.total_reviews} vendidos={p.sales_count} />}
        </div>
      </div>
    </div>
  );
};

export default CartaoPromo;
