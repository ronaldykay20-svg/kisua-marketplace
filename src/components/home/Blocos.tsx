import { ArrowRight } from "lucide-react";
import { kz, type P } from "@/components/home/dados";

// Quatro entradas: título, preço de partida e três fotos em leque.
export interface Bloco { titulo: string; fundo: string; itens: P[]; ver: () => void }

const Foto = ({ p, className }: { p?: P; className: string }) =>
  p ? (
    <span className={`absolute bottom-0 rounded-[8px] bg-white p-1 shadow-[0_6px_14px_-6px_rgba(60,30,5,0.45)] ${className}`}>
      <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" decoding="async" draggable={false} className="w-full h-full object-contain" />
    </span>
  ) : null;

const Blocos = ({ blocos }: { blocos: Bloco[] }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-4">
    {blocos.map((b) => {
      const [a, c, d] = b.itens;
      const desde = Math.min(...b.itens.map((p) => Number(p.price)));
      return (
        <button key={b.titulo} onClick={b.ver} className="flex flex-col items-stretch justify-start text-left rounded-[12px] p-3 md:p-4 active:scale-[0.98] transition-transform" style={{ background: b.fundo }}>
          <span className="min-h-[38px] text-[16px] md:text-[19px] font-extrabold leading-[1.18] text-[#14100c]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{b.titulo}</span>
          <span className="mt-1 flex items-center gap-1 text-[12px] md:text-[13.5px] text-[#5b5048] whitespace-nowrap">
            desde {kz(desde)} <ArrowRight className="w-3.5 h-3.5 flex-shrink-0" />
          </span>
          <span className="relative block mt-3 h-[96px] md:h-[150px]">
            <Foto p={c} className="left-0 w-[44%] h-[76%] -rotate-6" />
            <Foto p={d} className="right-0 w-[44%] h-[76%] rotate-6" />
            <Foto p={a} className="left-[22%] w-[56%] h-full" />
          </span>
        </button>
      );
    })}
  </div>
);

export default Blocos;
