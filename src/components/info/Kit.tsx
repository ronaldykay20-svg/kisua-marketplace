import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Award, CircleHelp, Cookie, CreditCard, FileText, Flag, Info, Lock, Mail, MessageCircle,
  Percent, Phone, RotateCcw, ShoppingBag, Ticket, Truck, ChevronRight, ChevronDown, type LucideIcon,
} from "lucide-react";
import { CONTACTOS } from "@/lib/contactos";
import { useRevelar } from "@/lib/movimento";

// ─────────────────────────────────────────────────────────────────────────
// A base comum das páginas de ajuda e de informação: o mesmo cabeçalho, o
// mesmo menu para saltar entre elas e o mesmo bloco de contactos no fim.
// ─────────────────────────────────────────────────────────────────────────

export const PAGINAS_INFO: { para: string; nome: string; Icone: LucideIcon }[] = [
  { para: "/ajuda", nome: "Ajuda", Icone: CircleHelp },
  { para: "/como-comprar", nome: "Como comprar", Icone: ShoppingBag },
  { para: "/formas-pagamento", nome: "Pagamento", Icone: CreditCard },
  { para: "/cupoes", nome: "Cupões", Icone: Ticket },
  { para: "/entrega-frete", nome: "Entrega", Icone: Truck },
  { para: "/devolucoes", nome: "Devoluções", Icone: RotateCcw },
  { para: "/reportar-problema", nome: "Reportar", Icone: Flag },
  { para: "/comissoes", nome: "Comissões", Icone: Percent },
  { para: "/lojas-verificadas", nome: "Lojas verificadas", Icone: Award },
  { para: "/sobre-nos", nome: "Sobre nós", Icone: Info },
  { para: "/termos-uso", nome: "Termos", Icone: FileText },
  { para: "/privacidade", nome: "Privacidade", Icone: Lock },
  { para: "/cookies", nome: "Cookies", Icone: Cookie },
];

const TITULO = { fontFamily: "'Space Grotesk', sans-serif" };

const Menu = () => {
  const { pathname } = useLocation();
  const fila = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = fila.current;
    const alvo = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && alvo) el.scrollLeft = alvo.offsetLeft - (el.clientWidth - alvo.clientWidth) / 2;
  }, [pathname]);
  return (
    <nav ref={fila} aria-label="Páginas de ajuda"
      className="relative flex gap-1.5 overflow-x-auto scrollbar-hide -mx-3 px-3 py-2 lg:mx-0 lg:px-2 lg:flex-col lg:gap-0.5 lg:rounded-[14px] lg:border lg:border-[#EFE7DC] lg:sticky lg:top-[120px] lg:self-start lg:w-[232px] lg:flex-shrink-0">
      {PAGINAS_INFO.map(({ para, nome, Icone }) => {
        const aqui = pathname === para;
        return (
          <Link key={para} to={para} aria-current={aqui ? "page" : undefined}
            className={`flex-shrink-0 flex items-center gap-1.5 h-9 px-3 rounded-full lg:rounded-[10px] lg:h-10 text-[13px] whitespace-nowrap border lg:border-0 transition-colors ${
              aqui ? "bg-[#2B1A10] border-[#2B1A10] text-white font-extrabold" : "border-[#E5DACB] text-[#3D1C08] font-semibold lg:hover:bg-[#FFF1E6]"}`}>
            <Icone className="w-4 h-4" /> {nome}
          </Link>
        );
      })}
    </nav>
  );
};

export const Contactos = () => (
  <section aria-label="Falar connosco" className="mt-6 rounded-[16px] bg-[#2B1A10] text-white p-4 md:p-6">
    <h2 className="text-[18px] md:text-[21px] font-extrabold" style={TITULO}>Ainda com dúvidas?</h2>
    <p className="mt-0.5 text-[13px] text-[#d9bfa5]">Fala connosco por onde te der mais jeito.</p>
    <div className="mt-3 grid grid-cols-3 gap-2">
      {[
        { nome: "WhatsApp", Icone: MessageCircle, href: CONTACTOS.whatsappLink },
        { nome: "Ligar", Icone: Phone, href: `tel:${CONTACTOS.telefone}` },
        { nome: "Email", Icone: Mail, href: `mailto:${CONTACTOS.email}` },
      ].map(({ nome, Icone, href }) => (
        <a key={nome} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer"
          className="flex flex-col items-center gap-1.5 rounded-[12px] bg-white/10 py-3 text-[12.5px] font-bold active:bg-white/20 md:hover:bg-white/20">
          <Icone className="w-5 h-5 text-[#F9A05A]" /> {nome}
        </a>
      ))}
    </div>
  </section>
);

