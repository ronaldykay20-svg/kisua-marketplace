import type { Oferta } from "@/components/home/dados";
import { recorteDe } from "./recortes";

/** A foto em destaque: sem fundo e com sombra, ou num quadro branco. */
const Foto = ({ p, sombra = "0 16px 18px rgba(30,0,4,0.5)" }: { p: Oferta; sombra?: string }) => {
  const recorte = recorteDe(p);
  return recorte ? (
    <img src={recorte} alt={p.title} data-activa="" draggable={false} className="max-h-full max-w-full object-contain" style={{ filter: `drop-shadow(${sombra})` }} />
  ) : (
    <span className="flex h-full aspect-square rounded-[10px] bg-white p-2 shadow-[0_18px_30px_rgba(30,0,4,0.45)]">
      <img src={p.foto_grande || p.image_url || "/placeholder.svg"} alt={p.title} data-activa="" draggable={false} className="w-full h-full object-contain" />
    </span>
  );
};

export default Foto;
