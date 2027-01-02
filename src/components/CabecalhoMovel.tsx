import Carro from "@/components/Carro";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, Camera, Heart, Menu, Search } from "lucide-react";
import BotaoFoto from "@/components/BotaoFoto";
import { DEPARTAMENTOS } from "@/lib/departamentos";

// Cabeçalho do telemóvel, o MESMO em todas as páginas. Na página inicial fica
// transparente por cima do banner; nas outras é claro. Ao descer, a barra de
// pesquisa passa para a linha de cima.
const BROWN = "#4A2E0A";

interface Props {
  logo: string;
  unread: number;
  urgente?: boolean;
  cartCount: number;
  onMenu: () => void;
  onBell: () => void;
  onSearch: (q: string) => void;
}

const Icone = ({ label, onClick, badge, urgente, children }: { label: string; onClick: () => void; badge?: number; urgente?: boolean; children: React.ReactNode }) => (
  <button type="button" aria-label={label} onClick={onClick} className="relative w-10 h-11 flex items-center justify-center flex-shrink-0 active:scale-90 transition-transform">
    {children}
    {!!badge && (
      <span className={`absolute top-0.5 right-0 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${urgente ? "animate-pulse" : ""}`} style={{ background: urgente ? "#C81E1E" : "#E8531F" }}>
        {badge > 9 ? "9+" : badge}
      </span>
    )}
  </button>
);

const CabecalhoMovel = ({ logo, unread, urgente, cartCount, onMenu, onBell, onSearch }: Props) => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const naInicial = pathname === "/";
  const naPesquisa = pathname === "/pesquisa";
  const params = new URLSearchParams(search);
  const termo = naPesquisa ? (params.get("q") || "") : "";

  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(termo);
  const faixa = useRef<HTMLElement>(null);

  useEffect(() => {
    const h = () => setSolid(window.scrollY > 360);
    h();
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  }, [pathname]);

  useEffect(() => { setOpen(false); setQ(termo); }, [pathname, termo]);

  // Separador da página onde a pessoa está
  const activo = naInicial ? "tudo"
    : pathname.startsWith("/departamento/") ? pathname.split("/")[2]
    : pathname === "/promocoes" ? "promocoes"
    : pathname === "/categorias" || pathname.startsWith("/categoria/") ? "categorias"
    : "";

  // Traz o separador activo para o meio da faixa
  useEffect(() => {
    const nav = faixa.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav) nav.scrollLeft = el ? el.offsetLeft - (nav.clientWidth - el.clientWidth) / 2 : 0;
  }, [activo]);

  const claro = !naInicial || solid || open;
  const campoNaLinha = naPesquisa || solid;
  const cor = claro ? BROWN : "#fff";

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    if (q.trim() || naPesquisa) onSearch(q.trim());
  };
  const campo = (foco: boolean) => (
    <form onSubmit={enviar} className="flex-1 min-w-0 flex items-center gap-2 h-10 rounded-[4px] bg-white border pl-3 pr-1" style={{ borderColor: "#E8D9C4" }}>
      <Search className="w-4 h-4 flex-shrink-0" style={{ color: "#E8531F" }} />
      <input type="search" autoFocus={foco} value={q} onChange={(e) => setQ(e.target.value)}
        placeholder={params.get("modo") === "imagem" ? "Pesquisa por foto" : "Pesquisar no Zangu"}
        aria-label="Pesquisar no Zangu" className="flex-1 min-w-0 bg-transparent outline-none text-[16px]" style={{ color: BROWN }} />
      <BotaoFoto className="w-9 h-8 flex-shrink-0 rounded-[3px] flex items-center justify-center bg-[#E8531F]">
        <Camera className="w-[18px] h-[18px] text-white" />
      </BotaoFoto>
    </form>
  );

  const separador = (id: string, nome: string, ir: () => void) => (
    <button key={id} type="button" onClick={ir} aria-current={activo === id ? "page" : undefined}
      className="h-10 flex-shrink-0 border-b-[3px]" style={{ borderColor: activo === id ? (claro ? "#E8531F" : "#fff") : "transparent" }}>
      {nome}
    </button>
  );

  return (
    <header
      className={`${naInicial ? "fixed inset-x-0" : "sticky"} top-0 z-50`}
      style={{
        paddingTop: "env(safe-area-inset-top)",
        background: claro ? "#FBF5EC" : "linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0))",
        boxShadow: claro ? "0 2px 14px rgba(74,46,10,0.14)" : "none",
        transition: "background-color 0.25s, box-shadow 0.25s",
        color: cor,
      }}
    >
      <div className="relative flex items-center h-14 px-2">
        <Icone label="Menu" onClick={onMenu}><Menu className="w-6 h-6" /></Icone>
        {campoNaLinha ? (
          <div className="flex-1 min-w-0 flex mx-1">{campo(false)}</div>
        ) : (
          <>
            <Icone label="Notificações" onClick={onBell} badge={unread} urgente={urgente}><Bell className="w-6 h-6" /></Icone>
            <div className="flex-1" />
            <Link to="/" aria-label="Zangu Shopping — início" className="absolute left-1/2 -translate-x-1/2">
              <img src={logo} alt="Zangu" className="h-[30px] w-auto max-w-[120px] object-contain" style={{ filter: claro ? "none" : "brightness(0) invert(1)" }} />
            </Link>
            <Icone label="Pesquisar" onClick={() => setOpen((v) => !v)}><Search className="w-6 h-6" /></Icone>
          </>
        )}
        <Icone label="Favoritos" onClick={() => navigate("/favoritos")}><Heart className="w-6 h-6" /></Icone>
        <Icone label="Carrinho" onClick={() => navigate("/carrinho")} badge={cartCount}><Carro className="h-[24px]" /></Icone>
      </div>

      {open && !campoNaLinha && <div className="flex px-3 pb-2">{campo(true)}</div>}

      <nav ref={faixa} aria-label="Departamentos" className="relative flex gap-6 overflow-x-auto scrollbar-hide px-4 h-10 items-center text-[15px] font-bold whitespace-nowrap">
        {separador("tudo", "Tudo", () => (naInicial ? window.scrollTo({ top: 0, behavior: "smooth" }) : navigate("/")))}
        {DEPARTAMENTOS.map((d) => separador(d.slug, d.nome, () => navigate(`/departamento/${d.slug}`, { replace: pathname.startsWith("/departamento/") })))}
        {separador("promocoes", "Promoções", () => navigate("/promocoes"))}
        {separador("categorias", "Categorias", () => navigate("/categorias"))}
      </nav>
    </header>
  );
};

export default CabecalhoMovel;
