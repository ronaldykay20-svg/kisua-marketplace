import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, Heart, Menu, Search, ShoppingCart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// Cabeçalho da home no telemóvel: transparente por cima do banner,
// claro e com barra de pesquisa assim que se desce a página.
const BROWN = "#4A2E0A";

const TABS = [
  { label: "Electrónica", slug: "zangu-electronica" },
  { label: "Moda", slug: "zangu-roupa" },
  { label: "Casa e cozinha", slug: "casa-cozinha" },
  { label: "Relógios", slug: "zangu-relogios" },
  { label: "Ferramentas", slug: "ferramentas-obra" },
];

interface Props {
  logo: string;
  unread: number;
  cartCount: number;
  onMenu: () => void;
  onBell: () => void;
  onSearch: (q: string) => void;
}

const HomeHeaderMovel = ({ logo, unread, cartCount, onMenu, onBell, onSearch }: Props) => {
  const navigate = useNavigate();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    const h = () => setSolid(window.scrollY > 360);
    h();
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  }, []);

  const { data: lojas = [] } = useQuery({
    queryKey: ["home_tabs_lojas"],
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const { data } = await supabase.from("sellers").select("id,slug").eq("is_active", true).eq("is_featured", true);
      return data || [];
    },
  });

  const claro = solid || open;
  const cor = claro ? BROWN : "#fff";
  const Icone = ({ label, onClick, badge, children }: { label: string; onClick: () => void; badge?: number; children: React.ReactNode }) => (
    <button aria-label={label} onClick={onClick} className="relative w-10 h-11 flex items-center justify-center flex-shrink-0 active:scale-90 transition-transform">
      {children}
      {!!badge && (
        <span className="absolute top-0.5 right-0 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center" style={{ background: "#E8531F" }}>
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </button>
  );
  const enviar = (e: React.FormEvent) => { e.preventDefault(); if (q.trim()) onSearch(q.trim()); };
  const campo = (foco: boolean) => (
    <form onSubmit={enviar} className="flex-1 min-w-0 flex items-center gap-2 h-10 rounded-[4px] bg-white border px-3" style={{ borderColor: "#E8D9C4" }}>
      <Search className="w-4 h-4 flex-shrink-0" style={{ color: "#E8531F" }} />
      <input type="search" autoFocus={foco} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar no Zangu"
        aria-label="Pesquisar no Zangu" className="flex-1 min-w-0 bg-transparent outline-none text-[16px]" style={{ color: BROWN }} />
    </form>
  );

  return (
    <header
      className="fixed inset-x-0 top-0 z-50"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        background: claro ? "#FBF5EC" : "linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0))",
        boxShadow: claro ? "0 2px 14px rgba(74,46,10,0.14)" : "none",
        transition: "background-color 0.25s, box-shadow 0.25s",
        color: cor,
      }}
    >
      <div className="relative flex items-center h-14 px-2">
        <Icone label="Menu" onClick={onMenu}><Menu className="w-7 h-7" /></Icone>
        {solid ? (
          <div className="flex-1 min-w-0 flex mx-1">{campo(false)}</div>
        ) : (
          <>
            <Icone label="Notificações" onClick={onBell} badge={unread}><Bell className="w-6 h-6" /></Icone>
            <div className="flex-1" />
            <a href="/" aria-label="Zangu Shopping — início" className="absolute left-1/2 -translate-x-1/2">
              <img src={logo} alt="Zangu" className="h-[30px] w-auto max-w-[120px] object-contain" style={{ filter: claro ? "none" : "brightness(0) invert(1)" }} />
            </a>
            <Icone label="Pesquisar" onClick={() => setOpen((v) => !v)}><Search className="w-6 h-6" /></Icone>
          </>
        )}
        <Icone label="Favoritos" onClick={() => navigate("/favoritos")}><Heart className="w-6 h-6" /></Icone>
        <Icone label="Carrinho" onClick={() => navigate("/carrinho")} badge={cartCount}><ShoppingCart className="w-6 h-6" /></Icone>
      </div>

      {open && !solid && <div className="flex px-3 pb-2">{campo(true)}</div>}

      <nav aria-label="Lojas" className="flex gap-6 overflow-x-auto scrollbar-hide px-4 h-10 items-center text-[15px] font-bold whitespace-nowrap">
        <button className="h-10 border-b-[3px]" style={{ borderColor: claro ? "#E8531F" : "#fff" }} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Tudo</button>
        {TABS.map((t) => (
          <button key={t.slug} className="h-10 border-b-[3px] border-transparent" onClick={() => {
            const l = lojas.find((x: any) => x.slug === t.slug);
            navigate(l ? `/vendedor/${l.id}` : "/categorias");
          }}>{t.label}</button>
        ))}
        <button className="h-10 border-b-[3px] border-transparent" onClick={() => navigate("/promocoes")}>Promoções</button>
      </nav>
    </header>
  );
};

export default HomeHeaderMovel;
