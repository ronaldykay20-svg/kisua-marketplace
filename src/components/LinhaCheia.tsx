import { Children } from "react";
import { ArrowRight } from "lucide-react";
import { useColunas } from "@/hooks/useColunas";

// Fila de cartões. No telemóvel arrasta-se para o lado. No computador é uma
// grelha sem buracos: mostra só linhas completas e, quando há poucos
// produtos, um convite ocupa o resto da linha.
export interface Convite { titulo: string; texto: string; botao: string; ir: () => void }

const LinhaCheia = ({ children, convite, min = 196, linhas = 2, celular }: {
  children: React.ReactNode; convite: Convite; min?: number; linhas?: number; celular: string;
}) => {
  const [ref, cols] = useColunas(min, 12);
  const itens = Children.toArray(children);
  const grande = typeof window !== "undefined" && window.innerWidth >= 768;
  const cheias = cols ? Math.min(linhas, Math.floor(itens.length / cols)) : 0;
  const visiveis = !grande || !cols ? itens : cheias ? itens.slice(0, cheias * cols) : itens;
  const sobra = grande && cols && !cheias ? cols - itens.length : 0;
  return (
    <div ref={ref} className={celular} style={grande && cols ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } : undefined}>
      {visiveis}
      {sobra > 0 && (
        <button type="button" onClick={convite.ir} style={{ gridColumn: `span ${sobra}`, background: "linear-gradient(135deg,#2B1A10 0%,#5a2f12 60%,#a8501c 100%)" }}
          className="hidden md:flex min-h-[220px] flex-col items-center justify-center text-center gap-2 rounded-xl px-6 py-8 text-white">
          <span className="text-[22px] font-extrabold leading-tight">{convite.titulo}</span>
          <span className="text-[14px] text-white/80 max-w-[340px]">{convite.texto}</span>
          <span className="mt-2 inline-flex items-center gap-2 h-10 px-5 rounded-md bg-white text-[14px] font-bold text-[#2B1A10]">{convite.botao} <ArrowRight className="w-4 h-4" /></span>
        </button>
      )}
    </div>
  );
};

export default LinhaCheia;
