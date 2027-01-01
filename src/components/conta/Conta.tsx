import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell, ChevronLeft, CreditCard, Heart, Home, MapPin, Package, Settings, Shield, Ticket, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// A base comum das páginas da conta: menu lateral no PC, cabeçalho com voltar
// no telemóvel e os mesmos blocos em todas.

const LIGACOES: { para: string; nome: string; Icone: LucideIcon }[] = [
  { para: "/conta", nome: "Resumo", Icone: Home },
  { para: "/pedidos", nome: "Pedidos", Icone: Package },
  { para: "/favoritos", nome: "Favoritos", Icone: Heart },
  { para: "/cupoes", nome: "Cupões", Icone: Ticket },
  { para: "/enderecos", nome: "Endereços", Icone: MapPin },
  { para: "/pagamentos", nome: "Pagamentos", Icone: CreditCard },
  { para: "/notificacoes", nome: "Notificações", Icone: Bell },
  { para: "/seguranca", nome: "Segurança", Icone: Shield },
  { para: "/definicoes", nome: "Definições", Icone: Settings },
];

export const TITULO = { fontFamily: "'Space Grotesk', sans-serif" };

export const Conta = ({ titulo, subtitulo, accao, children, voltar = "/conta", exigeSessao = true, convite }: {
  titulo?: string; subtitulo?: ReactNode; accao?: ReactNode; children: ReactNode;
  voltar?: string; exigeSessao?: boolean; convite?: { Icone: LucideIcon; texto: string };
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  return (
    <div className="pdp-body mx-auto max-w-[1240px] px-3 md:px-6 pt-1 pb-10 lg:flex lg:gap-6 lg:pt-4">
      <nav aria-label="A minha conta" className="hidden lg:flex flex-col gap-0.5 w-[220px] flex-shrink-0 self-start sticky top-[120px] rounded-[14px] border border-[#EFE7DC] bg-white p-2">
        {LIGACOES.map(({ para, nome, Icone }) => (
          <Link key={para} to={para} aria-current={pathname === para ? "page" : undefined}
            className={`h-10 px-3 rounded-[10px] flex items-center gap-2 text-[13.5px] ${pathname === para ? "bg-[#2B1A10] text-white font-extrabold" : "text-[#3D1C08] font-semibold hover:bg-[#FFF1E6]"}`}>
            <Icone className="w-4 h-4" /> {nome}
          </Link>
        ))}
      </nav>

      <main className="flex-1 min-w-0">
        {titulo && (
          <header className="flex items-center gap-2 py-2">
            {pathname !== "/conta" && (
              <button onClick={() => navigate(voltar)} aria-label="Voltar" className="lg:hidden w-10 h-10 -ml-2 flex items-center justify-center rounded-full active:bg-[#F6F2EC]">
                <ChevronLeft className="w-6 h-6 text-[#2B1A10]" />
              </button>
            )}
            <div className="flex-1 min-w-0">
              <h1 className="text-[21px] md:text-[27px] font-extrabold leading-tight text-[#2B1A10]" style={TITULO}>{titulo}</h1>
              {subtitulo && <p className="text-[12.5px] text-gray-500">{subtitulo}</p>}
            </div>
            {accao}
          </header>
        )}
        {exigeSessao && loading ? <Esqueleto /> : exigeSessao && !user ? (
          <Vazio Icone={convite?.Icone || Package} titulo="Entra na tua conta" texto={convite?.texto || "Para veres esta página precisas de iniciar sessão."}>
            <Link to="/auth" className="h-11 px-7 rounded-full bg-[#F97316] text-white text-[14px] font-extrabold flex items-center">Entrar ou criar conta</Link>
          </Vazio>
        ) : children}
      </main>
    </div>
  );
};

export const Esqueleto = ({ linhas = 3 }: { linhas?: number }) => (
  <div className="space-y-2.5 animate-pulse" aria-label="A carregar">
    {Array.from({ length: linhas }).map((_, i) => <div key={i} className="h-24 rounded-[14px] bg-[#F6F2EC]" />)}
  </div>
);

export const Vazio = ({ Icone, titulo, texto, children }: { Icone: LucideIcon; titulo: string; texto: string; children?: ReactNode }) => (
  <div className="rounded-[14px] border border-[#EFE7DC] bg-white px-4 py-10 flex flex-col items-center text-center">
    <span className="w-16 h-16 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-7 h-7" /></span>
    <p className="mt-3 text-[16px] font-extrabold text-[#2B1A10]">{titulo}</p>
    <p className="mt-1 max-w-[40ch] text-[13px] text-gray-500">{texto}</p>
    {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
);

export const Filtros = <T extends string>({ opcoes, valor, mudar, rotulo }: {
  opcoes: { id: T; nome: string; n?: number }[]; valor: T; mudar: (v: T) => void; rotulo: string;
}) => (
  <div role="tablist" aria-label={rotulo} className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 py-1.5 mb-2">
    {opcoes.map((o) => (
      <button key={o.id} role="tab" aria-selected={valor === o.id} onClick={() => mudar(o.id)}
        className={`flex-shrink-0 h-9 px-3.5 rounded-full border text-[13px] whitespace-nowrap ${valor === o.id ? "bg-[#2B1A10] border-[#2B1A10] text-white font-extrabold" : "bg-white border-[#E5DACB] text-[#3D1C08] font-semibold"}`}>
        {o.nome}{o.n !== undefined && <span className={`ml-1.5 tabular-nums ${valor === o.id ? "text-[#F9A05A]" : "text-gray-400"}`}>{o.n}</span>}
      </button>
    ))}
  </div>
);

// Fotos de capa de um conjunto de produtos (pedidos, por exemplo).
export const useCapas = (ids: string[]) => {
  const chave = [...new Set(ids.filter(Boolean))].sort();
  return useQuery({
    queryKey: ["capas", chave],
    enabled: chave.length > 0,
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const { data } = await (supabase as any).from("products")
        .select("id,title,image_url,product_media(url,is_cover)").in("id", chave);
      const mapa: Record<string, { title: string; url?: string }> = {};
      (data || []).forEach((p: any) => {
        const capa = p.product_media?.find((m: any) => m.is_cover) || p.product_media?.[0];
        mapa[p.id] = { title: p.title, url: capa?.url || p.image_url };
      });
      return mapa;
    },
  });
};

export const ESTADOS: Record<string, { nome: string; cor: string; fundo: string; passo: number }> = {
  pending: { nome: "Pendente", cor: "#B45309", fundo: "#FEF3C7", passo: 0 },
  confirmed: { nome: "Confirmado", cor: "#0B45B5", fundo: "#E6EEFF", passo: 1 },
  shipped: { nome: "A caminho", cor: "#5B2A91", fundo: "#F1E9FB", passo: 2 },
  delivered: { nome: "Entregue", cor: "#0F5C34", fundo: "#E2F4E9", passo: 3 },
  cancelled: { nome: "Cancelado", cor: "#A5121F", fundo: "#FDECEC", passo: -1 },
};
export const estado = (s?: string | null) => ESTADOS[s || "pending"] || ESTADOS.pending;

export const Selo = ({ s }: { s?: string | null }) => {
  const e = estado(s);
  return <span className="px-2.5 py-1 rounded-full text-[11.5px] font-extrabold whitespace-nowrap" style={{ color: e.cor, background: e.fundo }}>{e.nome}</span>;
};

// Barra de quatro passos.
export const Progresso = ({ s }: { s?: string | null }) => {
  const e = estado(s);
  if (e.passo < 0) return null;
  return (
    <div className="flex gap-1" role="img" aria-label={`Passo ${e.passo + 1} de 4: ${e.nome}`}>
      {[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i <= e.passo ? e.cor : "#EDE6DC" }} />)}
    </div>
  );
};
