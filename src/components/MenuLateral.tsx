import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Boxes, ChevronRight, Gavel, LogOut, Mail, MapPin, Radio, ShoppingBag, Store, User, X, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useSocials } from "@/components/Footer";
import { CONTACTOS } from "@/lib/contactos";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useVitrine } from "@/components/home/dados";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import { contacto } from "@/lib/telefone";

const TITULO = { fontFamily: "'Space Grotesk', sans-serif" };
const CASTANHO = { background: "linear-gradient(180deg,#58210B,#431402)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.07), 0 2px 5px rgba(67,20,2,.22)" };
// Título branco com contorno castanho, como no desenho
const LETRA_SECCAO = { ...TITULO, color: "#fff", textShadow: "0 0 1px #4a1a05, 0 0 2px #4a1a05, 0 0 2px #4a1a05, 0 0 4px #4a1a05, 0 2px 6px rgba(74,26,5,.6)" };
const icone = (nome: string) => `/menu/${nome}.webp`;
// Recortes do desenho, por departamento
const RECORTE: Record<string, string> = {
  electronicos: "dep-electronica", moda: "dep-moda", "dep-casa": "dep-casa", "dep-relogios": "dep-relogios", "dep-beleza": "dep-beleza",
};

const Seccao = ({ nome, marca, children }: { nome: string; marca: string; children: React.ReactNode }) => (
  <section className="pt-4">
    <div className="flex items-center gap-2 pb-2">
      <img src={icone(marca)} alt="" className="h-7 w-auto" />
      <h2 className="text-[17px] font-extrabold tracking-wide" style={LETRA_SECCAO}>{nome}</h2>
      <span aria-hidden className="flex-1 h-[3px] ml-1.5 rounded-full bg-[#F97316]" />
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
      <div className="space-y-2" aria-hidden>
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[58px] rounded-[22px] bg-[#F3ECE3] animate-pulse" />)}
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {lista.map((d) => {
        const ligado = aberto === d.id;
        return (
          <li key={d.id} className="rounded-[22px] overflow-hidden text-white" style={CASTANHO}>
            <button type="button" aria-expanded={d.filhas.length ? ligado : undefined}
              onClick={() => (d.filhas.length ? setAberto(ligado ? null : d.id) : ir(d.para))}
              className="w-full h-[58px] flex items-center gap-3 pl-3 pr-3.5 text-left active:bg-white/10">
              <span className={`w-[62px] h-[50px] flex-shrink-0 flex items-center justify-center ${d.solta ? "" : "rounded-[10px] bg-white p-1"}`}>
                {d.img && <img src={d.img} alt="" loading="lazy" decoding="async" className="max-w-full max-h-full object-contain" />}
              </span>
              <span className="flex-1 min-w-0 truncate text-[16px] font-bold" style={TITULO}>{d.nome}</span>
              <ChevronRight className={`w-5 h-5 transition-transform ${ligado ? "rotate-90" : ""}`} strokeWidth={3} />
            </button>
            {ligado && (
              <div className="px-2.5 pb-2.5">
                <div className="grid grid-cols-3 gap-2">
                  {d.filhas.map((f) => (
                    <button key={f.id} type="button" onClick={() => ir(`/categoria/${f.slug}`)} className="min-w-0 text-center">
                      <span className="block aspect-square rounded-[14px] bg-white p-1.5">
                        {f.img && <img src={f.img} alt="" loading="lazy" decoding="async" className="w-full h-full object-contain" />}
                      </span>
                      <span className="mt-1 block text-[11px] font-semibold leading-tight line-clamp-2">{f.nome}</span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => ir(d.para)} className="mt-2.5 w-full h-10 rounded-[14px] bg-[#F97316] text-[13px] font-bold">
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
    <button type="button" onClick={onClick} className="w-full h-12 flex items-center gap-3 pl-2 pr-3.5 rounded-[18px] text-left text-white active:opacity-80" style={CASTANHO}>
      <span className="w-8 h-8 rounded-[10px] flex items-center justify-center bg-[#F97316]"><Icone className="w-4 h-4" /></span>
      <span className="flex-1 text-[14px] font-bold">{nome}</span>
      <ChevronRight className="w-4 h-4" strokeWidth={3} />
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
        <div className="px-3">
          <header className="relative overflow-hidden rounded-[28px] text-white" style={{ background: "linear-gradient(100deg,#F45D05,#FF7A0C 60%,#FF8E1F)" }}>
            <svg aria-hidden className="absolute inset-0 w-full h-full" viewBox="0 0 340 96" preserveAspectRatio="none">
              <defs><linearGradient id="menu-onda" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#B84305" /><stop offset=".55" stopColor="#9E3403" /><stop offset="1" stopColor="#E45805" /></linearGradient></defs>
              <path d="M0 0H296C324 8 334 26 322 44C292 80 214 84 150 76C94 69 40 66 0 82Z" fill="url(#menu-onda)" />
            </svg>
            <div className="relative flex items-center gap-3 p-3 pb-4">
              <span className="w-[58px] h-[58px] flex-shrink-0 rounded-full bg-[#FBEBD8] text-[#7A3310] flex items-center justify-center text-[30px] font-extrabold" style={{ ...TITULO, boxShadow: "0 3px 10px rgba(60,16,0,.35)" }}>
                {user ? userDisplayName.charAt(0).toUpperCase() : <User className="w-7 h-7" />}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[21px] font-extrabold leading-tight truncate" style={TITULO}>Olá, {user ? userDisplayName.split(" ")[0] : "visitante"}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px]">
                  {user && <Mail className="w-4 h-4 flex-shrink-0" />}
                  <span className="truncate">{user ? contacto(user.email) : "Entra para veres os teus pedidos."}</span>
                </p>
              </div>
              <button type="button" onClick={fechar} aria-label="Fechar o menu" className="w-10 h-10 flex-shrink-0 rounded-full bg-[#6E2604]/85 flex items-center justify-center">
                <X className="w-5 h-5" strokeWidth={3} />
              </button>
            </div>
          </header>

          {!user && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button type="button" onClick={() => ir("/auth")} className="h-11 rounded-[18px] bg-[#F97316] text-white text-[14px] font-bold">Entrar</button>
              <button type="button" onClick={() => ir("/auth")} className="h-11 rounded-[18px] text-white text-[14px] font-bold" style={CASTANHO}>Criar conta</button>
            </div>
          )}

          {(isAdmin || isModerator) && (
            <button type="button" onClick={() => ir(isAdmin ? "/admin" : "/painel-moderador")}
              className="relative -mt-1.5 w-full flex items-center gap-3.5 p-2 pr-4 rounded-[26px] text-white text-left active:opacity-90" style={CASTANHO}>
              <img src={icone("coroa")} alt="" className="h-12 w-auto" />
              <span className="flex-1 text-[18px] font-extrabold" style={TITULO}>{isAdmin ? "Administração" : "Moderação"}</span>
              <ChevronRight className="w-5 h-5" strokeWidth={3} />
            </button>
          )}

          <div className="grid grid-cols-4 gap-2.5 pt-2.5 px-2">
            {atalhos.map(({ nome, para, img }) => (
              <button key={nome} type="button" onClick={() => ir(para)} className="flex flex-col items-center justify-end gap-1 h-[72px] pb-2 rounded-[20px] text-white active:opacity-85" style={CASTANHO}>
                <img src={img === "carrinho" ? "/carrinho/carrinho.webp" : icone(img)} alt="" className="h-9 w-auto" />
                <span className="text-[12px] font-bold">{nome}</span>
              </button>
            ))}
          </div>

          <Seccao nome="Explorar" marca="explorar">
            <div className="rounded-[22px] p-1.5 text-white" style={CASTANHO}>
              <div className="flex items-center justify-between gap-1 overflow-x-auto scrollbar-hide">
                {explorar.map(({ nome, para, img, Icone, cor }) => (
                  <button key={nome} type="button" onClick={() => ir(para)} className="flex-shrink-0 flex items-center gap-1 h-9 active:opacity-80">
                    {img ? <img src={icone(img)} alt="" className="h-[29px] w-auto" />
                      : Icone && <span className="w-8 h-8 rounded-[10px] flex items-center justify-center" style={{ background: cor }}><Icone className="w-4 h-4" /></span>}
                    <span className="text-[11.5px] font-bold">{nome}</span>
                    <ChevronRight className="w-3 h-3" strokeWidth={3} />
                  </button>
                ))}
              </div>
            </div>
          </Seccao>

          <Seccao nome="Departamentos" marca="departamentos"><Departamentos ir={ir} /></Seccao>

          <div className="mt-2.5 flex items-center gap-2 p-2 rounded-[22px] text-white" style={CASTANHO}>
            <button type="button" onClick={() => ir("/ajuda")} className="flex-1 flex items-center gap-2 text-left">
              <img src={icone("ajuda")} alt="" className="h-7 w-auto" />
              <span>
                <span className="block text-[12px] font-bold leading-tight whitespace-nowrap">Precisa de ajuda?</span>
                <span className="block text-[11px] text-white/85">Fale connosco</span>
              </span>
            </button>
            <span aria-hidden className="w-[2px] h-8 bg-[#F97316]" />
            <a href={redes.social_whatsapp_url || CONTACTOS.whatsappLink} target="_blank" rel="noopener noreferrer"
              className="min-w-0 flex items-center gap-1.5 h-11 px-2 rounded-[18px] text-[11px] font-bold leading-tight" style={{ background: "linear-gradient(180deg,#14C455,#00A53C)" }}>
              <img src={icone("whatsapp")} alt="" className="h-5 w-auto" />
              Pedir no WhatsApp
            </a>
          </div>

          <div className="mt-2 flex items-center gap-2.5 p-1.5 pr-3 rounded-[22px] text-white" style={CASTANHO}>
            {sociais.map((s) => (
              <button key={s.nome} type="button" aria-label={s.nome} onClick={() => abrirRede(s.nome, s.chave)} className="active:opacity-80">
                <img src={icone(s.img)} alt="" className="h-10 w-10 object-contain" />
              </button>
            ))}
            <span aria-hidden className="w-[2px] h-8 mx-1 bg-[#F97316]" />
            <span className="flex items-center gap-1.5 text-[13px] font-bold whitespace-nowrap"><MapPin className="w-4 h-4 fill-white text-[#431402]" />Luanda – Viana</span>
          </div>

          {/* O que não está no desenho, para não se perder */}
          <ul className="mt-5 space-y-2">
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
