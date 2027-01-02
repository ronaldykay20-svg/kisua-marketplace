import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useComprar } from "@/components/home/Cartao";
import { kz, type Oferta } from "@/components/home/dados";
import { semMovimento } from "@/lib/movimento";
import { desconto, poupanca } from "./precos";
import Foto from "./Foto";
import { Peca } from "./pecas";
import type { Tema } from "./tema";

// Os intervalos vão crescendo: as fotos passam depressa e abrandam até parar.
const PASSOS = [70, 70, 70, 80, 80, 90, 100, 110, 130, 150, 180, 220, 280, 360];

const Saiu = ({ p, tema, onOutra, onFechar }: { p: Oferta; tema: Tema; onOutra: () => void; onFechar: () => void }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  return (
    <div data-produto className="zg-entrar">
      {poupanca(p) > 0 && <p className="mt-1 text-[13px] text-white/85"><span className="line-through">{kz(p.old_price!)}</span> · poupas <b className="text-[#ffe45c]">{kz(poupanca(p))}</b></p>}
      <button type="button" onClick={comprar} disabled={ocupado} className="mt-3 h-12 w-full rounded-[4px] bg-white text-[15px] font-black disabled:opacity-70" style={{ color: tema.forte }}>
        {feito ? "No carrinho · mais um" : "Pôr no carrinho"}
      </button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => { onFechar(); navigate(`/produto/${p.id}`); }} className="h-10 rounded-[4px] border border-white/60 text-[13px] font-extrabold">Ver produto</button>
        <button type="button" onClick={onOutra} className="h-10 rounded-[4px] border border-white/60 text-[13px] font-extrabold">Sortear outra</button>
      </div>
    </div>
  );
};

const Sorteio = ({ lista, tema, onFechar }: { lista: Oferta[]; tema: Tema; onFechar: () => void }) => {
  const [p, setP] = useState<Oferta>(lista[0]);
  const [parou, setParou] = useState(false);
  const [volta, setVolta] = useState(0);
  const ofertas = useRef(lista);
  ofertas.current = lista;

  useEffect(() => {
    let k = 0, t = 0;
    const tirar = () => setP((antes) => {
      const outras = ofertas.current.filter((x) => x.id !== antes?.id);
      const de = outras.length ? outras : ofertas.current;
      return de[Math.floor(Math.random() * de.length)];
    });
    const passo = () => {
      tirar();
      if (++k < PASSOS.length) t = window.setTimeout(passo, PASSOS[k]);
      else setParou(true);
    };
    setParou(false);
    if (semMovimento()) { tirar(); setParou(true); return; }
    t = window.setTimeout(passo, PASSOS[0]);
    return () => clearTimeout(t);
  }, [volta]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", tecla); document.body.style.overflow = antes; };
  }, [onFechar]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Oferta à sorte" className="fixed inset-0 z-[80] flex items-center justify-center p-5 bg-black/75" onClick={onFechar}>
      <div className="relative w-full max-w-[360px] max-h-[92dvh] overflow-y-auto rounded-[10px] p-4 text-center text-white" style={{ background: tema.heroi }} onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Fechar" onClick={onFechar} className="absolute right-2 top-2 z-10 w-9 h-9 rounded-full bg-black/25 flex items-center justify-center"><X className="w-5 h-5" /></button>
        <Peca nome="presente" className="mx-auto w-14 h-14 -mt-1" />
        <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#ffe45c]">{parou ? "Saiu-te esta" : "A sortear…"}</p>
        <div className="relative mt-2 h-[210px] flex items-center justify-center">
          <span aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(closest-side, rgba(255,200,160,0.55), transparent)" }} />
          <span key={parou ? "fim" : p.id} className={`relative flex h-full w-full items-center justify-center ${parou ? "zg-chegar" : ""}`}><Foto p={p} /></span>
          {parou && desconto(p) > 0 && <span className="zg-entrar absolute right-0 top-2 rounded-[5px] bg-[#ffe45c] px-2 py-1 text-[22px] font-black leading-none" style={{ color: tema.escuro }}>-{desconto(p)}%</span>}
        </div>
        <h2 className="mt-2 text-[15px] font-extrabold leading-snug line-clamp-2 min-h-[42px]">{p.title}</h2>
        <p className="text-[32px] font-black leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{kz(p.price)}</p>
        {parou && <Saiu key={p.id} p={p} tema={tema} onOutra={() => setVolta((v) => v + 1)} onFechar={onFechar} />}
      </div>
    </div>
  );
};

export default Sorteio;
