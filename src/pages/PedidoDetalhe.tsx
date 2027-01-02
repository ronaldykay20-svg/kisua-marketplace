import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, CreditCard, Loader2, MapPin, MessageCircle, Package, RotateCcw, RotateCw, Star, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { CONTACTOS } from "@/lib/contactos";
import { kz, semExemplo } from "@/components/home/dados";
import { Conta, Esqueleto, estado, Selo, useCapas, Vazio } from "@/components/conta/Conta";
import { useRepetir } from "@/pages/Pedidos";
import { abrirPagamentoWipay } from "@/lib/wipay";

const PASSOS = [
  { key: "pending", nome: "Recebido" }, { key: "confirmed", nome: "Confirmado" },
  { key: "shipped", nome: "A caminho" }, { key: "delivered", nome: "Entregue" },
];
const PAGAMENTO: Record<string, string> = { cash_on_delivery: "Pagamento na entrega", bank_transfer: "Transferência bancária", wipay: "Multicaixa Express (teste)", gpay: "Express ou Referência (G-Pay)" };
const quando = (d: string) => new Date(d).toLocaleString("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const botao = "h-11 px-4 rounded-[4px] text-[13.5px] font-extrabold flex items-center justify-center gap-1.5";

const Bloco = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <section className="mt-2.5 rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
    <h2 className="mb-2.5 text-[15px] font-extrabold text-[#2B1A10]">{titulo}</h2>
    {children}
  </section>
);

