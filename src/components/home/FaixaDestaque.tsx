import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSetting } from "@/hooks/useSiteSettings";
import { CHAVE_PALCO, lerPalco } from "@/lib/palco";
import { CHAVE_CAMPANHA, CORES, corDe, lerCampanha, type Faixa } from "@/lib/campanha";
import { recorteDe } from "@/components/promo/recortes";
import { kz, type Oferta } from "./dados";

interface Produto { id: string; title: string; price: number; old_price: number | null; image_url: string | null; is_active: boolean }

// Banner de cor com o produto recortado a passar. Sem escolhas no painel,
// usa os produtos que já têm a foto sem fundo.
const FaixaDestaque = ({ className = "" }: { className?: string }) => {
  const navigate = useNavigate();
  const campanha = useSiteSetting(CHAVE_CAMPANHA);
  const palcoGuardado = useSiteSetting(CHAVE_PALCO);
  const palco = lerPalco(palcoGuardado.data);
  const escolhidas = lerCampanha(campanha.data);
  const faixas: Faixa[] = escolhidas.length
    ? escolhidas
    : Object.entries(palco.recortes).filter(([, url]) => !!url).slice(-5).reverse().map(([id], i) => ({ id, cor: CORES[i % CORES.length].id }));
  const ids = faixas.map((f) => f.id);

  const { data: produtos = [] } = useQuery({
    queryKey: ["faixa_destaque", ids],
    enabled: ids.length > 0 && !campanha.isLoading && !palcoGuardado.isLoading,
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      const r = await supabase.from("products").select("id,title,price,old_price,image_url,is_active").in("id", ids);
      if (r.error) throw r.error;
      return r.data as unknown as Produto[];
    },
  });
  const cartas = faixas.map((f) => ({ f, p: produtos.find((p) => p.id === f.id && p.is_active) })).filter((c) => !!c.p) as { f: Faixa; p: Produto }[];

  const [i, setI] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const toque = useRef<number | null>(null);
  const arrastou = useRef(false);
  const total = cartas.length;

  // Passa sozinho só enquanto está à vista.
  useEffect(() => {
    const el = caixa.current;
    if (!el || total < 2) return;
    let aVista = false;
    const olho = new IntersectionObserver(([e]) => { aVista = e.isIntersecting; }, { threshold: 0.4 });
    olho.observe(el);
    const t = window.setInterval(() => { if (aVista && !document.hidden) setI((n) => (n + 1) % total); }, 5000);
    return () => { window.clearInterval(t); olho.disconnect(); };
  }, [total, i]);

  if (!total) return null;
  const actual = i % total;

  return (
    <section aria-label="Em destaque" className={className}>
      <div ref={caixa} className="relative h-[208px] select-none overflow-hidden rounded-[6px] md:h-[300px]" style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => { toque.current = e.clientX; arrastou.current = false; }}
        onPointerUp={(e) => {
          const d = toque.current === null ? 0 : e.clientX - toque.current;
          toque.current = null;
          if (Math.abs(d) > 40) { arrastou.current = true; setI((n) => (n + (d < 0 ? 1 : total - 1)) % total); }
        }}>
        {cartas.map(({ f, p }, n) => {
          const cor = corDe(f.cor);
          const activo = n === actual;
          const recorte = recorteDe({ ...p, recorte: palco.recortes[p.id] } as unknown as Oferta);
          const antes = p.old_price && p.old_price > p.price ? p.old_price : null;
          return (
            <button key={p.id} type="button" tabIndex={activo ? 0 : -1} aria-hidden={!activo} onClick={() => { if (!arrastou.current) navigate(`/produto/${p.id}`); }}
              className={`absolute inset-0 flex text-left text-white transition-opacity duration-700 ${activo ? "opacity-100" : "pointer-events-none opacity-0"}`}
              style={{ background: `radial-gradient(90% 130% at 76% 42%, ${cor.claro} 0%, ${cor.medio} 45%, ${cor.escuro} 100%)` }}>
              <span aria-hidden className="absolute right-[-8%] top-1/2 aspect-square h-[125%] -translate-y-1/2 rounded-full border border-white/15" />
              <span aria-hidden className="absolute right-[2%] top-1/2 aspect-square h-[92%] -translate-y-1/2 rounded-full bg-white/[0.07]" />
              <span className={`relative z-10 flex w-[54%] flex-col justify-center py-4 pl-4 transition-[transform,opacity] duration-700 md:w-1/2 md:pl-12 ${activo ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
                <span className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-white/80 md:text-[13px]">{f.titulo || "Em destaque"}</span>
                <span className="mt-1 line-clamp-2 text-[17px] font-extrabold leading-tight md:text-[32px]">{p.title}</span>
                <span className="mt-1.5 whitespace-nowrap text-[21px] font-extrabold leading-none md:mt-3 md:text-[36px]">{kz(p.price)}</span>
                {antes && <span className="mt-1 text-[12px] text-white/70 md:text-[15px]"><s>{kz(antes)}</s> <b className="text-white">-{Math.round((1 - p.price / antes) * 100)}%</b></span>}
                <span className="mt-3 inline-flex h-9 w-max items-center gap-1.5 rounded-[4px] bg-white px-3.5 text-[12.5px] font-extrabold md:mt-5 md:h-11 md:px-5 md:text-[14px]" style={{ color: cor.medio }}>Ver produto <ArrowRight className="h-4 w-4" /></span>
              </span>
              <span className="relative z-10 flex flex-1 items-center justify-center p-3 md:p-6">
                <span aria-hidden className="absolute bottom-[9%] left-[14%] right-[14%] h-[9%] rounded-[50%] bg-black/35 blur-md" />
                {recorte || p.image_url ? (
                  <img src={recorte || p.image_url!} alt={p.title} draggable={false}
                    className={`relative max-h-full max-w-full object-contain transition-transform duration-[900ms] ease-out ${activo ? "translate-x-0 scale-100" : "translate-x-6 scale-90"} ${recorte ? "drop-shadow-[0_14px_16px_rgba(0,0,0,0.35)]" : "rounded-[6px] bg-white p-1"}`} />
                ) : null}
              </span>
            </button>
          );
        })}
        {total > 1 && (
          <div className="absolute bottom-2 left-4 z-20 flex gap-1.5 md:left-12 md:bottom-3">
            {cartas.map((c, n) => (
              <button key={c.p.id} type="button" aria-label={`Destaque ${n + 1}`} onClick={() => setI(n)} className={`h-1 rounded-full transition-all duration-500 ${n === actual ? "w-6 bg-white" : "w-2.5 bg-white/40"}`} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default FaixaDestaque;
