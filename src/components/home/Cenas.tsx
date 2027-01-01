import { useNavigate } from "react-router-dom";
import { recorte, kz } from "@/components/home/dados";

// Banners grandes em forma de cena: parede, mesa de madeira e os produtos
// pousados em cima. São feitos só com estilos e os recortes dos produtos.
export interface Cena {
  titulo: string; para: string; imgs: string[]; parede: string; mesa: string;
  claro?: boolean; azulejo?: boolean; desde?: number;
}

const VEIOS = "repeating-linear-gradient(91deg, rgba(255,255,255,0.09) 0 2px, transparent 2px 13px, rgba(0,0,0,0.07) 13px 15px, transparent 15px 37px)";

export const Banner = ({ c }: { c: Cena }) => {
  const navigate = useNavigate();
  const cor = c.claro ? "#14285c" : "#ffffff";
  return (
    <button onClick={() => navigate(c.para)} className="relative flex flex-col justify-start items-start w-full h-[300px] md:h-[340px] rounded-lg overflow-hidden text-left" style={{ background: c.parede }}>
      {c.azulejo && <span aria-hidden className="absolute inset-0 opacity-25" style={{ backgroundImage: "linear-gradient(#fff 1.5px, transparent 1.5px), linear-gradient(90deg,#fff 1.5px, transparent 1.5px)", backgroundSize: "46px 46px" }} />}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[31%]" style={{ background: `${VEIOS}, ${c.mesa}`, boxShadow: "0 -1px 0 rgba(255,255,255,0.35), inset 0 10px 14px -8px rgba(0,0,0,0.35)" }} />
      <span className="relative z-10 block p-4 md:p-8" style={{ color: cor }}>
        <span className="block max-w-[260px] md:max-w-[420px] text-[25px] md:text-[38px] font-extrabold leading-[1.08]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{c.titulo}</span>
        <span className="inline-block mt-2 text-[14.5px] font-semibold underline underline-offset-4">Comprar agora</span>
      </span>
      <span aria-hidden className="absolute right-2 md:right-10 bottom-[9%] w-[68%] md:w-[55%] h-[52%] md:h-[74%] flex items-end justify-end">
        {c.imgs.map((im, k) => (
          <img key={im} src={recorte(im)} alt="" loading="lazy" draggable={false}
            className="min-w-0 object-contain object-bottom drop-shadow-[0_10px_8px_rgba(0,0,0,0.38)]"
            style={{ width: k === 0 ? "46%" : "32%", height: k === 0 ? "100%" : "78%", marginLeft: k ? "-3%" : 0, zIndex: k === 0 ? 2 : 1 }} />
        ))}
      </span>
      {!!c.desde && (
        <span className="absolute left-4 md:left-8 bottom-3 z-10 leading-none text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">
          <span className="block text-[12.5px] font-bold">Desde</span>
          <span className="block mt-0.5 text-[22px] md:text-[28px] font-extrabold">{kz(c.desde)}</span>
        </span>
      )}
    </button>
  );
};

// ── Mosaico: um banner alto e dois pequenos ao lado ──────────────────────
export interface Peca { titulo: string; link: string; img: string; fundo: string; claro?: boolean; abrir: () => void }

const Quadro = ({ p, alto }: { p: Peca; alto?: boolean }) => (
  <button onClick={p.abrir} className={`relative flex flex-col justify-start items-start w-full rounded-lg overflow-hidden text-left ${alto ? "row-span-2 h-full" : "h-[165px] md:h-[200px]"}`} style={{ background: p.fundo }}>
    {alto && <span aria-hidden className="absolute -left-[25%] -right-[25%] -bottom-[22%] h-[60%] rounded-[50%] bg-[#FFB01F]" />}
    <span className="relative z-10 block p-3 md:p-4" style={{ color: p.claro ? "#14100c" : "#fff" }}>
      <span className="block text-[17px] md:text-[23px] font-extrabold leading-tight">{p.titulo}</span>
      <span className="inline-block mt-2 text-[13px] font-semibold underline underline-offset-4">{p.link}</span>
    </span>
    <img src={recorte(p.img)} alt="" loading="lazy" draggable={false}
      className={`absolute object-contain object-right-bottom drop-shadow-[0_8px_8px_rgba(0,0,0,0.3)] ${alto ? "inset-x-3 bottom-3 w-[calc(100%-24px)] h-[46%] object-bottom" : "right-1 bottom-1 w-[58%] h-[58%]"}`} />
  </button>
);

export const Mosaico = ({ pecas }: { pecas: [Peca, Peca, Peca] }) => (
  <div className="grid grid-cols-2 grid-rows-2 gap-2.5 md:gap-4">
    <Quadro p={pecas[0]} alto />
    <Quadro p={pecas[1]} />
    <Quadro p={pecas[2]} />
  </div>
);
