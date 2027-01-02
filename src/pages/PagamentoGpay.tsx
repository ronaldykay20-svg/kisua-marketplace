import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { pedirGpay } from "@/lib/gpay";
import { kz } from "@/components/home/dados";
import { Conta, Esqueleto } from "@/components/conta/Conta";
import FormGpay from "@/components/pagamento/FormGpay";

// ?pedido=<id> mostra o formulário; ?ref=<transaction_id> mostra o estado.
// O que conta é o que o servidor recebeu da G-Pay, não o endereço desta página.
const botao = "h-11 px-4 rounded-[4px] text-[13.5px] font-extrabold flex items-center justify-center";

type Pagamento = {
  order_id: string | null; valor: number; estado: string; motivo: string | null; metodo: string;
  entidade: string | null; referencia: string | null; validade: string | null;
};

const Linha = ({ nome, valor }: { nome: string; valor: string }) => (
  <button type="button" onClick={() => navigator.clipboard?.writeText(valor.replace(/\s|Kz/g, ""))}
    className="w-full flex justify-between gap-3 py-2 text-[15px]">
    <span className="text-gray-500">{nome}</span><span className="font-extrabold text-[#2B1A10]">{valor}</span>
  </button>
);

const Estado = ({ refPagamento }: { refPagamento: string }) => {
  const [inicio] = useState(() => Date.now());
  const { data: pag, isLoading } = useQuery({
    queryKey: ["gpay_pagamento", refPagamento],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("gpay_pagamentos")
        .select("order_id, valor, estado, motivo, metodo, entidade, referencia, validade").eq("transaction_id", refPagamento).maybeSingle();
      if (error) throw error;
      return data as Pagamento | null;
    },
    // Pergunta de 4 em 4 segundos, durante três minutos, até haver resposta
    refetchInterval: (q) => (q.state.data?.estado === "pendente" && Date.now() - inicio < 180_000 ? 4000 : false),
  });

  if (isLoading) return <Esqueleto linhas={2} />;
  const estado = pag?.estado;
  const porReferencia = estado === "pendente" && pag?.metodo === "reference" && pag.referencia;
  const [Icone, cor, titulo, texto] =
    estado === "pago" ? [CheckCircle2, "#158A4A", "Pagamento confirmado", `Recebemos ${kz(Number(pag!.valor))}.`] as const
    : estado === "falhado" ? [XCircle, "#C81E2C", "Pagamento não concluído", pag!.motivo || "A G-Pay não aceitou este pagamento."] as const
    : porReferencia ? [Clock, "#B45309", "Paga com esta referência", "No Multicaixa Express, no ATM ou no banco: Pagamentos → Pagamentos por referência."] as const
    : estado === "pendente" ? [Clock, "#B45309", pag!.metodo === "multicaixa" ? "Confirma no teu telemóvel" : "A aguardar", pag!.metodo === "multicaixa" ? "Abre o Multicaixa Express e aprova o pedido." : "Ainda não há resposta da G-Pay."] as const
    : [XCircle, "#C81E2C", "Pagamento não encontrado", "Vê os teus pedidos para confirmar."] as const;

  return (
    <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-6 text-center">
      <Icone className="w-16 h-16 mx-auto" style={{ color: cor }} />
      <h2 className="mt-3 text-[19px] font-extrabold text-[#2B1A10]">{titulo}</h2>
      <p className="mt-1.5 text-[14px] text-[#5b5047]">{texto}</p>
      {porReferencia && (
        <div className="mt-3 rounded-[6px] border border-[#EFE7DC] px-3 divide-y divide-[#F0E8DD] text-left">
          <Linha nome="Entidade" valor={pag!.entidade || "—"} />
          <Linha nome="Referência" valor={pag!.referencia!} />
          <Linha nome="Valor" valor={kz(Number(pag!.valor))} />
        </div>
      )}
      {estado === "pendente" && <Loader2 className="w-5 h-5 mx-auto mt-3 animate-spin text-[#B45309]" />}
      <div className="mt-4 grid gap-2 max-w-xs mx-auto">
        {pag?.order_id && <Link to={`/pedido/${pag.order_id}`} className={`${botao} bg-[#F97316] text-white`}>Ver o pedido</Link>}
        <Link to="/" className={`${botao} border border-[#E5DACB] text-[#3D1C08]`}>Continuar a comprar</Link>
      </div>
    </div>
  );
};

const PagamentoGpay = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const ref = params.get("ref") || "";
  const pedidoId = params.get("pedido") || "";

  const { data: pedido, isLoading } = useQuery({
    queryKey: ["gpay_pedido", pedidoId],
    enabled: !!pedidoId && !ref && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("total, shipping_phone, payment_verified").eq("id", pedidoId).maybeSingle();
      if (error) throw error;
      return data as { total: number; shipping_phone: string | null; payment_verified: boolean } | null;
    },
  });

  const [telefone, setTelefone] = useState("");
  useEffect(() => {
    const t = String(pedido?.shipping_phone ?? "").replace(/\D/g, "").slice(-9);
    if (t) setTelefone(t);
  }, [pedido?.shipping_phone]);

  const pagar = useMutation({
    mutationFn: (metodo: string) => pedirGpay<{ ref: string }>("gpay", { order_id: pedidoId, metodo, telefone }),
    onSuccess: (r) => setParams({ ref: r.ref }, { replace: true }),
  });

  return (
    <Conta titulo="Pagamento" voltar="/pedidos">
      {!user || isLoading ? <Esqueleto linhas={2} />
        : ref ? <Estado refPagamento={ref} />
        : pedido && !pedido.payment_verified ? (
          <FormGpay telefone={telefone} mudarTelefone={setTelefone} valor={Math.ceil(Number(pedido.total))}
            aEnviar={pagar.isPending} erro={(pagar.error as Error | null)?.message} pagar={(m) => pagar.mutate(m)} />
        ) : (
          <p className="rounded-[6px] border border-[#EFE7DC] bg-white p-4 text-[14px] text-[#5b5047]">
            {pedido ? "Este pedido já está pago." : "Pedido não encontrado."} <Link to="/pedidos" className="font-bold text-[#0053E2]">Ver os meus pedidos</Link>
          </p>
        )}
    </Conta>
  );
};

export default PagamentoGpay;
