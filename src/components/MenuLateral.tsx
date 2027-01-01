import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Boxes, ChevronRight, Gavel, LogOut, Radio, ShoppingBag, Store, User, X, type LucideIcon, Plane } from "lucide-react";
import { toast } from "sonner";
import { useSocials } from "@/components/Footer";
import { CONTACTOS } from "@/lib/contactos";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useVitrine } from "@/components/home/dados";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import { contacto } from "@/lib/telefone";
import { IMPORTA_LIGADO } from "@/components/importa/ligado";

// Cores e formas do desenho: creme e branco, com o castanho só nas barras principais
const LETRA = { fontFamily: "'Inter', sans-serif" };
const CASTANHO = { background: "linear-gradient(180deg,#55220A,#3F1703)", boxShadow: "0 2px 5px rgba(63,23,3,.18)" };
const CREME = { background: "linear-gradient(180deg,#FDF9F4,#F9F0E5)", border: "1px solid #EFE6DA", boxShadow: "0 1px 3px rgba(60,25,5,.09)" };
const icone = (nome: string) => `/menu/v2/${nome}.webp`;
// Recortes do desenho, por departamento
const RECORTE: Record<string, string> = {
  electronicos: "dep-electronica", moda: "dep-moda", "dep-casa": "dep-casa", "dep-relogios": "dep-relogios", "dep-beleza": "dep-beleza",
};

const Seccao = ({ nome, marca, children }: { nome: string; marca: string; children: React.ReactNode }) => (
  <section className="pt-4">
    <div className="flex items-center gap-2.5 pb-2">
      <img src={icone(marca)} alt="" className="h-[27px] w-auto" />
      <h2 className="text-[16px] font-semibold text-[#2B1206]" style={LETRA}>{nome}</h2>
      <span aria-hidden className="flex-1 h-[2px] ml-1.5 rounded-full bg-[#FB7A1C]" />
    </div>
    {children}
  </section>
);

