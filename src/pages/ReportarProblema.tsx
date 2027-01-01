import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, CreditCard, Flag, Loader2, MessageCircle, Package, RotateCcw, ShieldCheck, Store, Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Botao, Caixa, Pagina, Titulo } from "@/components/info/Kit";
import { CONTACTOS } from "@/lib/contactos";
import { eContaTelefone } from "@/lib/telefone";

const TIPOS = [
  { value: "pedido", nome: "Pedido", Icone: Package },
  { value: "pagamento", nome: "Pagamento", Icone: CreditCard },
  { value: "entrega", nome: "Entrega", Icone: Truck },
  { value: "devolucao", nome: "Devolução", Icone: RotateCcw },
  { value: "vendedor", nome: "Vendedor", Icone: Store },
  { value: "conta", nome: "Conta", Icone: ShieldCheck },
  { value: "outro", nome: "Outro", Icone: MessageCircle },
];
const MAX = 500;
const campo = "w-full px-3 rounded-[12px] border border-[#E5DACB] bg-white text-[16px] md:text-[14px] text-[#2B1A10] focus:outline-none focus:border-[#F97316]";

const ReportarProblema = () => {
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const [tipo, setTipo] = useState(TIPOS.some((t) => t.value === sp.get("tipo")) ? sp.get("tipo")! : "");
  const [referencia, setReferencia] = useState(sp.get("ref") || "");
  const prefixo = sp.get("loja") ? `Sobre a loja ${sp.get("loja")}: ` : "";
  const [descricao, setDescricao] = useState(prefixo);
  const [contacto, setContacto] = useState(user?.email && !eContaTelefone(user.email) ? user.email : "");
  const [estado, setEstado] = useState<"escrever" | "enviar" | "enviado" | "falhou">("escrever");

  const falta = !tipo ? "Escolhe o assunto." : descricao.replace(prefixo, "").trim().length < 10 ? "Conta-nos um pouco mais (pelo menos 10 letras)." : "";
  const resumo = `Problema (${TIPOS.find((t) => t.value === tipo)?.nome || "geral"})${referencia ? ` no pedido ${referencia}` : ""}: ${descricao.trim()}`;
  const whatsapp = `${CONTACTOS.whatsappLink}?text=${encodeURIComponent(resumo)}`;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (falta || estado === "enviar") return;
    setEstado("enviar");
    const { error } = await (supabase as any).from("support_tickets").insert({
      tipo, descricao: descricao.trim(), referencia: referencia.trim() || null,
      email: contacto.trim() || null, criado_em: new Date().toISOString(),
    });
    setEstado(error ? "falhou" : "enviado");
    if (!error) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Pagina titulo="Reportar um problema" resumo="Diz-nos o que aconteceu. Respondemos em até 48 horas úteis." Icone={Flag} semContactos={estado === "enviado"}>
      {estado === "enviado" ? (
        <Caixa className="mt-4 text-center !py-8">
          <CheckCircle2 className="w-14 h-14 mx-auto text-[#158A4A]" />
          <p className="mt-2 text-[19px] font-extrabold text-[#2B1A10]">Recebemos o teu relato</p>
          <p className="mt-1 text-[13.5px] text-gray-500">{contacto.trim() ? `Respondemos para ${contacto.trim()} em até 48 horas úteis.` : "Não deixaste contacto: manda-nos também pelo WhatsApp para podermos responder."}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 h-11 px-5 rounded-full bg-[#158A4A] text-white text-[14px] font-extrabold"><MessageCircle className="w-4 h-4" /> Enviar também no WhatsApp</a>
            <Botao para="/pedidos" claro>Os meus pedidos</Botao>
            <Botao para="/" claro>Início</Botao>
          </div>
        </Caixa>
      ) : (
        <form onSubmit={enviar} noValidate>
          <Titulo>Qual é o assunto?</Titulo>
          <div role="radiogroup" aria-label="Assunto" className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {TIPOS.map(({ value, nome, Icone }) => (
              <button type="button" role="radio" aria-checked={tipo === value} key={value} onClick={() => setTipo(value)}
                className={`flex flex-col items-center gap-1 rounded-[12px] border py-3 text-[12.5px] font-bold active:scale-95 transition ${tipo === value ? "border-[#F97316] bg-[#FFF1E6] text-[#B4530A]" : "border-[#E5DACB] bg-white text-[#3D1C08]"}`}>
                <Icone className="w-5 h-5" /> {nome}
              </button>
            ))}
          </div>

          <Titulo>O que aconteceu?</Titulo>
          <Caixa className="space-y-3">
            <label className="block">
              <span className="text-[12.5px] font-bold text-[#5b5047]">Descrição</span>
              <textarea value={descricao} onChange={(e) => setDescricao(e.target.value.slice(0, MAX))} rows={5} placeholder="Escreve com o máximo de detalhe que conseguires." className={`${campo} py-2.5 resize-none`} />
              <span className="block text-right text-[11.5px] text-gray-400 tabular-nums">{descricao.length}/{MAX}</span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[12.5px] font-bold text-[#5b5047]">Número do pedido (se houver)</span>
                <input value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Ex.: ZG-270101-1A2B3" className={`${campo} h-12`} />
              </label>
              <label className="block">
                <span className="text-[12.5px] font-bold text-[#5b5047]">Email ou telemóvel para a resposta</span>
                <input value={contacto} onChange={(e) => setContacto(e.target.value)} placeholder="Para te respondermos" className={`${campo} h-12`} />
              </label>
            </div>
          </Caixa>

          {estado === "falhou" && (
            <p role="alert" className="mt-3 rounded-[12px] bg-[#FFF3F3] border border-[#F5CFD2] p-3 text-[13.5px] text-[#A5121F]">
              Não conseguimos guardar o teu relato. Tenta de novo ou <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="font-extrabold underline">envia pelo WhatsApp</a>.
            </p>
          )}
          <button type="submit" disabled={!!falta || estado === "enviar"} className="mt-3 w-full h-12 rounded-full bg-[#F97316] text-white text-[15px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-50">
            {estado === "enviar" && <Loader2 className="w-4 h-4 animate-spin" />} {estado === "enviar" ? "A enviar…" : "Enviar"}
          </button>
          {falta && <p className="mt-1.5 text-center text-[12.5px] text-gray-500">{falta}</p>}
        </form>
      )}
    </Pagina>
  );
};

export default ReportarProblema;
