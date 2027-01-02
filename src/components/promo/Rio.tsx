import { useNavigate } from "react-router-dom";
import { kz, type Oferta } from "@/components/home/dados";
import { desconto } from "./precos";
import type { Tema } from "./tema";

// Duas filas de fotos que passam em sentidos contrários. Param com o dedo em
// cima; quem pede menos animações passa-as à mão.
const Fila = ({ lista, tema, aoContrario }: { lista: Oferta[]; tema: Tema; aoContrario?: boolean }) => {
  const navigate = useNavigate();
  return (
    <div className="zg-faixa">
      <div className="zg-correr flex w-max" style={{ animationDuration: `${lista.length * 4.5}s`, animationDirection: aoContrario ? "reverse" : "normal" }}>
        {[0, 1].map((copia) =>
          lista.map((p) => (
            <button key={`${copia}-${p.id}`} type="button" onClick={() => navigate(`/produto/${p.id}`)}
              aria-hidden={copia ? true : undefined} tabIndex={copia ? -1 : 0} aria-label={`${p.title}, ${kz(p.price)}`}
              className="mr-2 w-[124px] md:w-[170px] flex-shrink-0 rounded-[5px] overflow-hidden bg-white shadow-[0_3px_12px_rgba(120,0,16,0.14)]">
              <span className="relative block aspect-square">
                <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" decoding="async" draggable={false} className="w-full h-full object-contain p-1.5" />
                {desconto(p) > 0 && <span className="absolute left-0 top-1.5 px-1.5 py-0.5 rounded-r-[3px] text-[12px] font-black text-white" style={{ background: tema.forte }}>-{desconto(p)}%</span>}
              </span>
              <span className="block py-1 text-[14px] md:text-[16px] font-black text-white" style={{ background: tema.barra }}>{kz(p.price)}</span>
            </button>
          )),
        )}
      </div>
    </div>
  );
};

const Rio = ({ lista, tema }: { lista: Oferta[]; tema: Tema }) => {
  if (lista.length < 10) return null;
  const meio = Math.ceil(lista.length / 2);
  return (
    <section aria-label="Ofertas a passar" className="-mx-3 md:-mx-6 mt-3 space-y-2">
      <Fila lista={lista.slice(0, meio)} tema={tema} />
      <Fila lista={lista.slice(meio)} tema={tema} aoContrario />
    </section>
  );
};

export default Rio;
