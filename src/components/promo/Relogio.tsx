import { useEffect, useState } from "react";
import type { Tema } from "./tema";

// Quanto falta para acabar a primeira promoção com data marcada.
const Relogio = ({ fim, tema }: { fim: string; tema: Tema }) => {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const resta = new Date(fim).getTime() - agora;
  if (resta <= 0) return null;
  const partes = [
    { v: Math.floor(resta / 86400000), n: "dias" }, { v: Math.floor(resta / 3600000) % 24, n: "horas" },
    { v: Math.floor(resta / 60000) % 60, n: "min" }, { v: Math.floor(resta / 1000) % 60, n: "seg" },
  ];
  return (
    <div role="timer" className="mt-3 flex flex-wrap items-center gap-1.5">
      <span className="text-[12.5px] font-extrabold mr-0.5">A primeira acaba em</span>
      {partes.filter((p, i) => i > 0 || p.v > 0).map((p) => (
        <span key={p.n} className="min-w-[42px] md:min-w-[52px] rounded-[5px] bg-white px-1.5 py-1 text-center overflow-hidden" style={{ color: tema.forte }}>
          <span key={p.v} className="zg-tique block text-[19px] md:text-[24px] font-black leading-none tabular-nums">{String(p.v).padStart(2, "0")}</span>
          <span className="block text-[9.5px] font-bold" style={{ color: tema.escuro }}>{p.n}</span>
        </span>
      ))}
    </div>
  );
};

export default Relogio;
