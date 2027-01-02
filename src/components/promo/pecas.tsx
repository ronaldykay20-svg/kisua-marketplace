import { Box, MapPin, Tag, Timer } from "lucide-react";
import { kz } from "@/components/home/dados";

// As peças desenhadas para a página de ofertas (public/promo) e os selos que
// mudam de produto para produto, feitos no mesmo estilo.

export const Peca = ({ nome, className = "", alt = "" }: { nome: string; className?: string; alt?: string }) => (
  <img src={`/promo/${nome}.webp`} alt={alt} aria-hidden={alt ? undefined : true} draggable={false} decoding="async" className={`select-none object-contain ${className}`} />
);

/** A fita vermelha com o desconto verdadeiro do produto. */
export const Fita = ({ menos, className = "" }: { menos: number; className?: string }) => (
  <span className={`zg-brilho inline-block w-[68px] ${className}`}>
    <span className="relative block">
      <Peca nome="fita" className="block w-full" />
      <span className="absolute left-[12%] right-[14%] top-0 h-[84%] flex items-center justify-center text-white text-[15px] font-black leading-none [text-shadow:0_1px_2px_rgba(60,0,0,0.45)]">-{menos}%</span>
    </span>
  </span>
);

export const Poupanca = ({ valor }: { valor: number }) => (
  <span className="self-start max-w-full inline-flex items-stretch overflow-hidden rounded-[8px] border border-[#e3cdb4] bg-[#f9ecdc] text-[11px] font-extrabold leading-none text-[#3d1603]">
    <span className="py-1 pl-1.5 pr-1 whitespace-nowrap">Poupa <b className="font-black text-[#9c0f0f]">{kz(valor)}</b></span>
    <span className="flex items-center pl-1.5 pr-1 text-white" style={{ background: "linear-gradient(135deg,#ff6a12,#d93a00)", clipPath: "polygon(22% 0,100% 0,100% 100%,0 100%)" }}>
      <Tag className="w-3 h-3" />
    </span>
  </span>
);

const selo = "self-start max-w-full inline-flex items-center gap-1 rounded-[7px] border px-1.5 py-[3px] text-[10.5px] md:text-[11px] font-bold leading-none";
const creme = "border-[#e8d8c6] bg-gradient-to-b from-[#fdf7f0] to-[#faedde] text-[#4a2208]";

export const SeloEntrega = ({ zona }: { zona?: string | null }) => (
  <span className={`${selo} ${creme}`}>
    {zona ? <MapPin className="w-3 h-3 shrink-0 text-[#f25c05]" /> : <Box className="w-3 h-3 shrink-0" />}
    <span className="truncate">{zona ? `Grátis ${zona.charAt(0).toLowerCase()}${zona.slice(1)}` : "Pague na entrega"}</span>
  </span>
);

export const SeloRestam = ({ n }: { n: number }) => (
  <span className={`${selo} border-[#f3b9b4] bg-gradient-to-b from-[#ffeeec] to-[#ffd9d5] text-[#b80d0d] font-extrabold`}>
    <Timer className="w-3 h-3 shrink-0" />
    <span className="truncate">{n === 1 ? "Só resta 1" : `Só restam ${n}`}</span>
  </span>
);

export const SeloVendas = ({ nota, avaliacoes, vendidos }: { nota?: number | null; avaliacoes?: number | null; vendidos?: number | null }) => {
  const temNota = !!(nota && avaliacoes);
  return (
    <span className={`${selo} ${creme}`}>
      {temNota && <span aria-hidden className="text-[12px] leading-none text-[#f59e0b]">★</span>}
      <span className="truncate font-semibold">
        {temNota && <><b className="font-black">{Number(nota).toFixed(1)}</b> ({avaliacoes})</>}
        {vendidos ? `${temNota ? " · " : ""}${vendidos} vendido${vendidos > 1 ? "s" : ""}` : null}
        {!temNota && !vendidos ? "Acabou de chegar" : null}
      </span>
    </span>
  );
};
