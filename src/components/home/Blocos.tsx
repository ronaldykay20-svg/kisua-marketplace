import { useNavigate } from "react-router-dom";
import Coracao from "@/components/home/Coracao";
import { VERDE } from "@/components/home/Cartao";
import { useArrasto } from "@/hooks/useArrasto";
import { kz, type P } from "@/components/home/dados";

// Blocos de cor com quatro produtos cada, que se arrastam de lado.
export interface Bloco { titulo: string; fundo: string; etiqueta: string; corEtiqueta: string; itens: P[]; ver: () => void }

const Blocos = ({ blocos }: { blocos: Bloco[] }) => {
  const navigate = useNavigate();
  const arrasto = useArrasto<HTMLDivElement>();
  return (
    <div ref={arrasto} className="flex items-stretch gap-3 overflow-x-auto scrollbar-hide snap-x snap-mandatory -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:scroll-px-0">
      {blocos.map((b) => (
        <div key={b.titulo} className="snap-start flex-shrink-0 w-[91%] max-w-[460px] md:w-[420px] rounded-lg p-2.5" style={{ background: b.fundo }}>
          <div className="flex items-center justify-between gap-2 px-0.5 pb-2">
            <h3 className="text-[17px] font-extrabold leading-tight text-[#14100c]">{b.titulo}</h3>
            <button onClick={b.ver} className="flex-shrink-0 h-8 text-[13px] font-semibold underline underline-offset-2 text-[#14100c]">Ver tudo</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {b.itens.slice(0, 4).map((p) => (
              <div key={p.id} role="link" tabIndex={0} onClick={() => navigate(`/produto/${p.id}`)}
                onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) navigate(`/produto/${p.id}`); }}
                className="min-w-0 cursor-pointer rounded-md bg-white p-2">
                <span className="inline-block px-2 py-0.5 rounded text-[11.5px] font-bold text-[#2b2b2b]" style={{ background: b.corEtiqueta }}>{b.etiqueta}</span>
                <div className="relative aspect-square mt-1">
                  <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" draggable={false} className="w-full h-full object-contain mix-blend-multiply" />
                  <Coracao id={p.id} titulo={p.title} className="top-0 right-0" />
                </div>
                <p className="mt-1 text-[17px] font-extrabold leading-tight whitespace-nowrap" style={{ color: p.discount_percent ? VERDE : "#111" }}>
                  {!!p.discount_percent && <span className="text-[13px]">Agora </span>}{kz(p.price)}
                </p>
                <p className="h-[16px] text-[12px] leading-tight text-gray-500 line-through">{p.old_price ? kz(p.old_price) : ""}</p>
                <p className="text-[13px] leading-snug text-gray-800 truncate">{p.title}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default Blocos;
