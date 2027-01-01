import { useState } from "react";
import { CalendarClock, Check, Percent, ShieldCheck } from "lucide-react";
import { Botao, Caixa, Pagina, Perguntas, Titulo } from "@/components/info/Kit";
import { kz } from "@/components/home/dados";

const INCLUIDO = ["Acesso à plataforma Zangu", "Página de loja personalizada", "Painel de gestão de vendas", "Processamento de pagamentos", "Apoio ao vendedor", "Visibilidade em pesquisas e categorias"];
const MIN = 5, MAX = 15;

const Comissoes = () => {
  const [texto, setTexto] = useState("25000");
  const [taxa, setTaxa] = useState(10);
  const preco = Number(texto.replace(/\D/g, "")) || 0;
  const comissao = Math.round((preco * taxa) / 100);

  return (
    <Pagina titulo="Comissões" resumo="Publicar é grátis. Só pagas quando vendes." Icone={Percent}
      extra={<p className="inline-flex items-baseline gap-2 rounded-[12px] bg-white px-4 py-2 text-[#2B1A10]"><span className="text-[28px] font-extrabold text-[#E8531F]">{MIN}% a {MAX}%</span><span className="text-[12.5px] font-bold">por venda, sem mensalidade</span></p>}>

      <Titulo>Quanto vou receber?</Titulo>
      <Caixa>
        <label className="block">
          <span className="text-[12.5px] font-bold text-[#5b5047]">Preço de venda (Kz)</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value.replace(/\D/g, "").slice(0, 9))} inputMode="numeric"
            className="w-full h-12 px-3 rounded-[12px] border border-[#E5DACB] bg-white text-[20px] font-extrabold text-[#2B1A10] focus:outline-none focus:border-[#F97316]" />
        </label>
        <label className="mt-3 block">
          <span className="flex justify-between text-[12.5px] font-bold text-[#5b5047]"><span>Comissão</span><span className="text-[#E8531F]">{taxa}%</span></span>
          <input type="range" min={MIN} max={MAX} value={taxa} onChange={(e) => setTaxa(Number(e.target.value))} className="w-full h-10 accent-[#F97316]" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[12px] bg-[#F6F2EC] p-3"><p className="text-[12px] font-bold text-gray-500">Comissão</p><p className="text-[19px] font-extrabold text-[#2B1A10]">{kz(comissao)}</p></div>
          <div className="rounded-[12px] bg-[#E2F4E9] p-3"><p className="text-[12px] font-bold text-[#0F5C34]">Recebes</p><p className="text-[19px] font-extrabold text-[#0F5C34]">{kz(preco - comissao)}</p></div>
        </div>
        <p className="mt-2 text-[12px] text-gray-500">Simulação. A percentagem da tua loja está no painel do vendedor.</p>
      </Caixa>

      <Titulo>O que está incluído</Titulo>
      <Caixa>
        <ul className="grid gap-2 sm:grid-cols-2">
          {INCLUIDO.map((i) => <li key={i} className="flex gap-2 text-[13.5px] text-[#2B1A10]"><Check className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#158A4A]" />{i}</li>)}
        </ul>
      </Caixa>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Caixa className="flex gap-3">
          <CalendarClock className="w-6 h-6 flex-shrink-0 text-[#E8531F]" />
          <p className="text-[13.5px] leading-snug text-[#3f362e]"><b className="block text-[#2B1A10]">Quando recebo?</b>No máximo uma semana. Os fechos são normalmente ao sábado.</p>
        </Caixa>
        <Caixa className="flex gap-3">
          <ShieldCheck className="w-6 h-6 flex-shrink-0 text-[#158A4A]" />
          <p className="text-[13.5px] leading-snug text-[#3f362e]"><b className="block text-[#2B1A10]">Loja verificada</b>Tem custos reduzidos e algumas facilidades. Pede a verificação no painel.</p>
        </Caixa>
      </div>

      <Titulo>Dúvidas comuns</Titulo>
      <Perguntas itens={[
        { p: "Quando é cobrada a comissão?", r: "É descontada do valor da venda no momento do pagamento. Se não vendes, não pagas nada." },
        { p: "Vale para dropshippers?", r: "Sim. Vendedores, empresas e dropshippers pagam comissão sobre as vendas concluídas." },
        { p: "A percentagem pode mudar?", r: "Qualquer alteração é avisada com pelo menos 30 dias de antecedência." },
      ]} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Botao para="/vender">Começar a vender</Botao>
        <Botao para="/painel-vendedor" claro>Painel do vendedor</Botao>
      </div>
    </Pagina>
  );
};

export default Comissoes;
