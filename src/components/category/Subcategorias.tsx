import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { LayoutGrid } from "lucide-react";

// Fila de subcategorias, com imagem e nome. A actual fica com o contorno
// laranja e entra sozinha no ecrã.
export interface ItemSub { id: string; nome: string; img: string | null; para: string; actual?: boolean }

const Subcategorias = ({ itens, substituir = false, className = "" }: { itens: ItemSub[]; substituir?: boolean; className?: string }) => {
  const fila = useRef<HTMLElement>(null);
  const actual = itens.find((i) => i.actual)?.id;
  useEffect(() => {
    const el = fila.current;
    const alvo = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && alvo) el.scrollLeft = alvo.offsetLeft - el.offsetLeft - (el.clientWidth - alvo.clientWidth) / 2;
  }, [actual, itens.length]);

  return (
    <nav ref={fila} aria-label="Subcategorias" className={`flex gap-2.5 md:gap-3 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 pb-1 ${className}`}>
      {itens.map((i) => (
        <Link key={i.id} to={i.para} replace={substituir} aria-current={i.actual ? "page" : undefined} className="flex-shrink-0 w-[84px] md:w-[104px] text-center">
          <span className={`flex items-center justify-center aspect-square rounded-[14px] bg-[#F6F2EC] p-1.5 border-2 ${i.actual ? "border-[#F97316]" : "border-transparent"}`}>
            {i.img
              ? <img src={i.img} alt="" loading="lazy" draggable={false} className="w-full h-full min-h-0 object-contain mix-blend-multiply" />
              : <LayoutGrid aria-hidden className="w-8 h-8 text-[#E8531F]" />}
          </span>
          <span className={`mt-1 block text-[11px] md:text-[12.5px] leading-tight line-clamp-2 ${i.actual ? "font-extrabold text-[#B4530A]" : "font-semibold text-[#2B1A10]"}`}>{i.nome}</span>
        </Link>
      ))}
    </nav>
  );
};

export default Subcategorias;
