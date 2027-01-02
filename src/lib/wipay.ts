import { supabase } from "@/integrations/supabase/client";

// WiPay em modo de teste: pede ao servidor a página de pagamento de um pedido
export async function abrirPagamentoWipay(orderId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("wipay", { body: { order_id: orderId } });
  if (error) {
    const corpo = await (error as any).context?.json?.().catch(() => null);
    throw new Error(corpo?.error || "Não foi possível abrir o pagamento.");
  }
  if (!data?.url) throw new Error("Não foi possível abrir o pagamento.");
  return data.url as string;
}
