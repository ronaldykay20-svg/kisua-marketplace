import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { kz, type Cat, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Categorias no computador: ao passar o rato numa, abre-se uma janela com o
// nome e os produtos mais vendidos dela, sem sair da página.
// ─────────────────────────────────────────────────────────────────────────

const Espreitar = ({ folhas, products, cols }: { folhas: Cat[]; products: P[]; cols: number }) => {
  const navigate = useNavigate();
  const [aberta, setAberta] = useState<string | null>(null);
  const espera = useRef<number>();

  const porCat = useMemo(() => {
    const m = new Map<string, P[]>();
    products.forEach((p) => {
      if (!p.category_id || !p.image_url) return;
      const g = m.get(p.category_id);
      if (g) g.push(p); else m.set(p.category_id, [p]);
    });
    m.forEach((g) => g.sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)));
    return m;
  }, [products]);

  const abrir = (id: string | null, demora: number) => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => setAberta(id), demora);
  };

  return (
    <>
      {folhas.map((c, i) => {
        const itens = porCat.get(c.id) || [];
        const ver = aberta === c.id;
        // Nas últimas colunas a janela abre para a esquerda, para não sair do ecrã
        const aDireita = cols > 0 && (i % cols) >= cols - 3;
        return (
          <div key={c.id} className="relative" onMouseEnter={() => abrir(c.id, 140)} onMouseLeave={() => abrir(null, 120)}>
            <button onClick={() => navigate(`/categoria/${c.slug}`)} onFocus={() => abrir(c.id, 0)} aria-label={c.name}
              className={`relative block w-full aspect-square rounded-lg overflow-hidden bg-[#F5F3F0] p-1.5 transition-all ${ver ? "ring-2 ring-[#F97316] -translate-y-1 shadow-lg" : ""}`}>
              <img src={c.image_url!} alt="" loading="lazy" className={`w-full h-full object-contain transition-transform duration-300 ${ver ? "scale-110" : ""}`} />
              <span className={`absolute inset-x-0 bottom-0 bg-[#2B1A10]/90 px-1 py-1 text-[11.5px] font-bold leading-tight text-white text-center truncate transition-transform duration-200 ${ver ? "translate-y-0" : "translate-y-full"}`}>{c.name}</span>
            </button>
            {ver && itens.length > 0 && (
              <div className={`absolute top-full z-40 w-[460px] pt-2 ${aDireita ? "right-0" : "left-0"}`}>
                <div className="rounded-[10px] border border-[#EFE7DC] bg-white p-3 shadow-[0_24px_48px_-16px_rgba(43,26,16,0.35)] animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[16px] font-extrabold text-[#14100c] truncate">{c.name}</p>
                    <button onClick={() => navigate(`/categoria/${c.slug}`)} className="flex-shrink-0 text-[13px] font-bold underline underline-offset-2 text-[#0053E2] inline-flex items-center gap-1">
                      Ver tudo <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {itens.slice(0, 4).map((p) => (
                      <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} title={p.title} className="min-w-0 text-left group">
                        <span className="relative block aspect-square rounded-md bg-[#F7F4EF] overflow-hidden">
                          <img src={p.image_url!} alt="" className="absolute inset-1.5 w-[calc(100%-12px)] h-[calc(100%-12px)] object-contain mix-blend-multiply transition-transform group-hover:scale-110" />
                        </span>
                        <span className="mt-1 block text-[13px] font-extrabold leading-tight text-[#14100c] whitespace-nowrap overflow-hidden">{kz(p.price)}</span>
                        <span className="block text-[11px] leading-tight text-gray-500 truncate">{p.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

export default Espreitar;
