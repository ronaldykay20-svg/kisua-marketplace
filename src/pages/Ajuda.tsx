import { useState } from "react";
import { Link } from "react-router-dom";
import { CircleHelp, CreditCard, Gavel, Package, RotateCcw, Search, ShieldCheck, Store, Truck, X } from "lucide-react";
import { Caixa, Pagina, Perguntas, Titulo } from "@/components/info/Kit";

const TEMAS = [
  { Icone: Package, titulo: "Os meus pedidos", texto: "Ver o estado, cancelar, confirmar", para: "/pedidos" },
  { Icone: Truck, titulo: "Entrega", texto: "Prazos e preço por município", para: "/entrega-frete" },
  { Icone: CreditCard, titulo: "Pagamento", texto: "Como pagar e cupões", para: "/formas-pagamento" },
  { Icone: RotateCcw, titulo: "Devoluções", texto: "Quando e como pedir", para: "/devolucoes" },
  { Icone: ShieldCheck, titulo: "Segurança da conta", texto: "Palavra-passe e acesso", para: "/seguranca" },
  { Icone: Store, titulo: "Vender no Zangu", texto: "Abrir loja e comissões", para: "/comissoes" },
  { Icone: Gavel, titulo: "Leilões", texto: "Licitar e comprovativo", para: "/leilao" },
  { Icone: CircleHelp, titulo: "Reportar problema", texto: "Conta-nos o que aconteceu", para: "/reportar-problema" },
];

const PERGUNTAS = [
  { p: "Como acompanho o meu pedido?", r: <>Abre <Link to="/pedidos" className="font-bold text-[#0053E2]">Os meus pedidos</Link> e toca no pedido. Vês cada passo: recebido, confirmado, a caminho e entregue. Também recebes um aviso nas notificações.</> },
  { p: "Posso cancelar um pedido?", r: "Sim, enquanto o pedido ainda não foi confirmado: abre o pedido e toca em «Cancelar pedido». Depois de confirmado, fala connosco." },
  { p: "Como confirmo que recebi?", r: "No detalhe do pedido, quando ele está confirmado ou a caminho, aparece o botão «Confirmar receção». Só depois podes avaliar o produto." },
  { p: "Qual é o prazo para devolver?", r: <>3 dias depois de receberes o produto, se vier com defeito ou for diferente do que pediste. Vê as <Link to="/devolucoes" className="font-bold text-[#0053E2]">condições de devolução</Link>.</> },
  { p: "Como posso pagar?", r: "Por transferência bancária (envias o comprovativo ao finalizar) ou em dinheiro na entrega, quando o vendedor permite. O Multicaixa Express ainda não está disponível no site." },
  { p: "Como uso um cupão?", r: <>Ao finalizar a compra escreve o código no campo do cupão. Os cupões activos estão em <Link to="/cupoes" className="font-bold text-[#0053E2]">Cupões</Link>.</> },
  { p: "Como mudo o endereço de entrega?", r: <>Os endereços guardados estão em <Link to="/enderecos" className="font-bold text-[#0053E2]">Os meus endereços</Link>. Num pedido já feito, fala connosco.</> },
  { p: "Como falo com um vendedor?", r: "Na página da loja ou do vendedor encontras os contactos que essa loja disponibiliza." },
  { p: "Como começo a vender?", r: <>Toca em <Link to="/vender" className="font-bold text-[#0053E2]">Vender</Link> e preenche o pedido. A equipa analisa antes de a tua loja aparecer.</> },
];

const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const texto = (n: React.ReactNode): string => {
  if (typeof n === "string") return n;
  if (Array.isArray(n)) return n.map(texto).join("");
  return n && typeof n === "object" && "props" in n ? texto((n as any).props.children) : "";
};

const Ajuda = () => {
  const [procura, setProcura] = useState("");
  const q = simples(procura.trim());
  const temas = TEMAS.filter((t) => !q || simples(`${t.titulo} ${t.texto}`).includes(q));
  const perguntas = PERGUNTAS.filter((f) => !q || simples(`${f.p} ${texto(f.r)}`).includes(q));

  return (
    <Pagina titulo="Como podemos ajudar?" resumo="Procura a tua dúvida ou escolhe um tema." Icone={CircleHelp}
      extra={
        <label className="flex items-center gap-2 h-12 px-4 rounded-[4px] bg-white text-[#2B1A10]">
          <Search className="w-4 h-4 flex-shrink-0 text-[#8a6a4a]" />
          <span className="sr-only">Procurar na ajuda</span>
          <input value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="Ex.: devolução, pagamento" enterKeyHint="search"
            className="flex-1 min-w-0 bg-transparent text-[16px] focus:outline-none" />
          {procura && <button onClick={() => setProcura("")} aria-label="Limpar" className="w-8 h-8 -mr-2 flex items-center justify-center"><X className="w-4 h-4" /></button>}
        </label>
      }>

      {temas.length > 0 && (
        <>
          <Titulo>Temas</Titulo>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
            {temas.map(({ Icone, titulo, texto: t, para }) => (
              <Link key={para} to={para} className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5 active:bg-[#FFF8F1] md:hover:border-[#F97316]">
                <span className="w-10 h-10 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-5 h-5" /></span>
                <p className="mt-2 text-[14px] font-extrabold leading-tight text-[#2B1A10]">{titulo}</p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-gray-500">{t}</p>
              </Link>
            ))}
          </div>
        </>
      )}

      <Titulo>Perguntas frequentes</Titulo>
      {perguntas.length ? <Perguntas itens={perguntas} /> : (
        <Caixa>
          <p className="text-[14px] text-[#2B1A10]">Não encontrámos nada para «{procura}».</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button onClick={() => setProcura("")} className="h-10 px-4 rounded-[4px] border border-[#E5DACB] text-[13px] font-extrabold text-[#3D1C08]">Ver todas</button>
            <Link to="/reportar-problema" className="h-10 px-4 rounded-[4px] bg-[#F97316] text-white text-[13px] font-extrabold flex items-center">Perguntar à equipa</Link>
          </div>
        </Caixa>
      )}
    </Pagina>
  );
};

export default Ajuda;
