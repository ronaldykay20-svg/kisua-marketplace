import { useMemo } from "react";
import type { P } from "@/components/home/dados";

// Os separadores da loja de origem, em dois andares: o grupo (Mulher, Homem…)
// e, dentro dele, o tipo (Sapatos, Chinelos…). Lojas sem isto não mostram nada.

const partes = (s: string) => {
  const [a, ...b] = s.split(" / ");
  return { grupo: a, tipo: b.join(" / ") };
};

export const naSeccao = (p: P, escolhida: string) =>
  !escolhida || p.store_section === escolhida || !!p.store_section?.startsWith(`${escolhida} / `);

const contar = (nomes: string[]) => {
  const n = new Map<string, number>();
  nomes.forEach((x) => n.set(x, (n.get(x) || 0) + 1));
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

const Separadores = ({ produtos, escolhida, escolher }: { produtos: P[]; escolhida: string; escolher: (s: string) => void }) => {
  const secoes = useMemo(() => produtos.map((p) => p.store_section).filter(Boolean) as string[], [produtos]);
  const primeiros = useMemo(() => contar(secoes.map((s) => partes(s).grupo)), [secoes]);
  const grupo = escolhida ? partes(escolhida).grupo : "";
  const tipos = useMemo(
    () => contar(secoes.filter((s) => partes(s).grupo === grupo).map((s) => partes(s).tipo).filter(Boolean)),
    [secoes, grupo],
  );
  if (new Set(secoes).size < 2) return null;

  return (
    <nav aria-label="Separadores da loja" className="mt-2">
      <div className="flex gap-5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 border-b border-[#EFE7DC]">
        {[["", produtos.length] as [string, number], ...primeiros].map(([g, n]) => (
          <button key={g || "tudo"} aria-pressed={grupo === g} onClick={() => escolher(g)}
            className={`flex-shrink-0 h-10 -mb-px border-b-[3px] text-[14px] whitespace-nowrap ${grupo === g ? "border-[#F97316] font-extrabold text-[#2B1A10]" : "border-transparent font-semibold text-[#8a6a4a]"}`}>
            {g || "Tudo"} <span className="text-[11px] font-semibold text-gray-400">{n}</span>
          </button>
        ))}
      </div>
      {tipos.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 md:flex-wrap pt-2">
          {tipos.map(([t, n]) => {
            const valor = `${grupo} / ${t}`;
            const activo = escolhida === valor;
            return (
              <button key={t} aria-pressed={activo} onClick={() => escolher(activo ? grupo : valor)}
                className={`flex-shrink-0 h-8 px-3 rounded-full text-[12.5px] whitespace-nowrap ${activo ? "bg-[#F97316] text-white font-extrabold" : "bg-[#F6F2EC] text-[#3D1C08] font-semibold"}`}>
                {t} <span className={activo ? "text-white/80" : "text-gray-400"}>{n}</span>
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
};

export default Separadores;
