import { Camera, Check, Clock, PackageCheck, RotateCcw, Search, X } from "lucide-react";
import { Botao, Caixa, Pagina, Passos, Titulo } from "@/components/info/Kit";

const Devolucoes = () => (
  <Pagina titulo="Devoluções" resumo="Se vier com defeito ou for diferente do que pediste, trocamos." Icone={RotateCcw}
    extra={<p className="inline-flex items-baseline gap-2 rounded-[12px] bg-white px-4 py-2 text-[#2B1A10]"><span className="text-[30px] font-extrabold text-[#E8531F]">3 dias</span><span className="text-[12.5px] font-bold">depois de receberes</span></p>}>

    <Titulo>Aceitamos ou não?</Titulo>
    <div className="grid gap-2 sm:grid-cols-2">
      {[
        { sim: true, titulo: "Aceitamos", itens: ["Defeito de fabrico", "Chegou danificado", "Produto diferente do encomendado"] },
        { sim: false, titulo: "Não aceitamos", itens: ["Mudança de ideias", "Dano causado depois de receberes", "Pedido feito após os 3 dias"] },
      ].map((g) => (
        <Caixa key={g.titulo} className={g.sim ? "!bg-[#F0FAF4] !border-[#CDEBD9]" : "!bg-[#FFF3F3] !border-[#F5CFD2]"}>
          <p className={`text-[15px] font-extrabold ${g.sim ? "text-[#0F5C34]" : "text-[#A5121F]"}`}>{g.titulo}</p>
          <ul className="mt-2 space-y-1.5">
            {g.itens.map((i) => (
              <li key={i} className="flex gap-2 text-[13.5px] text-[#2B1A10]">
                {g.sim ? <Check className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#158A4A]" /> : <X className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#C81E2C]" />}{i}
              </li>
            ))}
          </ul>
        </Caixa>
      ))}
    </div>

    <Titulo>Como pedir</Titulo>
    <Passos itens={[
      { Icone: Clock, titulo: "Abre o pedido em 3 dias", texto: "Vai ao pedido entregue e toca em «Pedir devolução».", para: "/pedidos", accao: "Os meus pedidos" },
      { Icone: Camera, titulo: "Mostra o problema", texto: "Fotos e, se puderes, um vídeo curto. Manda-os pelo WhatsApp com o número do pedido." },
      { Icone: Search, titulo: "Analisamos", texto: "A equipa confirma se o caso cumpre as condições." },
      { Icone: PackageCheck, titulo: "Recebes a troca", texto: "Trocamos por outro igual. Não fazemos reembolso em dinheiro. O frete da troca é pago pelo vendedor." },
    ]} />
    <div className="mt-4 flex flex-wrap gap-2">
      <Botao para="/reportar-problema?tipo=devolucao">Pedir uma devolução</Botao>
      <Botao para="/termos-uso" claro>Ler os termos</Botao>
    </div>
  </Pagina>
);

export default Devolucoes;
