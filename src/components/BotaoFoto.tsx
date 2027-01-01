import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fileToImageSearchPayload } from "@/lib/photoSearch";

// Botão "pesquisar por foto": abre a câmara ou a galeria (sem "capture",
// para o telemóvel dar as duas opções) e leva à página de resultados.
const BotaoFoto = ({ children, className, style, label = "Pesquisar por foto" }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; label?: string }) => {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [aLer, setALer] = useState(false);

  const escolher = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setALer(true);
    try {
      const { base64, mimeType } = await fileToImageSearchPayload(file);
      navigate("/pesquisa?modo=imagem", { state: { imageBase64: base64, mimeType } });
    } catch {
      alert("Não foi possível ler a foto. Tenta outra.");
    }
    setALer(false);
  };

  return (
    <>
      <button type="button" aria-label={label} title={label} disabled={aLer} onClick={() => input.current?.click()} className={className} style={{ ...style, opacity: aLer ? 0.5 : 1 }}>
        {children}
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={escolher} />
    </>
  );
};

export default BotaoFoto;
