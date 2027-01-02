import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { kz } from "@/components/home/dados";
import { Conta, Esqueleto } from "@/components/conta/Conta";

// Página para onde a WiPay devolve o cliente. O resultado que conta é o que o
// servidor recebeu e confirmou, não o endereço desta página.
const MOTIVOS: Record<string, string> = {
  "3001": "Saldo insuficiente.",
  "3002": "O pagamento foi recusado no telemóvel.",
  "3003": "O tempo para aprovar acabou.",
  "3004": "Confirmação inválida.",
  "3005": "PIN errado.",
  "3006": "O valor é inferior ao mínimo.",
  "4000": "Erro no processador de pagamentos.",
};
const botao = "h-11 px-4 rounded-[4px] text-[13.5px] font-extrabold flex items-center justify-center";

const PagamentoWipay = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const ref = params.get("ref") || "";
  const [inicio] = useState(() => Date.now());

  const { data: pag, isLoading } = useQuery({
    queryKey: ["wipay_pagamento", ref],
    enabled: !!ref && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("wipay_pagamentos").select("order_id, valor, estado, motivo").eq("referencia", ref).maybeSingle();
      if (error) throw error;
      return data as { order_id: string; valor: number; estado: string; motivo: string | null } | null;
    },
    // Pergunta de 3 em 3 segundos, durante dois minutos, até haver resposta
    refetchInterval: (q) => (q.state.data?.estado === "pendente" && Date.now() - inicio < 120_000 ? 3000 : false),
  });

  const falhou = params.get("falhou") === "1";
  const estado = pag?.estado;
  const [Icone, cor, titulo, texto] =
    estado === "aceite" ? [CheckCircle2, "#158A4A", "Pagamento confirmado", `Recebemos ${kz(Number(pag!.valor))}. O teu pedido segue para preparação.`] as const
    : estado === "recusado" ? [XCircle, "#C81E2C", "Pagamento não concluído", MOTIVOS[pag!.motivo || ""] || "A WiPay não aceitou este pagamento."] as const
    : estado === "pendente" ? [falhou ? XCircle : Clock, "#B45309", falhou ? "O pagamento não avançou" : "A confirmar o pagamento", falhou ? "Podes tentar de novo a partir do pedido." : "Aguarda uns segundos, estamos à espera da resposta da WiPay."] as const
    : [XCircle, "#C81E2C", "Pagamento não encontrado", "Vê os teus pedidos para confirmar."] as const;

  return (
    <Conta titulo="Pagamento" voltar="/pedidos">
      {!user || isLoading ? <Esqueleto linhas={2} /> : (
        <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-6 text-center">
          <Icone className="w-16 h-16 mx-auto" style={{ color: cor }} />
          <h2 className="mt-3 text-[19px] font-extrabold text-[#2B1A10]">{titulo}</h2>
          <p className="mt-1.5 text-[14px] text-[#5b5047]">{texto}</p>
          {estado === "pendente" && !falhou && <Loader2 className="w-5 h-5 mx-auto mt-3 animate-spin text-[#B45309]" />}
          <p className="mt-3 text-[12px] text-gray-500">Modo de teste: não sai dinheiro.</p>
          <div className="mt-4 grid gap-2 max-w-xs mx-auto">
            {pag?.order_id && (
              <Link to={`/pedido/${pag.order_id}`} className={`${botao} bg-[#F97316] text-white`}>
                {estado === "aceite" ? "Acompanhar o pedido" : "Ver o pedido"}
              </Link>
            )}
            <Link to="/" className={`${botao} border border-[#E5DACB] text-[#3D1C08]`}>Continuar a comprar</Link>
          </div>
        </div>
      )}
    </Conta>
  );
};

export default PagamentoWipay;
