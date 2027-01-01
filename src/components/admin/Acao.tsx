import type { LucideIcon } from "lucide-react";

// Botão com ícone e nome: só o ícone não diz a ninguém o que acontece ao tocar.
const Acao = ({ icon: Icon, texto, ligado = false, perigo = false, onClick }: {
  icon: LucideIcon;
  texto: string;
  ligado?: boolean;
  perigo?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={perigo ? undefined : ligado}
    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] border text-[11.5px] font-bold active:scale-95 transition ${
      perigo
        ? "border-[#F3D2D2] text-[#C62828] bg-white"
        : ligado
        ? "border-[#BFE3CD] bg-[#EEF8F1] text-[#158A4A]"
        : "border-[#E5DACB] bg-white text-[#7A6A5B]"
    }`}
  >
    <Icon className="w-3.5 h-3.5" /> {texto}
  </button>
);

export default Acao;
