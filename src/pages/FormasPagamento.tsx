import { Check, CreditCard, Landmark, ShieldCheck, Smartphone, Ticket, Wallet } from "lucide-react";
import { Botao, Caixa, Pagina, Titulo } from "@/components/info/Kit";

const METODOS = [
  {
    Icone: Landmark, titulo: "Transferência bancária", texto: "Transferes e envias o comprovativo.", disponivel: true,
    passos: ["Ao finalizar, escolhe «Transferência bancária».", "Transfere o total para a conta indicada nesse ecrã.", "Anexa o comprovativo (foto ou PDF) e confirma.", "O pedido avança quando o pagamento for confirmado."],
  },
  {
    Icone: Wallet, titulo: "Pagamento na entrega", texto: "Em dinheiro, ao receberes.", disponivel: true,
    passos: ["Só aparece quando todos os vendedores do pedido o permitem.", "Paga em Kwanzas ao entregador.", "Leva o valor certo: nem sempre há troco."],
  },
  {
    Icone: Smartphone, titulo: "Multicaixa Express", texto: "Ainda não está disponível no site.", disponivel: false,
    passos: ["Por agora usa a transferência ou o pagamento na entrega."],
  },
];

const FormasPagamento = () => {
  return (
    <Pagina titulo="Formas de pagamento" resumo="Escolhes ao finalizar a compra, já com o total e o frete à vista." Icone={CreditCard}>
      <Titulo>Como pagar</Titulo>
      <div className="grid gap-2 md:grid-cols-3">
        {METODOS.map(({ Icone, titulo, texto, disponivel, passos }) => (
          <Caixa key={titulo} className={disponivel ? "" : "opacity-70"}>
            <div className="flex items-center justify-between gap-2">
              <span className="w-11 h-11 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-5 h-5" /></span>
              <span className={`px-2.5 py-1 rounded-[4px] text-[11px] font-extrabold ${disponivel ? "bg-[#E2F4E9] text-[#0F5C34]" : "bg-[#F1EDE8] text-[#5b5047]"}`}>{disponivel ? "Disponível" : "Em falta"}</span>
            </div>
            <p className="mt-2.5 text-[15px] font-extrabold text-[#2B1A10]">{titulo}</p>
            <p className="text-[13px] text-gray-500">{texto}</p>
            <ul className="mt-2.5 space-y-1.5">
              {passos.map((p) => (
                <li key={p} className="flex gap-2 text-[13px] leading-snug text-[#3f362e]"><Check className="w-4 h-4 flex-shrink-0 text-[#158A4A]" />{p}</li>
              ))}
            </ul>
          </Caixa>
        ))}
      </div>

      <Titulo>Cupões</Titulo>
      <Caixa className="flex flex-wrap items-center gap-3 !bg-[#FFF8F1] !border-[#F6D3B5]">
        <Ticket className="w-8 h-8 text-[#E8531F]" />
        <p className="flex-1 min-w-[200px] text-[13.5px] leading-snug text-[#3f362e]">Apanha um cupão e o desconto entra ao finalizar a compra.</p>
        <Botao para="/cupoes">Ver cupões</Botao>
      </Caixa>

      <Titulo>Segurança</Titulo>
      <Caixa className="flex gap-3">
        <ShieldCheck className="w-6 h-6 flex-shrink-0 text-[#158A4A]" />
        <p className="text-[13.5px] leading-relaxed text-[#3f362e]">O valor só é libertado ao vendedor depois de confirmada a receção do pedido. Nunca pagues a um vendedor por fora do Zangu.</p>
      </Caixa>
      <div className="mt-4 flex flex-wrap gap-2">
        <Botao para="/carrinho">Ir para o carrinho</Botao>
        <Botao para="/entrega-frete" claro>Ver o frete</Botao>
      </div>
    </Pagina>
  );
};

export default FormasPagamento;
