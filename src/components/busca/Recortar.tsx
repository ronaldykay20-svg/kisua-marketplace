import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

// Para fotos com muita coisa: a pessoa desenha um rectângulo à volta do que quer
// e só essa parte é procurada.

type Caixa = { x: number; y: number; w: number; h: number }; // de 0 a 1

const Recortar = ({ foto, fechar, usar }: { foto: string; fechar: () => void; usar: (recorte: string) => void }) => {
  const img = useRef<HTMLImageElement>(null);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const [caixa, setCaixa] = useState<Caixa | null>(null);

  const ponto = (e: React.PointerEvent) => {
    const r = img.current!.getBoundingClientRect();
    const dentro = (v: number) => Math.min(1, Math.max(0, v));
    return { x: dentro((e.clientX - r.left) / r.width), y: dentro((e.clientY - r.top) / r.height) };
  };
  const chega = !!caixa && caixa.w > 0.06 && caixa.h > 0.06;

  const procurar = () => {
    const i = img.current;
    if (!i || !caixa || !chega) return;
    const sw = caixa.w * i.naturalWidth, sh = caixa.h * i.naturalHeight;
    const k = Math.min(1, 900 / Math.max(sw, sh));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(sw * k));
    c.height = Math.max(1, Math.round(sh * k));
    c.getContext("2d")!.drawImage(i, caixa.x * i.naturalWidth, caixa.y * i.naturalHeight, sw, sh, 0, 0, c.width, c.height);
    usar(c.toDataURL("image/jpeg", 0.88));
  };

  return createPortal(
    <div className="fixed inset-0 z-[90] bg-[#14100c] flex flex-col" role="dialog" aria-modal="true" aria-label="Escolher o objecto na foto">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <p className="text-[15px] font-extrabold">Desliza o dedo à volta do objecto</p>
        <button type="button" onClick={fechar} aria-label="Fechar" className="w-9 h-9 flex items-center justify-center"><X className="w-5 h-5" /></button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center px-3">
        <div className="relative overflow-hidden touch-none select-none cursor-crosshair"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); inicio.current = ponto(e); setCaixa(null); }}
          onPointerMove={(e) => {
            if (!inicio.current) return;
            const a = inicio.current, b = ponto(e);
            setCaixa({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
          }}
          onPointerUp={() => { inicio.current = null; }}
          onPointerCancel={() => { inicio.current = null; }}>
          <img ref={img} src={foto} alt="A tua foto" draggable={false} className="block max-w-full max-h-[70vh]" />
          {caixa && (
            <span className="absolute border-2 border-[#F97316] pointer-events-none" style={{ left: `${caixa.x * 100}%`, top: `${caixa.y * 100}%`, width: `${caixa.w * 100}%`, height: `${caixa.h * 100}%`, boxShadow: "0 0 0 9999px rgba(0,0,0,.45)" }} />
          )}
        </div>
      </div>
      <div className="p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <button type="button" onClick={procurar} disabled={!chega} className="w-full md:max-w-[420px] md:mx-auto block h-12 rounded-[4px] bg-[#F97316] text-white text-[15px] font-extrabold disabled:opacity-40">
          Procurar este objecto
        </button>
      </div>
    </div>,
    document.body,
  );
};

export default Recortar;
