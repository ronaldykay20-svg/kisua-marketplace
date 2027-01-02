import { leve } from "@/lib/fotoLeve";

// A capa em forma de livro: lombada, folhas de lado e sombra no chão.
const Livro = ({ capa, titulo, grande = false }: { capa?: string | null; titulo: string; grande?: boolean }) => {
  const folhas = grande ? 10 : 6;
  return (
    <div className="relative w-full" style={{ perspective: "1100px" }}>
      <div className="relative aspect-[5/7] w-full" style={{ transform: "rotateY(-13deg)", transformOrigin: "left center", paddingRight: folhas }}>
        <span aria-hidden className="absolute rounded-r-[2px]" style={{ top: 4, bottom: 4, right: 0, width: folhas + 4, background: "repeating-linear-gradient(90deg,#fbf7ee 0 1px,#d8cfbd 1px 2px)" }} />
        <div className="relative h-full w-full overflow-hidden rounded-[2px] rounded-r-[5px] bg-[#1d2b44]" style={{ boxShadow: "0 16px 24px -14px rgba(8,12,24,0.65), 0 3px 7px rgba(8,12,24,0.25)" }}>
          {capa
            ? <img src={leve(capa, grande ? 480 : 360, grande ? 672 : 504)} alt={titulo} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
            : <span className="flex h-full items-center justify-center p-3 text-center text-[13px] font-bold leading-snug text-white">{titulo}</span>}
          <span aria-hidden className="absolute inset-y-0 left-0" style={{ width: grande ? 20 : 11, background: "linear-gradient(90deg,rgba(0,0,0,0.42),rgba(255,255,255,0.22) 45%,rgba(0,0,0,0.18) 62%,transparent)" }} />
          <span aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(115deg,rgba(255,255,255,0.16),transparent 38%)" }} />
        </div>
      </div>
    </div>
  );
};

export default Livro;
