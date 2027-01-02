import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useComprar } from "@/components/home/Cartao";
import { kz, type Oferta } from "@/components/home/dados";
import { semMovimento } from "@/lib/movimento";
import { desconto, poupanca, restam } from "./precos";
import Foto from "./Foto";
import { Peca } from "./pecas";
import type { Tema } from "./tema";

const VOLTA = 4500;

const Accoes = ({ p, tema }: { p: Oferta; tema: Tema }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  return (
    <div data-produto className="mt-3 flex gap-2">
      <button type="button" onClick={comprar} disabled={ocupado} className="flex-1 lg:flex-none h-11 px-6 rounded-[4px] bg-white text-[14px] font-black shadow-[0_8px_20px_rgba(30,0,4,0.35)] active:scale-95 transition-transform disabled:opacity-70" style={{ color: tema.forte }}>
        {feito ? "No carrinho · mais um" : "Pôr no carrinho"}
      </button>
      <button type="button" onClick={() => navigate(`/produto/${p.id}`)} className="h-11 px-5 rounded-[4px] border border-white/60 text-[14px] font-extrabold text-white">Ver</button>
    </div>
  );
};

/**
 * O palco do topo: o produto em destaque, grande, com o preço ao lado, e a
 * fila das ofertas seguintes. Troca sozinho, com o dedo ou pelas miniaturas.
 */
const Palco = ({ lista, tema, maior, escolhido, cabeca }: { lista: Oferta[]; tema: Tema; maior: number; escolhido?: string | null; cabeca: React.ReactNode }) => {
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const [parado, setParado] = useState(false);
  const toque = useRef<number | null>(null);
  const n = lista.length;
  const actual = n ? i % n : 0;
  const p = lista[actual];
  const quieto = parado || semMovimento() || n < 2;
  // O selo que melhor descreve a oferta, só com o que é verdade.
  const selo = !p || p.id === escolhido ? null
    : restam(p) ? ["ultimas-unidades", "Últimas unidades"]
    : maior > 0 && desconto(p) === maior ? ["maior-desconto", "Maior desconto"]
    : desconto(p) >= 15 ? ["oferta-relampago", "Oferta relâmpago"]
    : desconto(p) > 0 ? ["preco-especial", "Preço especial"]
    : null;
  const ir = (passo: number) => setI((x) => (x + passo + n) % n);

  useEffect(() => { setI(0); }, [escolhido]);
  useEffect(() => {
    if (quieto) return;
    const t = setTimeout(() => setI((x) => (x + 1) % n), VOLTA);
    return () => clearTimeout(t);
  }, [i, quieto, n]);

  return (
    <div onMouseEnter={() => setParado(true)} onMouseLeave={() => setParado(false)}>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,0.95fr)] lg:items-center lg:gap-6">
        <div>{cabeca}</div>

        {p && (
          <>
            <div className="relative mt-2 lg:mt-0 h-[230px] md:h-[320px] lg:h-[380px] select-none"
              onTouchStart={(e) => { setParado(true); toque.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                const d = toque.current == null ? 0 : e.changedTouches[0].clientX - toque.current;
                if (Math.abs(d) > 40) ir(d < 0 ? 1 : -1);
                setParado(false);
              }}>
              <span aria-hidden className="zg-luz absolute inset-0" style={{ background: "radial-gradient(closest-side, rgba(255,190,150,0.55), rgba(255,90,70,0.18) 55%, transparent)" }} />
              <span aria-hidden className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[46%] h-[18px] rounded-[50%] bg-black/45 blur-md" />
              <button type="button" key={p.id} onClick={() => navigate(`/produto/${p.id}`)} aria-label={`Ver ${p.title}`}
                className="zg-chegar absolute inset-x-10 top-2 bottom-4 flex items-center justify-center">
                <span className="zg-pairar flex h-full w-full items-center justify-center"><Foto p={p} /></span>
              </button>
              {desconto(p) > 0 && (
                <span key={`d-${p.id}`} className="zg-entrar absolute right-0 top-1 rounded-[5px] bg-[#ffe45c] px-2.5 py-1 text-[24px] md:text-[34px] font-black leading-none shadow-lg" style={{ color: tema.escuro }}>
                  -{desconto(p)}%
                </span>
              )}
              {n > 1 && ([["Oferta anterior", -1, ChevronLeft, "left-0"], ["Oferta seguinte", 1, ChevronRight, "right-0"]] as const).map(([nome, passo, Seta, lado]) => (
                <button key={nome} type="button" aria-label={nome} onClick={() => ir(passo)} className={`absolute ${lado} top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/25 backdrop-blur flex items-center justify-center text-white`}>
                  <Seta className="w-5 h-5" />
                </button>
              ))}
            </div>

            <div key={`i-${p.id}`} className="zg-entrar mt-2 lg:mt-0">
              {selo
                ? <Peca nome={selo[0]} alt={selo[1]} className="block h-[21px] md:h-[26px] -ml-0.5" />
                : <p className="text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[#ffe45c]">{p.id === escolhido ? "A oferta em que tocaste" : "Em destaque"}</p>}
              <h2 className="mt-0.5 text-[16px] md:text-[22px] font-extrabold leading-snug line-clamp-1 lg:line-clamp-3">{p.title}</h2>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
                <span className="text-[34px] md:text-[46px] font-black leading-none whitespace-nowrap" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{kz(p.price)}</span>
                {poupanca(p) > 0 && <span className="text-[14px] text-white/70 line-through whitespace-nowrap">{kz(p.old_price!)}</span>}
              </p>
              {poupanca(p) > 0 && <p className="mt-1 text-[13.5px] font-extrabold">Ficas com {kz(poupanca(p))} no bolso</p>}
              <Accoes key={p.id} p={p} tema={tema} />
            </div>
          </>
        )}
      </div>

      {n > 1 && (
        <div className="mt-3 mx-auto max-w-[820px] grid gap-1.5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {lista.map((x, k) => (
            <button key={x.id} type="button" aria-label={`Mostrar ${x.title}`} aria-current={k === actual} onClick={() => setI(k)}
              className={`relative h-[58px] md:h-[84px] rounded-[5px] overflow-hidden flex items-center justify-center p-1 transition-colors ${k === actual ? "bg-white" : "bg-white/12"}`}>
              <Foto p={x} sombra="0 3px 4px rgba(30,0,4,0.35)" />
              {k === actual && <span key={`${i}-${quieto}`} className={`absolute left-0 bottom-0 h-[3px] ${quieto ? "w-full" : "zg-enche"}`} style={{ background: tema.forte, animationDuration: `${VOLTA}ms` }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default Palco;
