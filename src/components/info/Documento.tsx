import { useState } from "react";
import { List, type LucideIcon } from "lucide-react";
import { Botao, Caixa, Pagina } from "@/components/info/Kit";

// Termos e privacidade: um índice que salta para cada ponto e o texto em
// blocos fáceis de ler.
const Documento = ({ titulo, resumo, Icone, secoes, outro }: {
  titulo: string; resumo: string; Icone: LucideIcon;
  secoes: { titulo: string; texto: string }[]; outro: { para: string; nome: string };
}) => {
  const [indice, setIndice] = useState(false);
  const ir = (i: number) => {
    setIndice(false);
    document.getElementById(`ponto-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <Pagina titulo={titulo} resumo={resumo} Icone={Icone}>
      <Caixa className="mt-4 !p-0">
        <button onClick={() => setIndice(!indice)} aria-expanded={indice} className="w-full h-12 px-4 flex items-center gap-2 text-[14px] font-extrabold text-[#2B1A10]">
          <List className="w-4 h-4 text-[#E8531F]" /> Índice
          <span className="ml-auto text-[12px] font-bold text-[#0053E2]">{indice ? "Fechar" : `Ver os ${secoes.length} pontos`}</span>
        </button>
        {indice && (
          <ul className="border-t border-[#F0E8DD] py-1 sm:grid sm:grid-cols-2">
            {secoes.map((s, i) => (
              <li key={s.titulo}><button onClick={() => ir(i)} className="w-full min-h-[40px] px-4 text-left text-[13.5px] text-[#0053E2]">{s.titulo}</button></li>
            ))}
          </ul>
        )}
      </Caixa>
      <div className="mt-3 space-y-2.5">
        {secoes.map((s, i) => (
          <section key={s.titulo} id={`ponto-${i}`} className="scroll-mt-28 rounded-[6px] border border-[#EFE7DC] bg-white p-3.5 md:p-5">
            <h2 className="text-[15px] md:text-[17px] font-extrabold text-[#2B1A10]">{s.titulo}</h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#3f362e]">{s.texto}</p>
          </section>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Botao para={outro.para} claro>{outro.nome}</Botao>
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="h-11 px-5 rounded-[4px] border border-[#E5DACB] text-[14px] font-extrabold text-[#3D1C08]">Voltar ao topo</button>
      </div>
    </Pagina>
  );
};

export default Documento;
