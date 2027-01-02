import { useNavigate } from "react-router-dom";
import { kz, type Oferta } from "@/components/home/dados";
import { desconto } from "./precos";
import { recorteDe } from "./recortes";
import type { Tema } from "./tema";

// Uma só fila de ofertas a passar, sempre para o mesmo lado. Pára com o dedo em
// cima; quem pede menos animações passa-a à mão.
const Rio = ({ lista, tema }: { lista: Oferta[]; tema: Tema }) => {
  const navigate = useNavigate();
  if (lista.length < 10) return null;
  return (
    <section aria-label="Ofertas a passar" className="-mx-3 md:-mx-6 mt-3">
      <div className="zg-faixa">
        {/* A fila em movimento é uma camada à parte: sem a cor da página dentro
            dela, o branco das fotos não desaparecia. */}
        <div className="zg-correr flex w-max" style={{ animationDuration: `${lista.length * 3.5}s`, background: tema.pagina }}>
          {[0, 1].map((copia) =>
            lista.map((p) => {
              const recorte = recorteDe(p);
              return (
                <button key={`${copia}-${p.id}`} type="button" onClick={() => navigate(`/produto/${p.id}`)}
                  aria-hidden={copia ? true : undefined} tabIndex={copia ? -1 : 0} aria-label={`${p.title}, ${kz(p.price)}`}
                  className="mr-3 w-[88px] md:w-[124px] flex-shrink-0">
                  <span className="relative block aspect-square">
                    <img src={recorte || p.image_url || "/placeholder.svg"} alt="" loading="lazy" decoding="async" draggable={false}
                      className={`w-full h-full object-contain p-1 ${recorte ? "" : "mix-blend-multiply"}`} />
                  </span>
                  <span className="block text-[12.5px] md:text-[14px] font-black leading-tight" style={{ color: tema.forte }}>{kz(p.price)}</span>
                  {desconto(p) > 0 && <span className="block text-[10.5px] font-extrabold text-neutral-500">-{desconto(p)}%</span>}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </section>
  );
};

export default Rio;