const PedidoDetalhe = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const repetir = useRepetir();
  const [aCancelar, setACancelar] = useState(false);

  const { data: order, isLoading } = useQuery({
    queryKey: ["order_detail", id],
    enabled: !!id && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
  const { data: itens = [] } = useQuery({
    queryKey: ["order_items_detail", id],
    enabled: !!id && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("order_items").select("*").eq("order_id", id!);
      if (error) throw error;
      return (data || []) as any[];
    },
  });
  const { data: rasto = [] } = useQuery({
    queryKey: ["order_tracking", id],
    enabled: !!id && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("order_tracking").select("*").eq("order_id", id!).order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as any[];
    },
  });
  const { data: capas = {} } = useCapas(itens.map((i) => i.product_id));

  const refrescar = () => ["order_detail", "order_tracking", "orders"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const confirmar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("confirm_order_received", { p_order_id: id! });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Receção confirmada. Já podes avaliar."); refrescar(); },
    onError: () => toast.error("Não foi possível confirmar. Tenta de novo."),
  });
  const cancelar = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase as any).rpc("cancel_order", { p_order_id: id! });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Pedido cancelado."); setACancelar(false); refrescar(); },
    onError: () => { toast.error("Não deu para cancelar aqui. Fala connosco pelo WhatsApp."); setACancelar(false); },
  });

  const pagar = useMutation({
    mutationFn: async () => { window.location.assign(await abrirPagamentoWipay(id!)); },
    onError: (e: any) => toast.error(e.message),
  });

  if (!user || isLoading) {
    return <Conta titulo="Pedido" voltar="/pedidos"><Esqueleto /></Conta>;
  }
  if (!order) {
    return (
      <Conta titulo="Pedido" voltar="/pedidos">
        <Vazio Icone={Package} titulo="Pedido não encontrado" texto="Pode ter sido feito noutra conta.">
          <Link to="/pedidos" className={`${botao} bg-[#F97316] text-white`}>Ver os meus pedidos</Link>
        </Vazio>
      </Conta>
    );
  }

  const numero = order.order_number || order.id.slice(0, 8);
  const passo = estado(order.status).passo;
  const meu = user.id === order.user_id;
  const total = Number(order.total || 0);
  const frete = Number(order.freight_amount ?? order.shipping_cost ?? 0);
  const desconto = Number(order.discount_amount || 0);
  const subtotal = Number(order.subtotal || itens.reduce((s, i) => s + Number(i.price ?? i.unit_price ?? 0) * Number(i.quantity), 0));
  const morada = [order.shipping_address, order.shipping_city, order.shipping_province].filter(Boolean).join(", ");

  const copiar = async () => {
    try { await navigator.clipboard.writeText(numero); toast.success("Número copiado."); }
    catch { toast.error("Não deu para copiar."); }
  };

  return (
    <Conta titulo="Pedido" voltar="/pedidos" accao={<Selo s={order.status} />}
      subtitulo={<button onClick={copiar} className="flex items-center gap-1.5 font-bold text-[#0053E2]">{numero} <Copy className="w-3.5 h-3.5" /></button>}>

      {passo < 0 ? (
        <div className="rounded-[6px] bg-[#FDECEC] border border-[#F5CFD2] p-4 flex items-center gap-3">
          <XCircle className="w-7 h-7 text-[#A5121F]" />
          <p className="text-[14px] font-extrabold text-[#A5121F]">Este pedido foi cancelado.</p>
        </div>
      ) : (
        <section className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
          <ol className="flex">
            {PASSOS.map((p, i) => {
              const feito = i <= passo;
              return (
                <li key={p.key} className="flex-1 flex flex-col items-center relative">
                  {i > 0 && <span aria-hidden className="absolute top-[15px] right-1/2 w-full h-1" style={{ background: feito ? "#158A4A" : "#EDE6DC" }} />}
                  <span className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-extrabold ${feito ? "bg-[#158A4A] text-white" : "bg-[#EDE6DC] text-[#8a7c6d]"}`}>
                    {feito ? <CheckCircle2 className="w-5 h-5" /> : i + 1}
                  </span>
                  <span className={`mt-1 text-[11px] text-center ${feito ? "font-extrabold text-[#2B1A10]" : "text-gray-400"}`}>{p.nome}</span>
                </li>
              );
            })}
          </ol>

          <div className="mt-3.5 grid gap-2">
            {meu && order.payment_method === "wipay" && !order.payment_verified && (
              <button onClick={() => pagar.mutate()} disabled={pagar.isPending} className={`${botao} bg-[#F97316] text-white`}>
                {pagar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />} Pagar agora (teste)
              </button>
            )}
            {meu && order.payment_method === "gpay" && !order.payment_verified && order.status !== "cancelled" && (
              <Link to={`/pagamento/gpay?pedido=${order.id}`} className={`${botao} bg-[#F97316] text-white`}>
                <CreditCard className="w-4 h-4" /> Pagar com G-Pay
              </Link>
            )}
            {meu && (order.status === "confirmed" || order.status === "shipped") && (
              <button onClick={() => confirmar.mutate()} disabled={confirmar.isPending} className={`${botao} bg-[#158A4A] text-white`}>
                {confirmar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Já recebi o meu pedido
              </button>
            )}
            {meu && order.status === "delivered" && (
              <Link to={`/reportar-problema?tipo=devolucao&ref=${encodeURIComponent(numero)}`} className={`${botao} border border-[#E5DACB] text-[#3D1C08]`}>
                <RotateCcw className="w-4 h-4" /> Pedir devolução (até 3 dias)
              </Link>
            )}
            {meu && order.status === "pending" && (aCancelar ? (
              <div className="rounded-[6px] bg-[#FFF3F3] border border-[#F5CFD2] p-3">
                <p className="text-[13.5px] font-bold text-[#A5121F]">Cancelar este pedido?</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button onClick={() => setACancelar(false)} className={`${botao} border border-[#E5DACB] bg-white text-[#3D1C08]`}>Manter</button>
                  <button onClick={() => cancelar.mutate()} disabled={cancelar.isPending} className={`${botao} bg-[#C81E2C] text-white`}>
                    {cancelar.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Sim, cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => setACancelar(true)} className={`${botao} border border-[#F5CFD2] text-[#A5121F]`}>Cancelar pedido</button>
            ))}
          </div>
        </section>
      )}

      {order.payment_rejection_reason && (
        <p className="mt-2.5 rounded-[6px] bg-[#FFF3F3] border border-[#F5CFD2] p-3.5 text-[13.5px] text-[#A5121F]">
          <b>Comprovativo recusado:</b> {order.payment_rejection_reason}
        </p>
      )}

      <Bloco titulo={`Produtos (${itens.length})`}>
        <div className="divide-y divide-[#F0E8DD]">
          {itens.map((i) => {
            const titulo = semExemplo(capas[i.product_id]?.title || i.title || i.product_title || "Produto");
            const preco = Number(i.price ?? i.unit_price ?? 0);
            return (
              <div key={i.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link to={i.product_id ? `/produto/${i.product_id}` : "#"} className="flex gap-3">
                  <span className="w-[72px] h-[72px] flex-shrink-0 rounded-[8px] border border-[#F0E8DD] overflow-hidden">
                    <img src={capas[i.product_id]?.url || i.image_url || "/placeholder.svg"} alt="" className="w-full h-full object-contain" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] leading-snug text-[#0053E2] line-clamp-2">{titulo}</span>
                    {i.variant_info && <span className="block text-[11.5px] text-gray-500">{i.variant_info}</span>}
                    <span className="mt-1 flex items-baseline justify-between">
                      <span className="text-[12px] text-gray-500">{Number(i.quantity)} × {kz(preco)}</span>
                      <span className="text-[15px] font-extrabold text-[#14100c]">{kz(preco * Number(i.quantity))}</span>
                    </span>
                  </span>
                </Link>
                {order.status === "delivered" && i.product_id && (
                  <Link to={`/produto/${i.product_id}#avaliacoes`} className="mt-1.5 ml-[84px] inline-flex items-center gap-1 text-[12.5px] font-extrabold text-[#0053E2]">
                    <Star className="w-3.5 h-3.5 text-[#F5A623] fill-[#F5A623]" /> Avaliar
                  </Link>
                )}
              </div>
            );
          })}
        </div>
        <button onClick={() => repetir.mutate(itens)} disabled={repetir.isPending || !itens.length} className={`${botao} w-full mt-3 bg-[#F97316] text-white`}>
          {repetir.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCw className="w-4 h-4" />} Comprar de novo
        </button>
      </Bloco>

      {rasto.length > 0 && (
        <Bloco titulo="Histórico">
          <ol>
            {[...rasto].reverse().map((t, i) => (
              <li key={t.id} className="relative flex gap-3 pb-3 last:pb-0">
                {i < rasto.length - 1 && <span aria-hidden className="absolute left-[5px] top-3 bottom-0 w-0.5 bg-[#EDE6DC]" />}
                <span className="relative z-10 mt-1 w-3 h-3 flex-shrink-0 rounded-full" style={{ background: i === 0 ? "#F97316" : "#D9CEBF" }} />
                <span>
                  <span className="block text-[13px] font-extrabold text-[#2B1A10]">{estado(t.status).nome}</span>
                  {(t.note || t.description) && <span className="block text-[12.5px] text-[#5b5047]">{t.note || t.description}</span>}
                  <span className="block text-[11px] text-gray-400">{quando(t.created_at)}</span>
                </span>
              </li>
            ))}
          </ol>
        </Bloco>
      )}

      <div className="grid gap-x-2.5 md:grid-cols-2">
        <Bloco titulo="Entrega">
          <p className="flex gap-2 text-[13.5px] leading-snug text-[#3f362e]"><MapPin className="w-4 h-4 flex-shrink-0 text-[#E8531F]" />
            <span>{order.shipping_name && <b className="block">{order.shipping_name} · {order.shipping_phone}</b>}{morada || "Sem morada registada"}</span>
          </p>
        </Bloco>
        <Bloco titulo="Pagamento">
          <p className="flex gap-2 text-[13.5px] text-[#3f362e]"><CreditCard className="w-4 h-4 flex-shrink-0 text-[#E8531F]" />{PAGAMENTO[order.payment_method] || order.payment_method || "Por definir"}</p>
          <dl className="mt-2 space-y-1 text-[13px]">
            <div className="flex justify-between"><dt className="text-gray-500">Produtos</dt><dd>{kz(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Frete</dt><dd>{frete ? kz(frete) : "Grátis"}</dd></div>
            {desconto > 0 && <div className="flex justify-between text-[#158A4A]"><dt>Desconto</dt><dd>- {kz(desconto)}</dd></div>}
            <div className="flex justify-between pt-1.5 border-t border-[#F0E8DD] text-[16px] font-extrabold text-[#14100c]"><dt>Total</dt><dd>{kz(total || subtotal + frete - desconto)}</dd></div>
          </dl>
        </Bloco>
      </div>

      <a href={`${CONTACTOS.whatsappLink}?text=${encodeURIComponent(`Olá, preciso de ajuda com o pedido ${numero}.`)}`} target="_blank" rel="noopener noreferrer"
        className={`${botao} mt-2.5 w-full border border-[#CDEBD9] bg-[#F0FAF4] text-[#0F5C34]`}>
        <MessageCircle className="w-4 h-4" /> Ajuda com este pedido
      </a>
    </Conta>
  );
};

export default PedidoDetalhe;