export const Pagina = ({ titulo, resumo, Icone, children, extra, semContactos }: {
  titulo: string; resumo: string; Icone: LucideIcon; children: ReactNode; extra?: ReactNode; semContactos?: boolean;
}) => (
  <div className="pdp-body mx-auto max-w-[1240px] px-3 md:px-6 pt-1 pb-10 lg:flex lg:gap-6 lg:pt-4">
    <Menu />
    <main className="flex-1 min-w-0">
      <header className="relative overflow-hidden rounded-[16px] text-white p-4 md:p-7" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>
        <Icone aria-hidden className="absolute -right-5 -bottom-6 w-32 h-32 md:w-48 md:h-48 text-white/15" strokeWidth={1.4} />
        <h1 className="relative text-[25px] md:text-[36px] font-extrabold leading-tight" style={TITULO}>{titulo}</h1>
        <p className="relative mt-1 max-w-[56ch] text-[13.5px] md:text-[15.5px] leading-snug text-white/90">{resumo}</p>
        {extra && <div className="relative mt-3">{extra}</div>}
      </header>
      {children}
      {!semContactos && <Contactos />}
    </main>
  </div>
);

export const Titulo = ({ children, id }: { children: ReactNode; id?: string }) => (
  <h2 id={id} className="mt-6 mb-2.5 text-[19px] md:text-[23px] font-extrabold text-[#2B1A10] scroll-mt-28" style={TITULO}>{children}</h2>
);

export const Caixa = ({ children, className = "" }: { children: ReactNode; className?: string }) => {
  const entrada = useRevelar<HTMLDivElement>();
  return <div ref={entrada} className={`rounded-[14px] border border-[#EFE7DC] bg-white p-3.5 md:p-5 ${className}`}>{children}</div>;
};

export interface Passo { Icone: LucideIcon; titulo: string; texto: ReactNode; para?: string; accao?: string }

// Passos numerados ligados por uma linha. Quando um passo tem destino, toda
// a caixa leva lá.
export const Passos = ({ itens }: { itens: Passo[] }) => (
  <ol className="relative">
    {itens.map((p, i) => {
      const dentro = (
        <>
          <p className="text-[15px] font-extrabold leading-snug text-[#2B1A10]">{p.titulo}</p>
          <p className="mt-0.5 text-[13.5px] leading-snug text-[#5b5047]">{p.texto}</p>
          {p.para && <span className="mt-1.5 inline-flex items-center gap-0.5 text-[12.5px] font-extrabold text-[#0053E2]">{p.accao || "Abrir"} <ChevronRight className="w-3.5 h-3.5" /></span>}
        </>
      );
      const caixa = "flex-1 min-w-0 rounded-[14px] border border-[#EFE7DC] bg-white p-3.5";
      return (
        <li key={p.titulo} className="relative flex gap-3 pb-2.5 last:pb-0">
          {i < itens.length - 1 && <span aria-hidden className="absolute left-[19px] top-10 bottom-0 w-0.5 bg-[#F6D3B5]" />}
          <span className="relative z-10 flex-shrink-0 w-10 h-10 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]">
            <p.Icone className="w-5 h-5" />
            <span className="absolute -right-1 -top-1 min-w-[18px] h-[18px] rounded-full bg-[#F97316] text-white text-[10.5px] font-extrabold flex items-center justify-center">{i + 1}</span>
          </span>
          {p.para ? <Link to={p.para} className={`${caixa} active:bg-[#FFF8F1] md:hover:border-[#F97316]`}>{dentro}</Link> : <div className={caixa}>{dentro}</div>}
        </li>
      );
    })}
  </ol>
);

export const Perguntas = ({ itens }: { itens: { p: string; r: ReactNode }[] }) => (
  <div className="rounded-[14px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD]">
    {itens.map((f) => (
      <details key={f.p} className="group">
        <summary className="flex items-center justify-between gap-3 min-h-[52px] px-3.5 py-2.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[14px] font-bold text-[#2B1A10]">
          {f.p}
          <ChevronDown className="w-4 h-4 flex-shrink-0 text-[#8a6a4a] transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-3.5 pb-3.5 text-[13.5px] leading-relaxed text-[#5b5047]">{f.r}</div>
      </details>
    ))}
  </div>
);

export const Botao = ({ para, children, claro }: { para: string; children: ReactNode; claro?: boolean }) => (
  <Link to={para} className={`inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-full text-[14px] font-extrabold active:scale-[0.98] transition-transform ${
    claro ? "border border-[#E5DACB] bg-white text-[#3D1C08]" : "bg-[#F97316] text-white"}`}>
    {children}
  </Link>
);
