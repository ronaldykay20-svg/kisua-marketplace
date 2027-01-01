import { supabase } from "@/integrations/supabase/client";
import { FileText } from "lucide-react";
import { toast } from "sonner";

// Os documentos de identificação ficam numa pasta privada: cada vez que se
// abrem, o servidor dá uma ligação que dura 5 minutos.
const abrir = async (valor: string) => {
  if (!valor.startsWith("documentos:")) return void window.open(valor, "_blank", "noopener");
  // A janela tem de abrir já no toque, senão o telemóvel bloqueia-a
  const janela = window.open("", "_blank");
  const { data, error } = await supabase.storage.from("documentos").createSignedUrl(valor.slice("documentos:".length), 300);
  if (error || !data) { janela?.close(); return void toast.error("Não foi possível abrir o documento."); }
  if (janela) { janela.opener = null; janela.location.href = data.signedUrl; }
  else window.location.href = data.signedUrl;
};

const Documentos = ({ c }: { c: any }) => {
  const docs = [["BI", c.bi_url], ["NIF", c.nif_url], ["Alvará", c.alvara_url]].filter((d) => d[1]);
  if (!docs.length) return null;
  return (
    <div className="flex flex-wrap gap-2 mb-2">
      {docs.map(([nome, valor]) => (
        <button key={nome} type="button" onClick={() => abrir(valor)} className="h-8 px-3 rounded-[4px] border border-border text-xs font-bold text-foreground flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" /> Ver {nome}
        </button>
      ))}
    </div>
  );
};

export default Documentos;
