import { Check } from "lucide-react";
import { kz } from "./comum";

// As parcelas do preço, uma a uma, para ninguém se sentir enganado.
const Contas = ({ v, usdTexto, comissaoPct, alfandegaPct, rotuloTotal }: {
  v: { produto: number; envio: number; alfandega: number; comissao: number; entrega: number; total: number };
  usdTexto: string; comissaoPct: number; alfandegaPct: number; rotuloTotal: string;
}) => (
  <dl className="text-[13.5px]">
    {[
      [`Produto (${usdTexto})`, v.produto],
      ["Envio até Angola", v.envio],
      [`Alfândega (${Number(alfandegaPct)}%)`, v.alfandega],
      [`Serviço Zangu (${Number(comissaoPct)}%)`, v.comissao],
      ["Entrega em tua casa", v.entrega],
    ].map(([nome, valor]) => (
      <div key={nome as string} className="flex items-baseline justify-between gap-3 border-b border-[#F0E8DD] py-1.5">
        <dt className="text-[#6b5b4d]">{nome}</dt>
        <dd className="flex-shrink-0 font-semibold tabular-nums text-[#14100c]">
          {Number(valor) === 0 ? <span className="inline-flex items-center gap-1 text-[#158A4A]"><Check className="h-3.5 w-3.5" /> Grátis</span> : kz(valor as number)}
        </dd>
      </div>
    ))}
    <div className="flex items-baseline justify-between gap-3 pt-2.5">
      <dt className="text-[14px] font-extrabold text-[#14100c]">{rotuloTotal}</dt>
      <dd className="text-[22px] font-extrabold tabular-nums text-[#14100c]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{kz(v.total)}</dd>
    </div>
  </dl>
);

export default Contas;
