import { useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { convertToWebP } from "@/lib/imageToWebp";
import { botao, rotulo, type LojaImportada } from "./comum";

// Logótipo ou capa: escolher entre as fotos achadas no site, ou carregar do telemóvel.

const Foto = ({ loja, tipo, guardar }: {
  loja: LojaImportada;
  tipo: "logo" | "capa";
  guardar: (mudanca: Partial<LojaImportada>) => Promise<void>;
}) => {
  const [aberto, setAberto] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const coluna = tipo === "logo" ? "logo_url" : "capa_url";
  const actual = loja[coluna];
  const doSite = (tipo === "logo" ? loja.fotos_site?.logos : loja.fotos_site?.capas) ?? [];
  const forma = tipo === "logo" ? "h-16 w-16 object-contain p-1" : "h-16 w-28 object-cover";

  const carregar = async (ficheiro?: File) => {
    if (!ficheiro) return;
    setAEnviar(true);
    try {
      const leve = await convertToWebP(ficheiro, 0.8, tipo === "logo" ? 400 : 1400);
      const caminho = `importadas/${loja.id}/${tipo}-${Date.now()}.${leve.name.split(".").pop()}`;
      const { error } = await supabase.storage.from("sellers").upload(caminho, leve, { contentType: leve.type, cacheControl: "31536000" });
      if (error) throw error;
      await guardar({ [coluna]: supabase.storage.from("sellers").getPublicUrl(caminho).data.publicUrl });
      toast.success(tipo === "logo" ? "Logótipo guardado" : "Capa guardada");
    } catch (e: any) {
      toast.error(`Não foi possível carregar a foto: ${e.message}`);
    }
    setAEnviar(false);
  };

  return (
    <div>
      <span className={rotulo}>{tipo === "logo" ? "Foto de perfil (logótipo)" : "Foto de capa"}</span>
      <div className="flex items-center gap-2">
        {actual
          ? <img src={actual} alt="" referrerPolicy="no-referrer" className={`${forma} shrink-0 rounded-[5px] border border-[#EFE7DC] bg-white`} />
          : <div className={`${forma} shrink-0 rounded-[5px] border border-dashed border-[#E5DACB]`} />}
        <div className="flex flex-1 flex-col gap-1.5">
          <label className={`${botao} cursor-pointer border border-[#E5DACB] text-[#2B1A10]`}>
            {aEnviar ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Carregar foto
            <input type="file" accept="image/*" className="hidden" disabled={aEnviar} onChange={(e) => { carregar(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {doSite.length > 0 && (
            <button type="button" onClick={() => setAberto(!aberto)} className="text-xs font-bold text-[#1D5FD1]">
              {aberto ? "Fechar" : `Escolher do site (${doSite.length})`}
            </button>
          )}
        </div>
      </div>
      {aberto && (
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {doSite.map((u) => (
            <button key={u} type="button" aria-label="Usar esta foto" onClick={() => { setAberto(false); guardar({ [coluna]: u }); }}
              className={`rounded-[5px] border bg-[#F6F1EA] p-1 ${u === actual ? "border-[#F26A1B] ring-2 ring-[#F26A1B]" : "border-[#EFE7DC]"}`}>
              <img src={u} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-16 w-full object-contain"
                onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = "none"; }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default Foto;
