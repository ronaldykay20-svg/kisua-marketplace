import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { recorte, kz, type P } from "@/components/home/dados";

// Banners grandes em forma de cena: parede, mesa de madeira e os produtos
// pousados em cima. São feitos só com estilos e os recortes dos produtos.
export interface Cena {
  titulo: string; para: string; imgs: string[]; parede: string; mesa: string;
  claro?: boolean; azulejo?: boolean; desde?: number;
  pecas?: (P | undefined)[]; // produto de cada imagem, para mostrar o preço
}

const VEIOS = "repeating-linear-gradient(91deg, rgba(255,255,255,0.09) 0 2px, transparent 2px 13px, rgba(0,0,0,0.07) 13px 15px, transparent 15px 37px)";

export const Banner = ({ c, alto }: { c: Cena; alto?: boolean }) => {
  const navigate = useNavigate();
  const [aberto, setAberto] = useState<number | null>(null);
  const cor = c.claro ? "#14285c" : "#ffffff";
  const escolhido = aberto === null ? undefined : c.pecas?.[aberto];
  return (
    <div onClick={() => navigate(c.para)} className={`relative w-full rounded-lg overflow-hidden text-left cursor-pointer ${alto ? "h-full min-h-[520px]" : "h-[300px] md:h-[340px]"}`} style={{ background: c.parede }}>
      {c.azulejo && <span aria-hidden className="absolute inset-0 opacity-25" style={{ backgroundImage: "linear-gradient(#fff 1.5px, transparent 1.5px), linear-gradient(90deg,#fff 1.5px, transparent 1.5px)", backgroundSize: "46px 46px" }} />}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[31%]" style={{ background: `${VEIOS}, ${c.mesa}`, boxShadow: "0 -1px 0 rgba(255,255,255,0.35), inset 0 10px 14px -8px rgba(0,0,0,0.35)" }} />
      <span className="relative z-10 block p-4 md:p-8" style={{ color: cor }}>
        <span className="block max-w-[260px] md:max-w-[420px] text-[25px] md:text-[38px] font-extrabold leading-[1.08]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{c.titulo}</span>
        <button onClick={(e) => { e.stopPropagation(); navigate(c.para); }} className="mt-2 text-[14.5px] font-semibold underline underline-offset-4">Comprar agora</button>
        {!!c.pecas?.some(Boolean) && <span className="block mt-1 text-[12px] opacity-85">Toca num + para ver o preço</span>}
      </span>
      <span className={`absolute bottom-[9%] flex items-end ${alto ? "left-6 right-6 h-[46%] justify-center" : "right-2 md:right-10 w-[68%] md:w-[55%] h-[52%] md:h-[74%] justify-end"}`}>
        {c.imgs.map((im, k) => (
          <span key={im} className="relative min-w-0 block" style={{ width: k === 0 ? "46%" : "32%", height: k === 0 ? "100%" : "78%", marginLeft: k ? "-3%" : 0, zIndex: k === 0 ? 2 : 1 }}>
            <img src={recorte(im)} alt="" loading="lazy" draggable={false} className="w-full h-full object-contain object-bottom drop-shadow-[0_10px_8px_rgba(0,0,0,0.38)]" />
            {c.pecas?.[k] && (
              <button aria-label={`Ver preço de ${c.pecas[k]!.title}`} aria-expanded={aberto === k} onClick={(e) => { e.stopPropagation(); setAberto(aberto === k ? null : k); }}
                className="absolute left-1/2 bottom-[34%] -translate-x-1/2 w-8 h-8 rounded-full flex items-center justify-center">
                <span aria-hidden className="absolute inset-1 rounded-full bg-white/70 animate-ping motion-reduce:animate-none" />
                <span className="relative w-6 h-6 rounded-full bg-white shadow-lg flex items-center justify-center">
                  <Plus className={`w-4 h-4 text-[#E8531F] transition-transform ${aberto === k ? "rotate-45" : ""}`} />
                </span>
              </button>
            )}
          </span>
        ))}
      </span>
      {escolhido ? (
        <button onClick={(e) => { e.stopPropagation(); navigate(`/produto/${escolhido.id}`); }}
          className="absolute left-3 right-3 bottom-3 z-20 flex items-center gap-2.5 p-2 rounded-md bg-white text-[#1a1a1a] shadow-xl text-left animate-in slide-in-from-bottom-2 md:right-auto md:w-[340px]">
          <img src={escolhido.image_url || "/placeholder.svg"} alt="" className="w-11 h-11 object-contain" />
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] truncate">{escolhido.title}</span>
            <span className="block text-[16px] font-extrabold leading-tight">{kz(escolhido.price)}</span>
          </span>
          <span className="text-[13px] font-bold underline text-[#0053E2]">Ver</span>
        </button>
      ) : !!c.desde && (
        <span className="absolute left-4 md:left-8 bottom-3 z-10 leading-none text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">
          <span className="block text-[12.5px] font-bold">Desde</span>
          <span className="block mt-0.5 text-[22px] md:text-[28px] font-extrabold">{kz(c.desde)}</span>
        </span>
      )}
    </div>
  );
};
