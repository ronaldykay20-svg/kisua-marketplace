import { useNavigate } from "react-router-dom";
import { kz, type P } from "@/components/home/dados";

// Faixa de produtos com desconto a passar sozinha. Pára enquanto o dedo ou o
// rato estão em cima, para se poder tocar no produto certo.
const FaixaOfertas = ({ items, className = "" }: { items: P[]; className?: string }) => {
  const navigate = useNavigate();
  if (items.length < 4) return null;

  const fila = (copia: boolean) => (
    <div className="flex gap-2 pr-2" aria-hidden={copia || undefined}>
      {items.map((p) => (
        <button key={p.id} type="button" tabIndex={copia ? -1 : 0} onClick={() => navigate(`/produto/${p.id}`)} aria-label={`${p.title}, ${kz(p.price)}`}
          className="flex-shrink-0 flex items-center gap-2 h-[56px] pl-1.5 pr-3.5 rounded-[4px] bg-white border border-[#F6D3B5] shadow-[0_2px_8px_rgba(122,59,20,0.1)] active:scale-95 transition-transform">
          <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" decoding="async" className="w-11 h-11 rounded-[3px] object-contain bg-[#F6F2EC] p-0.5" />
          <span className="text-left leading-tight whitespace-nowrap">
            <span className="block text-[14px] font-extrabold text-[#14100c]">{kz(p.price)}</span>
            <span className="block text-[11px] font-extrabold text-[#C81E2C]">-{p.discount_percent}%{p.old_price ? <span className="ml-1 font-medium text-gray-400 line-through">{kz(p.old_price)}</span> : null}</span>
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <section aria-label="Ofertas a passar" className={`zg-faixa py-1 ${className}`} onTouchStart={() => { /* activa o :active no iPhone */ }}>
      <div className="zg-correr flex w-max" style={{ animationDuration: `${items.length * 3.2}s` }}>
        {fila(false)}
        {fila(true)}
      </div>
    </section>
  );
};

export default FaixaOfertas;