// Departamentos com as suas categorias, tirados dos mesmos dados da página inicial
const Departamentos = ({ ir }: { ir: (para: string) => void }) => {
  const { data } = useVitrine();
  const [aberto, setAberto] = useState<string | null>(null);

  const lista = useMemo(() => {
    if (!data) return [];
    const ordem = (slug: string) => { const i = DEPARTAMENTOS.findIndex((d) => d.slug === slug); return i < 0 ? 99 : i; };
    return data.cats.filter((c) => !c.parent_id).map((m) => {
      const filhas = data.cats.filter((c) => c.parent_id === m.id);
      const ids = new Set([m.id, ...filhas.map((c) => c.id)]);
      const produtos = data.products.filter((p) => p.category_id && ids.has(p.category_id));
      const dep = DEPARTAMENTOS.find((d) => d.slug === m.slug);
      const foto = (id: string, guardada: string | null) => guardada || data.products.find((p) => p.category_id === id)?.image_url || null;
      // Uma imagem carregada no painel manda; senão usa-se o recorte do desenho
      const carregada = m.image_url?.startsWith("http") ? m.image_url : null;
      const recorte = !carregada && RECORTE[m.slug] ? icone(RECORTE[m.slug]) : null;
      const img = carregada || recorte || foto(m.id, m.image_url) || produtos[0]?.image_url || null;
      return {
        id: m.id, slug: m.slug, nome: dep?.nome || m.name, total: produtos.length,
        img, solta: !!img && !carregada && (!!recorte || img.includes("/recortes/")),
        para: dep ? `/departamento/${m.slug}` : `/categoria/${m.slug}`,
        filhas: filhas.filter((c) => produtos.some((p) => p.category_id === c.id))
          .map((c) => ({ id: c.id, slug: c.slug, nome: c.name, img: foto(c.id, c.image_url) })),
      };
    }).filter((x) => x.total > 0).sort((a, b) => ordem(a.slug) - ordem(b.slug));
  }, [data]);

  if (!data) {
    return (
      <div className="space-y-1.5" aria-hidden>
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[50px] rounded-[25px] bg-[#F7F0E7] animate-pulse" />)}
      </div>
    );
  }

  return (
    <ul className="space-y-1.5">
      {lista.map((d) => {
        const ligado = aberto === d.id;
        return (
          <li key={d.id} className="rounded-[25px] overflow-hidden text-[#2B1206]" style={CREME}>
            <button type="button" aria-expanded={d.filhas.length ? ligado : undefined}
              onClick={() => (d.filhas.length ? setAberto(ligado ? null : d.id) : ir(d.para))}
              className="w-full h-12 flex items-center gap-3.5 pl-5 pr-4 text-left active:bg-black/[.04]">
              <span className={`w-[46px] h-10 flex-shrink-0 flex items-center justify-center ${d.solta ? "" : "rounded-[8px] bg-white p-0.5"}`}>
                {d.img && <img src={d.img} alt="" loading="lazy" decoding="async" className="max-w-full max-h-full object-contain" />}
              </span>
              <span className="flex-1 min-w-0 truncate text-[15px] font-medium">{d.nome}</span>
              <ChevronRight className={`w-[18px] h-[18px] transition-transform ${ligado ? "rotate-90" : ""}`} strokeWidth={2.5} />
            </button>
            {ligado && (
              <div className="px-2.5 pb-2.5">
                <div className="grid grid-cols-3 gap-2">
                  {d.filhas.map((f) => (
                    <button key={f.id} type="button" onClick={() => ir(`/categoria/${f.slug}`)} className="min-w-0 text-center">
                      <span className="block aspect-square rounded-[14px] bg-white p-1.5">
                        {f.img && <img src={f.img} alt="" loading="lazy" decoding="async" className="w-full h-full object-contain" />}
                      </span>
                      <span className="mt-1 block text-[11px] font-medium leading-tight line-clamp-2">{f.nome}</span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => ir(d.para)} className="mt-2.5 w-full h-10 rounded-full text-white text-[13px] font-medium" style={CASTANHO}>
                  Ver tudo em {d.nome}
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

const Linha = ({ Icone, nome, onClick }: { Icone: LucideIcon; nome: string; onClick: () => void }) => (
  <li>
    <button type="button" onClick={onClick} className="w-full h-11 flex items-center gap-3.5 pl-5 pr-4 rounded-full text-left text-[#2B1206] active:opacity-75" style={CREME}>
      <Icone className="w-[18px] h-[18px] text-[#B4530A]" />
      <span className="flex-1 text-[14px] font-medium">{nome}</span>
      <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
    </button>
  </li>
);

const MenuLateral = ({ fechar, afiliado }: { fechar: () => void; afiliado?: boolean }) => {
  const navigate = useNavigate();
  const { user, userDisplayName, signOut } = useAuth();
  const { isAdmin, isModerator } = useUserRole();
  const { hasAccess: leiloes } = useFeatureAccess("leiloes");
  const { data: redes = {} } = useSocials();

  const ir = (para: string) => { fechar(); navigate(para); };

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener("keydown", tecla); };
  }, [fechar]);

  const atalhos = [
    { nome: "Pedidos", para: "/pedidos", img: "pedidos" },
    { nome: "Favoritos", para: "/favoritos", img: "favoritos" },
    { nome: "Carrinho", para: "/carrinho", img: "carrinho" },
    { nome: "Cupões", para: "/cupoes", img: "cupoes" },
  ];
  const explorar: { nome: string; para: string; img?: string; Icone?: LucideIcon; cor?: string }[] = [
    ...(IMPORTA_LIGADO ? [{ nome: "Importa Connosco", para: "/importa-connosco", Icone: Plane, cor: "#0053E2" }] : []),
    { nome: "Promoções", para: "/promocoes", img: "promocoes" },
    { nome: "Lojas", para: "/empresas", img: "lojas" },
    { nome: "Vendedores", para: "/vendedores", img: "vendedores" },
    { nome: "Live", para: "/live", Icone: Radio, cor: "#7A4299" },
    ...(leiloes ? [{ nome: "Leilão", para: "/leilao", Icone: Gavel, cor: "#158A4A" }] : []),
  ];
  const sociais = [
    { nome: "Facebook", chave: "social_facebook_url", img: "facebook" },
    { nome: "LinkedIn", chave: "social_linkedin_url", img: "linkedin" },
    { nome: "Instagram", chave: "social_instagram_url", img: "instagram" },
  ];
  const abrirRede = (nome: string, chave: string) => {
    if (redes[chave]) window.open(redes[chave], "_blank", "noopener,noreferrer");
    else toast(`A nossa página no ${nome} ainda não está ligada.`, isAdmin ? { description: "Junta o link em Administração → Definições." } : undefined);
  };

  return (
    <div className="fixed inset-0 z-[60] flex" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 bg-black/50" onClick={fechar} />
      <div className="relative w-[90%] max-w-[380px] h-full overflow-y-auto overscroll-contain bg-white animate-in slide-in-from-left duration-200"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)", paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)" }}>
        <div className="px-3" style={LETRA}>
          <header className="relative overflow-hidden rounded-full text-white" style={CASTANHO}>
            <svg aria-hidden className="absolute inset-0 w-full h-full" viewBox="0 0 800 138" preserveAspectRatio="none">
              <path d="M360 138C490 134 565 114 628 60C660 32 676 5 725 0H800V138Z" fill="#FF6D05" />
            </svg>
            <div className="relative h-[68px] flex items-center gap-3 pl-2.5 pr-3">
              <span className="w-12 h-12 flex-shrink-0 rounded-full bg-[#FBF2E7] flex items-center justify-center" aria-hidden>
                <svg viewBox="0 0 24 24" className="w-7 h-7 fill-[#4A1D06]"><circle cx="12" cy="7" r="4.6" /><path d="M3.5 21.5c0-5 3.8-8 8.5-8s8.5 3 8.5 8z" /></svg>
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[16px] font-semibold leading-tight truncate">Olá, {user ? userDisplayName.split(" ")[0] : "visitante"}</p>
                <p className="mt-0.5 text-[12px] text-white/80 truncate">{user ? contacto(user.email) : "Entra na tua conta."}</p>
              </div>
              <button type="button" onClick={fechar} aria-label="Fechar o menu" className="w-11 h-11 flex-shrink-0 rounded-full bg-[#4A1D06] flex items-center justify-center">
                <X className="w-5 h-5" strokeWidth={2.5} />
              </button>
            </div>
          </header>

          {!user && (
            <div className="grid grid-cols-2 gap-2 mt-2.5">
              <button type="button" onClick={() => ir("/auth")} className="h-11 rounded-full bg-[#FF6D05] text-white text-[14px] font-medium">Entrar</button>
              <button type="button" onClick={() => ir("/auth")} className="h-11 rounded-full text-white text-[14px] font-medium" style={CASTANHO}>Criar conta</button>
            </div>
          )}

          {(isAdmin || isModerator) && (
            <button type="button" onClick={() => ir(isAdmin ? "/admin" : "/painel-moderador")}
              className="mt-2.5 w-full h-[52px] flex items-center gap-3.5 pl-1.5 pr-4 rounded-full text-white text-left active:opacity-90" style={CASTANHO}>
              <img src={icone("coroa")} alt="" className="h-[50px] w-auto" />
              <span className="flex-1 text-[16px] font-medium">{isAdmin ? "Administração" : "Moderação"}</span>
              <ChevronRight className="w-5 h-5" strokeWidth={2.5} />
            </button>
          )}

          <div className="grid grid-cols-4 pt-3.5">
            {atalhos.map(({ nome, para, img }) => (
              <button key={nome} type="button" onClick={() => ir(para)} className="flex flex-col items-center gap-1.5 active:opacity-70">
                <span className="h-9 flex items-center"><img src={icone(img)} alt="" className="max-h-9 w-auto" /></span>
                <span className="text-[12px] font-medium text-[#2B1206]">{nome}</span>
              </button>
            ))}
          </div>

          <Seccao nome="Explorar" marca="explorar">
            {[explorar.slice(0, 3), explorar.slice(3)].map((fila, i) => (
              <div key={i} className={`flex gap-1.5 ${i ? "mt-1.5" : ""}`}>
                {fila.map(({ nome, para, img, Icone, cor }) => (
                  <button key={nome} type="button" onClick={() => ir(para)}
                    className={`${i ? "flex-1" : "flex-auto"} h-10 flex items-center justify-center gap-1.5 px-1.5 rounded-full text-[#2B1206] active:opacity-75`} style={CREME}>
                    {img ? <img src={icone(img)} alt="" className="h-[25px] w-auto" />
                      : Icone && <span className="w-[25px] h-[25px] rounded-full flex items-center justify-center text-white" style={{ background: cor }}><Icone className="w-3.5 h-3.5" /></span>}
                    <span className="text-[12px] font-medium whitespace-nowrap">{nome}</span>
                  </button>
                ))}
              </div>
            ))}
          </Seccao>

          <Seccao nome="Departamentos" marca="departamentos"><Departamentos ir={ir} /></Seccao>

          <div className="mt-2.5 h-[54px] flex items-center gap-1 pl-2 pr-1.5 rounded-full text-white" style={CASTANHO}>
            <button type="button" onClick={() => ir("/ajuda")} className="flex-1 h-full flex items-center gap-1.5 text-left">
              <img src={icone("ajuda")} alt="" className="h-[25px] w-auto" />
              <span className="text-[11px] font-medium whitespace-nowrap">Precisa de ajuda?</span>
            </button>
            <span aria-hidden className="w-[2px] h-7 bg-[#FB7A1C]" />
            <a href={redes.social_whatsapp_url || CONTACTOS.whatsappLink} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 h-[42px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap" style={{ background: "linear-gradient(180deg,#0CB929,#039A1F)" }}>
              <img src={icone("whatsapp")} alt="" className="h-[19px] w-auto" />
              Pedir no WhatsApp
            </a>
          </div>

          <div className="mt-2 h-[52px] flex items-center px-3 rounded-full text-white" style={CASTANHO}>
            {sociais.map((s) => (
              <button key={s.nome} type="button" aria-label={s.nome} onClick={() => abrirRede(s.nome, s.chave)} className="w-11 h-11 flex items-center justify-center active:opacity-70">
                <img src={icone(s.img)} alt="" className="h-[19px] w-auto" />
              </button>
            ))}
            <span aria-hidden className="w-[2px] h-7 mx-2.5 bg-[#FB7A1C]" />
            <span className="flex items-center gap-1.5 text-[12.5px] whitespace-nowrap"><img src={icone("local")} alt="" className="h-[19px] w-auto" />Luanda – Viana</span>
          </div>

          {/* O que não está no desenho, para não se perder */}
          <ul className="mt-5 space-y-1.5">
            {user && <Linha Icone={User} nome="Minha conta" onClick={() => ir("/conta")} />}
            <Linha Icone={Store} nome="Começar a vender" onClick={() => ir("/vender")} />
            {!afiliado && <Linha Icone={ShoppingBag} nome="Criar loja de revenda" onClick={() => ir("/criar-loja")} />}
            <Linha Icone={Boxes} nome="Ser fornecedor" onClick={() => ir("/seja-fornecedor")} />
            {user && <Linha Icone={LogOut} nome="Sair da conta" onClick={async () => { fechar(); await signOut(); navigate("/"); }} />}
          </ul>

          <p className="pt-4 flex justify-center gap-4 text-[11.5px] text-[#8a6a4a]">
            <Link to="/termos-uso" onClick={fechar} className="underline underline-offset-2">Termos</Link>
            <Link to="/privacidade" onClick={fechar} className="underline underline-offset-2">Privacidade</Link>
            <Link to="/cookies" onClick={fechar} className="underline underline-offset-2">Cookies</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default MenuLateral;
