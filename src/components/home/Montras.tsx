import { useNavigate } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import { useArrasto } from "@/hooks/useArrasto";
import { kz, semExemplo, paginaLoja, POR_LOJA, type Loja, type P } from "@/components/home/dados";

// Montra de cada loja, empresa ou vendedor: capa, logótipo e três produtos.
export interface ItemMontra { l: Loja; n: number; fotos: P[] }

export const Montra = ({ l, n, fotos, className = "" }: ItemMontra & { className?: string }) => {
  const navigate = useNavigate();
  return (
    <article className={`rounded-lg overflow-hidden border bg-white ${className}`} style={{ borderColor: "#B9D0F5" }}>
      <button onClick={() => navigate(paginaLoja(l))} className="block w-full text-left">
        <span className="block h-[92px] bg-[#3D1C08]">
          {l.cover_url && <img src={l.cover_url} alt="" loading="lazy" draggable={false} className="w-full h-full object-cover" />}
        </span>
        <span className="relative flex items-end gap-2 px-2.5 -mt-6">
          <img src={l.logo_url || "/placeholder.svg"} alt="" loading="lazy" draggable={false} className="w-14 h-14 rounded-full border-[3px] border-white object-cover bg-white" />
          <span className="min-w-0 flex-1 pb-0.5">
            <span className="flex items-center gap-1 text-[14.5px] font-extrabold leading-tight text-[#2B1A10]">
              <span className="truncate">{semExemplo(l.name)}</span>
              {l.is_verified && <BadgeCheck className="w-4 h-4 flex-shrink-0 text-[#0053E2]" />}
            </span>
            <span className="block text-[11.5px] leading-tight text-gray-500">{l.empresa ? "Empresa" : "Loja"} · {n === POR_LOJA ? `${n}+` : n} produtos</span>
          </span>
        </span>
      </button>
      <div className="grid grid-cols-3 gap-1.5 px-2.5 pt-2">
        {fotos.map((p) => (
          <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} aria-label={`${p.title}, ${kz(p.price)}`} className="min-w-0 text-center">
            <span className="block aspect-square rounded-md overflow-hidden bg-[#F5F5F5]">
              <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" draggable={false} className="w-full h-full object-contain mix-blend-multiply" />
            </span>
            <span className="block mt-1 text-[12px] font-extrabold whitespace-nowrap text-[#E62E3C]">{kz(p.price)}</span>
          </button>
        ))}
      </div>
      <button onClick={() => navigate(paginaLoja(l))} className="w-full h-10 mt-1 text-[13px] font-bold text-[#0053E2]">Ver loja ›</button>
    </article>
  );
};

const Montras = ({ items }: { items: ItemMontra[] }) => {
  const arrasto = useArrasto<HTMLDivElement>();
  return (
    <div ref={arrasto} className="flex gap-3 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:scroll-px-0 pb-1">
      {items.map((x) => <Montra key={x.l.id} {...x} className="flex-shrink-0 snap-start w-[272px]" />)}
    </div>
  );
};

export default Montras;
