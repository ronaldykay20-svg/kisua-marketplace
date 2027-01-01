import { BarChart3, Gift, Lock, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { CATEGORIAS, type Categoria, type Escolhas } from "@/lib/consentimento";

const ICONES: Record<Categoria | "necessary", LucideIcon> = {
  necessary: Lock, personalizacao: Sparkles, analytics: BarChart3, marketing: Gift,
};

// As quatro categorias com o seu interruptor. Usado no aviso e na página de cookies.
export const Interruptores = ({ valor, mudar }: { valor: Escolhas; mudar: (id: Categoria, sim: boolean) => void }) => (
  <ul className="divide-y divide-[#F0E8DD]">
    {CATEGORIAS.map((c) => {
      const fixo = c.id === "necessary";
      const ligado = valor[c.id];
      const Icone = ICONES[c.id];
      return (
        <li key={c.id} className="flex items-start gap-3 py-3">
          <span aria-hidden className="flex-shrink-0 w-9 h-9 rounded-[4px] flex items-center justify-center transition-colors"
            style={{ background: ligado ? "#2B1A10" : "#F6F2EC", color: ligado ? "#FFB37A" : "#9a8a7c" }}>
            <Icone className="w-[18px] h-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-extrabold text-[#2B1A10]">{c.nome}</p>
              {fixo ? (
                <span className="flex-shrink-0 inline-flex items-center gap-1 h-6 px-2 rounded-[3px] bg-[#E6F6EC] text-[11px] font-extrabold text-[#0F6B3A]">
                  <ShieldCheck className="w-3.5 h-3.5" /> Sempre ligado
                </span>
              ) : (
                <button type="button" role="switch" aria-checked={ligado} aria-label={c.nome} onClick={() => mudar(c.id as Categoria, !ligado)}
                  className="relative flex-shrink-0 w-12 h-[26px] rounded-full transition-colors duration-200" style={{ background: ligado ? "#F97316" : "#D9CFC3" }}>
                  <span className="absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-white shadow transition-transform duration-200" style={{ transform: ligado ? "translateX(22px)" : "none" }} />
                </button>
              )}
            </div>
            <p className="mt-0.5 text-[12.5px] leading-snug text-[#6b5f55]">{c.texto}</p>
          </div>
        </li>
      );
    })}
  </ul>
);

// Os dois botões principais, do mesmo tamanho: recusar é tão fácil como aceitar.
export const BotoesCookies = ({ recusar, aceitar }: { recusar: () => void; aceitar: () => void }) => {
  const base = "flex-1 min-w-0 h-12 rounded-[4px] text-[14px] font-extrabold tracking-[0.01em] whitespace-nowrap active:scale-[0.98] transition-[transform,filter,background-color]";
  return (
    <div className="flex gap-2">
      <button type="button" onClick={recusar} className={`${base} bg-white border-[1.5px] border-[#2B1A10] text-[#2B1A10] hover:bg-[#FFF8F1]`}>Só o necessário</button>
      <button type="button" onClick={aceitar} className={`${base} text-white shadow-[0_6px_16px_rgba(122,50,20,0.28)] hover:brightness-110`}
        style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>Aceitar tudo</button>
    </div>
  );
};
