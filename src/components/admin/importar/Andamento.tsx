import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { bd } from "./comum";
import { pararLeitura, type Leitura } from "./leitura";

/** Como está a leitura de uma loja: a correr no servidor, terminada ou falhada. */
const Andamento = ({ leitura: l, publicada }: { leitura: Leitura; publicada?: boolean }) => {
  const qc = useQueryClient();
  const recarregar = () => qc.invalidateQueries({ queryKey: ["importacoes"] });

  if (l.estado === "a_ler") {
    return (
      <div className="rounded-[5px] border border-[#BFD3F5] bg-[#F2F6FE] p-2.5">
        <div className="flex items-start gap-2">
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#1D5FD1]" />
          <div className="min-w-0 flex-1 text-xs text-[#2B1A10]">
            <p className="font-bold">A ler {l.nome} no servidor… {l.lidos > 0 && `${l.lidos} produtos`}{l.total ? ` de cerca de ${l.total}` : ""}</p>
            <p className="text-[#5B6B8A]">Podes sair desta página. O sino avisa-te quando acabar.</p>
            {l.nota && <p className="text-[#B4530A]">{l.nota} Vou tentar outra vez.</p>}
          </div>
          <button type="button" onClick={() => pararLeitura(l.id).then(recarregar).catch((e) => toast.error(e.message))}
            className="shrink-0 text-xs font-bold text-[#C62828]">Parar</button>
        </div>
      </div>
    );
  }
  if (l.vista || l.estado === "parada") return null;
  const bem = l.estado === "terminada";
  return (
    <div className={`flex items-start gap-2 rounded-[5px] border p-2.5 ${bem ? "border-[#BFE3CB] bg-[#EEF8F1]" : "border-[#F6D3B5] bg-[#FFF1E6]"}`}>
      {bem ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#158A4A]" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B4530A]" />}
      <div className="min-w-0 flex-1 text-xs text-[#2B1A10]">
        <p className="font-bold">{bem ? "Leitura terminada" : `A leitura de ${l.nome} parou`}</p>
        {bem && (
          <p>
            {l.lidos} produtos lidos, {l.novos} novos, {l.precos} com outro preço{l.desaparecidos ? `, ${l.desaparecidos} não apareceram e ficam escondidos` : ""}.
            {" "}Toca em «{publicada ? "Aplicar no site" : "Publicar loja"}».
          </p>
        )}
        {l.nota && <p className="text-[#7A6A5B]">{l.nota}</p>}
      </div>
      <button type="button" aria-label="Fechar aviso" onClick={() => bd.from("importacoes").update({ vista: true }).eq("nome", l.nome).neq("estado", "a_ler").then(recarregar)}
        className="shrink-0 text-[#7A6A5B]"><X className="h-4 w-4" /></button>
    </div>
  );
};

export default Andamento;
