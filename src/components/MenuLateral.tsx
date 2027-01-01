import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BadgePercent, Boxes, ChevronDown, ChevronRight, Crown, Gavel, Heart, LifeBuoy, LogOut, Package,
  Radio, Shield, ShoppingBag, ShoppingCart, Store, Ticket, User, Users, X, type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useVitrine } from "@/components/home/dados";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import { contacto } from "@/lib/telefone";

const TITULO = { fontFamily: "'Space Grotesk', sans-serif" };

const Seccao = ({ nome, children }: { nome: string; children: React.ReactNode }) => (
  <section className="pt-5">
    <h2 className="px-4 pb-2 text-[13px] font-extrabold text-[#2B1A10]" style={TITULO}>{nome}</h2>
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
      return {
        id: m.id, slug: m.slug, nome: dep?.nome || m.name, total: produtos.length,
        img: foto(m.id, m.image_url) || produtos[0]?.image_url || null,
        para: dep ? `/departamento/${m.slug}` : `/categoria/${m.slug}`,
        filhas: filhas.filter((c) => produtos.some((p) => p.category_id === c.id))
          .map((c) => ({ id: c.id, slug: c.slug, nome: c.name, img: foto(c.id, c.image_url) })),
      };
    }).filter((x) => x.total > 0).sort((a, b) => ordem(a.slug) - ordem(b.slug));
  }, [data]);

  if (!data) {
    return (
      <div className="px-4 space-y-2" aria-hidden>
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 rounded-[4px] bg-[#F3ECE3] animate-pulse" />)}
      </div>
    );
  }

  return (
    <ul className="mx-4 rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F3ECE3] overflow-hidden">
      {lista.map((d) => {
        const ligado = aberto === d.id;
        return (
          <li key={d.id}>
            <button type="button" aria-expanded={d.filhas.length ? ligado : undefined}
              onClick={() => (d.filhas.length ? setAberto(ligado ? null : d.id) : ir(d.para))}
              className="w-full flex items-center gap-3 p-2 text-left active:bg-[#FFF8F1]">
              <span className="w-12 h-12 flex-shrink-0 rounded-[4px] bg-[#F6F2EC] p-1">
                {d.img && <img src={d.img} alt="" loading="lazy" decoding="async" className="w-full h-full object-contain mix-blend-multiply" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14.5px] font-bold leading-tight text-[#2B1A10]">{d.nome}</span>
                <span className="block text-[11.5px] text-[#8a6a4a]">{d.total} {d.total === 1 ? "produto" : "produtos"}</span>
              </span>
              {d.filhas.length
                ? <ChevronDown className={`w-4 h-4 mr-1 text-[#8a6a4a] transition-transform ${ligado ? "rotate-180" : ""}`} />
                : <ChevronRight className="w-4 h-4 mr-1 text-[#8a6a4a]" />}
            </button>
            {ligado && (
              <div className="px-2 pb-2.5 bg-[#FFF8F1]">
                <div className="grid grid-cols-3 gap-2 pt-2">
                  {d.filhas.map((f) => (
                    <button key={f.id} type="button" onClick={() => ir(`/categoria/${f.slug}`)} className="min-w-0 text-center">
                      <span className="block aspect-square rounded-[4px] bg-white p-1.5">
                        {f.img && <img src={f.img} alt="" loading="lazy" decoding="async" className="w-full h-full object-contain" />}
                      </span>
                      <span className="mt-1 block text-[11px] font-semibold leading-tight text-[#2B1A10] line-clamp-2">{f.nome}</span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => ir(d.para)} className="mt-2.5 w-full h-10 rounded-[4px] bg-white border border-[#F6D3B5] text-[13px] font-bold text-[#B4530A]">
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
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-3 h-12 text-left active:bg-[#FFF8F1]">
      <Icone className="w-[18px] h-[18px] text-[#B4530A]" />
      <span className="flex-1 text-[14px] font-semibold text-[#2B1A10]">{nome}</span>
      <ChevronRight className="w-4 h-4 text-[#c9b399]" />
    </button>
  </li>
);

const MenuLateral = ({ fechar, afiliado }: { fechar: () => void; afiliado?: boolean }) => {
  const navigate = useNavigate();
  const { user, userDisplayName, signOut } = useAuth();
  const { isAdmin, isModerator } = useUserRole();
  const { hasAccess: leiloes } = useFeatureAccess("leiloes");

  const ir = (para: string) => { fechar(); navigate(para); };

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener("keydown", tecla); };
  }, [fechar]);

  const atalhos = [
    { nome: "Pedidos", para: "/pedidos", Icone: Package },
    { nome: "Favoritos", para: "/favoritos", Icone: Heart },
    { nome: "Carrinho", para: "/carrinho", Icone: ShoppingCart },
    { nome: "Cupões", para: "/cupoes", Icone: Ticket },
  ];
  const explorar = [
    { nome: "Promoções", para: "/promocoes", Icone: BadgePercent, cor: "#E5303F" },
    { nome: "Lojas", para: "/empresas", Icone: Store, cor: "#A4671F" },
    { nome: "Vendedores", para: "/vendedores", Icone: Users, cor: "#0053E2" },
    { nome: "Live", para: "/live", Icone: Radio, cor: "#7A4299" },
    ...(leiloes ? [{ nome: "Leilão", para: "/leilao", Icone: Gavel, cor: "#158A4A" }] : []),
  ];

  return (
    <div className="fixed inset-0 z-[60] flex" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 bg-black/50" onClick={fechar} />
      <div className="relative w-[86%] max-w-[360px] h-full flex flex-col bg-[#FFFBF7] animate-in slide-in-from-left duration-200">
        <header className="flex-shrink-0 text-white px-4 pb-4" style={{ background: "linear-gradient(120deg,#2B1A10,#6e2718 55%,#cf7436)", paddingTop: "calc(env(safe-area-inset-top) + 16px)" }}>
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 flex-shrink-0 rounded-[4px] bg-white text-[#B4530A] flex items-center justify-center text-[22px] font-extrabold" style={TITULO}>
              {user ? userDisplayName.charAt(0).toUpperCase() : <User className="w-6 h-6" />}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[18px] font-extrabold leading-tight truncate" style={TITULO}>Olá, {user ? userDisplayName.split(" ")[0] : "visitante"}</p>
              <p className="text-[12px] text-white/80 truncate">{user ? contacto(user.email) : "Entra para veres os teus pedidos."}</p>
            </div>
            <button type="button" onClick={fechar} aria-label="Fechar o menu" className="w-9 h-9 flex-shrink-0 rounded-[4px] bg-white/15 flex items-center justify-center">
              <X className="w-4 h-4" />
            </button>
          </div>
          {!user && (
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button type="button" onClick={() => ir("/auth")} className="h-10 rounded-[4px] bg-white text-[#2B1A10] text-[13.5px] font-bold">Entrar</button>
              <button type="button" onClick={() => ir("/auth")} className="h-10 rounded-[4px] border border-white/60 text-[13.5px] font-bold">Criar conta</button>
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)" }}>
          {(isAdmin || isModerator) && (
            <button type="button" onClick={() => ir(isAdmin ? "/admin" : "/painel-moderador")}
              className="mx-4 mt-4 w-[calc(100%-2rem)] flex items-center gap-3 p-3 rounded-[6px] bg-[#2B1A10] text-white text-left">
              <span className="w-10 h-10 rounded-[4px] bg-[#F97316] flex items-center justify-center">
                {isAdmin ? <Crown className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14.5px] font-bold">{isAdmin ? "Administração" : "Moderação"}</span>
                <span className="block text-[11.5px] text-white/70">{isAdmin ? "Gerir o site" : "Produtos e vendedores"}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-white/70" />
            </button>
          )}

          <div className="grid grid-cols-4 gap-2 px-4 pt-4">
            {atalhos.map(({ nome, para, Icone }) => (
              <button key={nome} type="button" onClick={() => ir(para)} className="flex flex-col items-center gap-1.5 py-3 rounded-[4px] bg-white border border-[#EFE7DC] active:bg-[#FFF1E6]">
                <Icone className="w-5 h-5 text-[#E8531F]" />
                <span className="text-[11px] font-bold text-[#2B1A10]">{nome}</span>
              </button>
            ))}
          </div>

          <Seccao nome="Explorar">
            <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4">
              {explorar.map(({ nome, para, Icone, cor }) => (
                <button key={nome} type="button" onClick={() => ir(para)} className="flex-shrink-0 flex items-center gap-2 h-10 pl-1.5 pr-3 rounded-[4px] bg-white border border-[#EFE7DC]">
                  <span className="w-7 h-7 rounded-[3px] flex items-center justify-center text-white" style={{ background: cor }}><Icone className="w-4 h-4" /></span>
                  <span className="text-[12.5px] font-bold text-[#2B1A10]">{nome}</span>
                </button>
              ))}
            </div>
          </Seccao>

          <Seccao nome="Departamentos"><Departamentos ir={ir} /></Seccao>

          <Seccao nome="A tua conta">
            <ul className="mx-4 rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F3ECE3] overflow-hidden">
              <Linha Icone={User} nome="Minha conta" onClick={() => ir("/conta")} />
              <Linha Icone={LifeBuoy} nome="Ajuda" onClick={() => ir("/ajuda")} />
            </ul>
          </Seccao>

          <Seccao nome="Vender no Zangu">
            <ul className="mx-4 rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F3ECE3] overflow-hidden">
              <Linha Icone={Store} nome="Começar a vender" onClick={() => ir("/vender")} />
              {!afiliado && <Linha Icone={ShoppingBag} nome="Criar loja de revenda" onClick={() => ir("/criar-loja")} />}
              <Linha Icone={Boxes} nome="Ser fornecedor" onClick={() => ir("/seja-fornecedor")} />
            </ul>
          </Seccao>

          {user && (
            <div className="px-4 pt-5">
              <button type="button" onClick={async () => { fechar(); await signOut(); navigate("/"); }}
                className="w-full h-11 rounded-[4px] border border-[#F1C6C6] bg-white text-[#C62828] text-[13.5px] font-bold flex items-center justify-center gap-2">
                <LogOut className="w-4 h-4" /> Sair da conta
              </button>
            </div>
          )}

          <p className="px-4 pt-4 flex gap-4 text-[11.5px] text-[#8a6a4a]">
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
