import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardPaste, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Conta } from "@/components/conta/Conta";

// Janela do administrador para colar as chaves de simulação da WiPay
async function pedir(method: "GET" | "POST", body?: Record<string, string>) {
  const { data, error } = await supabase.functions.invoke("wipay/chaves", { method, body });
  if (error) {
    const corpo = await (error as any).context?.json?.().catch(() => null);
    throw new Error(corpo?.error || "Não foi possível falar com o servidor.");
  }
  return data;
}

const Campo = ({ nome, valor, mudar, esconder }: { nome: string; valor: string; mudar: (v: string) => void; esconder?: boolean }) => (
  <label className="block">
    <span className="block mb-1 text-[13px] font-extrabold text-[#2B1A10]">{nome}</span>
    <span className="flex gap-2">
      <input value={valor} onChange={(e) => mudar(e.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        style={esconder ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties) : undefined}
        className="flex-1 min-w-0 h-11 px-3 rounded-[4px] border border-[#E5DACB] bg-white text-[16px] text-[#14100c]" />
      <button type="button" className="h-11 px-3 rounded-[4px] border border-[#F97316] text-[#E8531F] text-[13px] font-extrabold flex items-center gap-1.5"
        onClick={async () => { try { mudar((await navigator.clipboard.readText()).trim()); } catch { toast.error("Toca no campo e escolhe Colar."); } }}>
        <ClipboardPaste className="w-4 h-4" /> Colar
      </button>
    </span>
  </label>
);

const AdminWipay = () => {
  const qc = useQueryClient();
  const [id, setId] = useState("");
  const [segredo, setSegredo] = useState("");
  const { data } = useQuery({ queryKey: ["wipay_chaves"], queryFn: () => pedir("GET") });
  const guardar = useMutation({
    mutationFn: () => pedir("POST", { client_id: id, client_secret: segredo }),
    onSuccess: () => { setId(""); setSegredo(""); toast.success("A WiPay aceitou as chaves."); qc.invalidateQueries({ queryKey: ["wipay_chaves"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Conta titulo="WiPay" subtitulo="Chaves de simulação (teste)." voltar="/admin">
      {data?.guardadas && (
        <p className="mb-2.5 flex items-center gap-2 rounded-[6px] bg-[#E2F4E9] p-3.5 text-[13.5px] font-extrabold text-[#0F5C34]">
          <CheckCircle2 className="w-5 h-5" /> Chaves guardadas. Já podes fazer uma compra de teste.
        </p>
      )}
      <form onSubmit={(e) => { e.preventDefault(); guardar.mutate(); }} className="space-y-3 rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
        <Campo nome="Client ID" valor={id} mudar={setId} />
        <Campo nome="Client secret" valor={segredo} mudar={setSegredo} esconder />
        <button type="submit" disabled={!id.trim() || !segredo.trim() || guardar.isPending}
          className="w-full h-11 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-50">
          {guardar.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Guardar e testar
        </button>
        {guardar.isError && <p className="text-[13px] font-bold text-[#A5121F]">{(guardar.error as Error).message}</p>}
      </form>
      <p className="mt-2.5 text-[12.5px] text-gray-500">Encontras as duas na WiPay, em Avançado → Segurança. Depois de guardadas não voltam a aparecer.</p>
    </Conta>
  );
};

export default AdminWipay;
