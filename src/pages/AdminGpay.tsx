import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardPaste, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { pedirGpay } from "@/lib/gpay";
import { kz } from "@/components/home/dados";
import { Conta } from "@/components/conta/Conta";
import FormGpay from "@/components/pagamento/FormGpay";

// Janela do administrador: colar as chaves da G-Pay e fazer um pagamento pequeno de teste
const ENDERECO_AVISO = `${(supabase as any).supabaseUrl}/functions/v1/gpay/aviso`;
const ESTADOS: Record<string, string> = { pendente: "À espera", pago: "Pago", falhado: "Falhou" };

const Campo = ({ nome, valor, mudar }: { nome: string; valor: string; mudar: (v: string) => void }) => (
  <label className="block">
    <span className="block mb-1 text-[13px] font-extrabold text-[#2B1A10]">{nome}</span>
    <span className="flex gap-2">
      {/* Área de texto e não input: assim o iPhone não oferece "palavra-passe segura" */}
      <textarea rows={1} wrap="off" value={valor} onChange={(e) => mudar(e.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
        className="flex-1 min-w-0 h-11 px-3 py-2 resize-none overflow-hidden whitespace-nowrap rounded-[4px] border border-[#E5DACB] bg-white text-[16px] leading-[24px] text-[#14100c]" />
      <button type="button" className="h-11 px-3 rounded-[4px] border border-[#F97316] text-[#E8531F] text-[13px] font-extrabold flex items-center gap-1.5"
        onClick={async () => { try { mudar((await navigator.clipboard.readText()).trim()); } catch { toast.error("Toca no campo e escolhe Colar."); } }}>
        <ClipboardPaste className="w-4 h-4" /> Colar
      </button>
    </span>
  </label>
);

const Ok = ({ texto }: { texto: string }) => (
  <p className="flex items-center gap-2 rounded-[6px] bg-[#E2F4E9] p-3 text-[13.5px] font-extrabold text-[#0F5C34]">
    <CheckCircle2 className="w-5 h-5 shrink-0" /> {texto}
  </p>
);

const AdminGpay = () => {
  const qc = useQueryClient();
  const navegar = useNavigate();
  const [chave, setChave] = useState("");
  const [secreta, setSecreta] = useState("");
  const [telefone, setTelefone] = useState("");
  const [valor, setValor] = useState("100");

  const { data: guardado } = useQuery({
    queryKey: ["gpay_chaves"],
    queryFn: () => pedirGpay<{ chave: boolean; aviso: boolean }>("gpay/chaves", undefined, "GET"),
  });
  const { data: ultimos } = useQuery({
    queryKey: ["gpay_ultimos"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("gpay_pagamentos")
        .select("transaction_id, valor, estado, metodo, created_at").order("created_at", { ascending: false }).limit(5);
      if (error) throw error;
      return data as { transaction_id: string; valor: number; estado: string; metodo: string; created_at: string }[];
    },
    refetchInterval: 10_000,
  });

  const guardar = useMutation({
    mutationFn: () => pedirGpay("gpay/chaves", { api_key: chave, webhook_secret: secreta }),
    onSuccess: () => { setChave(""); setSecreta(""); toast.success("Guardado."); qc.invalidateQueries({ queryKey: ["gpay_chaves"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const testar = useMutation({
    mutationFn: (metodo: string) => pedirGpay<{ ref: string }>("gpay", { metodo, telefone, valor: Number(valor) }),
    onSuccess: (r) => navegar(`/pagamento/gpay?ref=${r.ref}`),
  });

  return (
    <Conta titulo="G-Pay" subtitulo="Pagamentos a sério, só tu por enquanto." voltar="/definicoes">
      <div className="space-y-2.5">
        {guardado?.chave && <Ok texto="Chave da API guardada." />}
        {guardado?.aviso && <Ok texto="Aviso de pagamento ligado." />}

        <form onSubmit={(e) => { e.preventDefault(); guardar.mutate(); }} className="space-y-3 rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
          <Campo nome="1. Chave da API" valor={chave} mudar={setChave} />
          <div>
            <p className="mb-1 text-[13px] font-extrabold text-[#2B1A10]">2. Endereço do webhook (copia e regista na G-Pay)</p>
            <button type="button" className="w-full flex items-center gap-2 rounded-[4px] bg-[#F7F2EA] p-2.5 text-left text-[11.5px] break-all text-[#2B1A10]"
              onClick={async () => { try { await navigator.clipboard.writeText(ENDERECO_AVISO); toast.success("Endereço copiado."); } catch { toast.error("Não deu para copiar."); } }}>
              <span className="flex-1">{ENDERECO_AVISO}</span> <Copy className="w-4 h-4 shrink-0" />
            </button>
          </div>
          <Campo nome="3. Secret key do webhook (a que a G-Pay te der)" valor={secreta} mudar={setSecreta} />
          <button type="submit" disabled={(!chave.trim() && !secreta.trim()) || guardar.isPending}
            className="w-full h-11 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-50">
            {guardar.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
          </button>
          {guardar.isError && <p className="text-[13px] font-bold text-[#A5121F]">{(guardar.error as Error).message}</p>}
        </form>

        {guardado?.chave && (
          <>
            <h2 className="pt-1 text-[15px] font-extrabold text-[#2B1A10]">Pagamento de teste</h2>
            <label className="block rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
              <span className="block mb-1 text-[13px] font-extrabold text-[#2B1A10]">Valor em Kz (até 1000)</span>
              <input value={valor} onChange={(e) => setValor(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric"
                className="w-full h-11 px-3 rounded-[4px] border border-[#E5DACB] bg-white text-[16px] text-[#14100c]" />
            </label>
            <FormGpay telefone={telefone} mudarTelefone={setTelefone} valor={Number(valor) <= 1000 ? Number(valor) : 0}
              aEnviar={testar.isPending} erro={(testar.error as Error | null)?.message} pagar={(m) => testar.mutate(m)} />
          </>
        )}

        {!!ultimos?.length && (
          <div className="rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD]">
            {ultimos.map((p) => (
              <button key={p.transaction_id} onClick={() => navegar(`/pagamento/gpay?ref=${p.transaction_id}`)}
                className="w-full flex justify-between gap-3 px-3.5 py-3 text-[13px]">
                <span className="text-[#5b5047]">{kz(Number(p.valor))} · {p.metodo === "multicaixa" ? "Express" : "Referência"}</span>
                <span className="font-extrabold text-[#2B1A10]">{ESTADOS[p.estado] || p.estado}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Conta>
  );
};

export default AdminGpay;
