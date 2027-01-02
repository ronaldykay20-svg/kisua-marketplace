import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { kz, semExemplo, paginaLoja, POR_LOJA, type Loja, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// As lojas do departamento como prateleiras (só no computador): a capa é a
// tabuleta, as peças estão pousadas numa prateleira de madeira e os preços
// penduram-se por baixo. As fileiras ocupam sempre a largura toda.
// ─────────────────────────────────────────────────────────────────────────

export interface ItemPrateleira { l: Loja; n: number; meus: P[] }

const escolher = (meus: P[], quantas: number) => {
  const usadas = new Set<string>();
  return [...meus]
    .sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0))
    .filter((p) => {
      if (!p.image_url || usadas.has(p.image_url)) return false;
      usadas.add(p.image_url);
      return true;
    })
    .slice(0, quantas);
};

const Prateleiras = ({ items }: { items: ItemPrateleira[] }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const n = items.length;
  const colunas = n <= 1 ? 1 : n === 2 || n === 4 ? 2 : 3;
  const pecas = colunas === 3 ? 4 : colunas === 2 ? 6 : 10;
  const historia = (id: string) => navigate(location.pathname + location.search, { state: { historia: id } });

  return (
    <div className="flex flex-wrap gap-4">
      {items.map(({ l, n: total, meus }) => {
        const fotos = escolher(meus, pecas);
        return (
          <article key={l.id} className="min-w-0 grow overflow-hidden rounded-[10px] border border-[#E9DCC8] bg-[#FBF6EE]"
            style={{ flexBasis: `calc(${100 / colunas}% - 16px)` }}>
            <div className="relative h-[92px] bg-[#3D1C08] text-white">
              {l.cover_url && <img src={l.cover_url} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" />}
              <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/20" />
              <div className="relative h-full flex items-center gap-3 px-4">
                <button onClick={() => (l.empresa ? navigate(paginaLoja(l)) : historia(l.id))}
                  aria-label={l.empresa ? semExemplo(l.name) : `Ver a história de ${semExemplo(l.name)}`}
                  className="shrink-0 w-[60px] h-[60px] rounded-full p-[3px] active:scale-95 transition-transform"
                  style={{ background: l.empresa ? "#fff" : "conic-gradient(from 210deg,#F97316,#E62E3C,#FFB020,#F97316)" }}>
                  <img src={l.logo_url || "/placeholder.svg"} alt="" loading="lazy" draggable={false} className="w-full h-full rounded-full border-2 border-white object-cover bg-white" />
                </button>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[18px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                    <span className="truncate">{semExemplo(l.name)}</span>
                    {l.is_verified && <BadgeCheck className="w-[18px] h-[18px] shrink-0 text-[#6FA8FF]" />}
                  </p>
                  <p className="text-[12.5px] text-white/80">{l.empresa ? "Empresa" : "Loja"} · {total === POR_LOJA ? `${total}+` : total} produtos</p>
                </div>
                <button onClick={() => navigate(paginaLoja(l))} className="ml-auto shrink-0 h-10 px-4 rounded-[6px] bg-white text-[#1d130c] text-[13.5px] font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition-transform">
                  Entrar <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid px-2 pt-3 pb-3" style={{ gridTemplateColumns: `repeat(${pecas}, minmax(0, 1fr))` }}>
              {fotos.map((p) => (
                <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} aria-label={`${p.title}, ${kz(p.price)}`} title={p.title}
                  className="group min-w-0 flex flex-col">
                  <span className="relative block h-[120px] 2xl:h-[148px] mx-1.5">
                    <span aria-hidden className="absolute left-[14%] right-[14%] -bottom-1 h-2.5 rounded-[50%] bg-black/25 blur-[5px]" />
                    <img src={p.image_url!} alt="" loading="lazy" draggable={false}
                      className="relative w-full h-full object-contain object-bottom mix-blend-multiply transition-transform duration-300 ease-out group-hover:-translate-y-2.5 group-hover:scale-105" />
                  </span>
                  <span aria-hidden className="block h-[12px] border-t-2 border-[#F1DCB6]" style={{ background: "linear-gradient(180deg,#CFAC7C,#9A7046)", boxShadow: "0 10px 12px -7px rgba(70,40,10,0.45)" }} />
                  <span className="flex flex-col items-center">
                    <span aria-hidden className="block w-px h-2.5 bg-[#A98A63]" />
                    <span className="origin-top rounded-[4px] border border-[#E0CFB4] bg-white px-2 py-1 text-[12px] 2xl:text-[13px] font-extrabold text-[#14100c] whitespace-nowrap shadow-sm transition-transform duration-300 group-hover:rotate-[-4deg]">
                      {kz(p.price)}
                    </span>
                  </span>
                </button>
              ))}
              {/* a prateleira continua até ao fim, mesmo com poucas peças */}
              {Array.from({ length: pecas - fotos.length }, (_, i) => (
                <span key={i} aria-hidden className="flex flex-col">
                  <span className="block h-[120px] 2xl:h-[148px]" />
                  <span className="block h-[12px] border-t-2 border-[#F1DCB6]" style={{ background: "linear-gradient(180deg,#CFAC7C,#9A7046)", boxShadow: "0 10px 12px -7px rgba(70,40,10,0.45)" }} />
                </span>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default Prateleiras;
