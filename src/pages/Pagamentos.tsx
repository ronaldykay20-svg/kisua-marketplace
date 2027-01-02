import { Link } from "react-router-dom";
import { ChevronRight, CreditCard, Landmark, Receipt, ShieldCheck, Ticket, Wallet } from "lucide-react";
import { useOrders } from "@/hooks/useSupabaseData";
import { kz } from "@/components/home/dados";
import { Conta, Esqueleto, Vazio } from "@/components/conta/Conta";

// O que já pagaste e o que falta. Não se guardam cartões: o site não cobra
// por cartão.
const situacao = (o: any) => {
  if (o.status === "cancelled") return { nome: "Cancelado", cor: "#6b6258", fundo: "#F1EDE8" };
  if (o.payment_rejection_reason) return { nome: "Recusado", cor: "#A5121F", fundo: "#FDECEC" };
  if (o.payment_verified || o.status === "delivered") return { nome: "Pago", cor: "#0F5C34", fundo: "#E2F4E9" };
  if (o.payment_method === "cash_on_delivery") return { nome: "Paga na entrega", cor: "#0B45B5", fundo: "#E6EEFF" };
  if (o.payment_proof_url) return { nome: "Em verificação", cor: "#B45309", fundo: "#FEF3C7" };
  return { nome: "Por pagar", cor: "#B45309", fundo: "#FEF3C7" };
};

const METODOS = [
  { Icone: Landmark, nome: "Transferência bancária", texto: "Envias o comprovativo ao finalizar." },
  { Icone: Wallet, nome: "Na entrega", texto: "Em dinheiro, se o vendedor permitir." },
];

const Pagamentos = () => {
  const { data: orders = [], isLoading } = useOrders();
  const porPagar = orders.filter((o: any) => o.status !== "cancelled" && !o.payment_verified && o.status !== "delivered")
    .reduce((s: number, o: any) => s + Number(o.total || 0), 0);

  return (
    <Conta titulo="Pagamentos" subtitulo="Como pagar e o que já pagaste." convite={{ Icone: CreditCard, texto: "Entra para veres os teus pagamentos." }}>
      <div className="grid gap-2 sm:grid-cols-2">
        {METODOS.map(({ Icone, nome, texto }) => (
          <Link key={nome} to="/formas-pagamento" className="flex items-center gap-3 rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
            <span className="w-11 h-11 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-5 h-5" /></span>
            <span className="flex-1"><span className="block text-[14px] font-extrabold text-[#2B1A10]">{nome}</span><span className="block text-[12px] text-gray-500">{texto}</span></span>
            <ChevronRight className="w-4 h-4 text-[#0053E2]" />
          </Link>
        ))}
      </div>
      <Link to="/cupoes" className="mt-2 flex items-center gap-3 rounded-[6px] border border-dashed border-[#F97316] bg-[#FFF8F1] p-3.5">
        <Ticket className="w-6 h-6 text-[#E8531F]" />
        <span className="flex-1 text-[13.5px] font-bold text-[#2B1A10]">Os meus cupões</span>
        <ChevronRight className="w-4 h-4 text-[#0053E2]" />
      </Link>

      <h2 className="mt-5 mb-2 text-[17px] font-extrabold text-[#2B1A10]">Histórico</h2>
      {porPagar > 0 && <p className="mb-2 text-[13px] text-[#5b5047]">Em pedidos ainda por entregar: <b className="text-[#14100c]">{kz(porPagar)}</b></p>}
      {isLoading ? <Esqueleto linhas={2} /> : !orders.length ? (
        <Vazio Icone={Receipt} titulo="Ainda sem pagamentos" texto="Cada compra aparece aqui com o estado do pagamento." />
      ) : (
        <div className="rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD]">
          {orders.map((o: any) => {
            const s = situacao(o);
            return (
              <Link key={o.id} to={`/pedido/${o.id}`} className="flex items-center gap-3 p-3.5">
                <Receipt className="w-5 h-5 flex-shrink-0 text-[#8a6a4a]" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[13.5px] font-extrabold text-[#2B1A10] truncate">{o.order_number || o.id.slice(0, 8)}</span>
                  <span className="block text-[11.5px] text-gray-500">{new Date(o.created_at).toLocaleDateString("pt-PT")} · {o.payment_method === "bank_transfer" ? "Transferência" : o.payment_method === "wipay" ? "Multicaixa Express" : o.payment_method === "gpay" ? "G-Pay" : "Na entrega"}</span>
                </span>
                <span className="text-right">
                  <span className="block text-[14px] font-extrabold text-[#14100c]">{kz(Number(o.total || 0))}</span>
                  <span className="inline-block px-2 py-0.5 rounded-[4px] text-[10.5px] font-extrabold" style={{ color: s.cor, background: s.fundo }}>{s.nome}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
      <p className="mt-3 flex gap-2 text-[12.5px] text-gray-500"><ShieldCheck className="w-4 h-4 flex-shrink-0 text-[#158A4A]" /> O Zangu não guarda dados de cartões.</p>
    </Conta>
  );
};

export default Pagamentos;
