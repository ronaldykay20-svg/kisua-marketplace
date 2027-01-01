import { Link } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import { Diretorio } from "@/components/lojas/Diretorio";

const LojasVerificadas = () => (
  <Diretorio titulo="Lojas verificadas" resumo="A equipa do Zangu confirmou quem são." Icone={BadgeCheck} tipos
    filtro={(l) => l.verificada} vazio="Ainda não há lojas verificadas"
    rodape={
      <div className="mt-4 rounded-[14px] border border-[#EFE7DC] bg-white p-4">
        <p className="flex items-center gap-1.5 text-[15px] font-extrabold text-[#2B1A10]"><BadgeCheck className="w-5 h-5 text-[#0053E2]" /> O que é o selo</p>
        <p className="mt-1 text-[13.5px] leading-relaxed text-[#5b5047]">Mostra que a loja foi confirmada pela equipa. Quem tem o selo paga comissões reduzidas.</p>
        <p className="mt-2 flex flex-wrap gap-x-4 text-[13px] font-extrabold text-[#0053E2]">
          <Link to="/comissoes">Ver comissões</Link><Link to="/painel-vendedor">Pedir verificação</Link>
        </p>
      </div>
    } />
);

export default LojasVerificadas;
