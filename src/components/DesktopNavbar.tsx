import Carro from "@/components/Carro";
import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSettings";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCategories } from "@/hooks/useSupabaseData";
import { Bell, Camera, ChevronDown, Heart, LayoutGrid, LogOut, Search, Store, Truck, User, X } from "lucide-react";
import { fileToImageSearchPayload } from "@/lib/photoSearch";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import zanguLogo from "@/assets/navbar/zangu-logo.webp";

// Cabeçalho do computador, o MESMO em todas as páginas. Em cima: logótipo,
// pesquisa e a conta; em baixo: a barra dos departamentos.
// Altura total 112px (68 + 44) — as colunas que ficam presas no ecrã
// (md:top-[...]) contam com este valor.
const INK = "#2B1A10";
const BROWN = "#4A2E0A";
const FLAME = "#E8531F";

const useLiveCount = () =>
  useQuery({
    queryKey: ["live_count_active"],
    queryFn: async () => {
      const { count } = await (supabase as any)
        .from("live_streams")
        .select("*", { count: "exact", head: true })
        .eq("status", "live");
      return count || 0;
    },
    refetchInterval: 20000,
  });

const useCartCount = (userId?: string) =>
  useQuery({
    queryKey: ["cart_count", userId],
    queryFn: async () => {
      if (!userId) return 0;
      const { count } = await supabase
        .from("cart_items")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId);
      return count || 0;
    },
    enabled: !!userId,
    refetchInterval: 15000,
  });

const Bola = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full text-white text-[10px] font-bold flex items-center justify-center" style={{ background: FLAME }}>
      {n > 9 ? "9+" : n}
    </span>
  ) : null;

// Um botão da direita: ícone em cima e legenda pequena por baixo
const Atalho = ({ nome, onClick, badge, children, aberto }: { nome: string; onClick: () => void; badge?: number; children: React.ReactNode; aberto?: boolean }) => (
  <button type="button" onClick={onClick} aria-label={nome} aria-expanded={aberto}
    className="flex flex-col items-center justify-center gap-0.5 h-14 min-w-[44px] lg:min-w-[62px] px-1 rounded-lg hover:bg-[#F8F1E8] transition-colors">
    <span className="relative flex items-center justify-center h-6">
      {children}
      <Bola n={badge || 0} />
    </span>
    <span className="hidden lg:block text-[11.5px] font-semibold leading-none whitespace-nowrap" style={{ color: INK }}>{nome}</span>
  </button>
);

const DesktopNavbar = () => {
  const navigate = useNavigate();
  const { pathname, search: busca } = useLocation();
  const { user, userDisplayName, signOut } = useAuth();
  const { data: logoUrl } = useSiteSetting("site_logo_url");
  const qc = useQueryClient();

  const termo = pathname === "/pesquisa" ? new URLSearchParams(busca).get("q") || "" : "";
  const [search, setSearch] = useState(termo);
  const [aberto, setAberto] = useState<"" | "cat" | "user" | "notif">("");
  const alternar = (x: "cat" | "user" | "notif") => setAberto((a) => (a === x ? "" : x));

  useEffect(() => { setSearch(termo); setAberto(""); }, [pathname, termo]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(""); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const { data: cats = [] } = useCategories();
  const { data: cartCount = 0 } = useCartCount(user?.id);
  const { data: liveCount = 0 } = useLiveCount();

  const { data: isAffiliate } = useQuery({
    queryKey: ["is_affiliate", user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any).from("affiliates").select("id").eq("user_id", user!.id).maybeSingle();
      return !!data;
    },
    enabled: !!user,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["navbar_notifications", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await (supabase as any)
        .from("notifications").select("*").eq("user_id", user.id)
        .order("created_at", { ascending: false }).limit(20);
      return data || [];
    },
    enabled: !!user,
    refetchInterval: 30000,
  });
  const unread = notifications.filter((n: any) => !n.is_read).length;

  const markAllRead = async () => {
    if (!user) return;
    await (supabase as any).from("notifications").update({ is_read: true })
      .eq("user_id", user.id).eq("is_read", false);
    qc.invalidateQueries({ queryKey: ["navbar_notifications", user.id] });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) navigate(`/pesquisa?q=${encodeURIComponent(search.trim())}`);
  };

  // Pesquisa por foto (câmera ou galeria) — sem "capture" para o browser
  // mostrar as duas opções quando aplicável.
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [pesquisandoFoto, setPesquisandoFoto] = useState(false);
  const handleCameraChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPesquisandoFoto(true);
    try {
      const { base64, mimeType } = await fileToImageSearchPayload(file);
      navigate("/pesquisa?modo=imagem", { state: { imageBase64: base64, mimeType } });
    } catch (err) {
      console.error("Erro ao preparar foto para pesquisa:", err);
      alert("Não foi possível ler a foto. Tenta novamente.");
    }
    setPesquisandoFoto(false);
  };

  const ir = (para: string) => { setAberto(""); navigate(para); };
  const caminhoCat = (c: any) => `/categoria/${encodeURIComponent(c.slug || c.name)}`;

  // Colunas do menu "Todas as categorias": um departamento por coluna, com as suas categorias
  const colunas = DEPARTAMENTOS.map((d) => {
    const mae = (cats as any[]).find((c) => c.slug === d.slug);
    return { d, filhas: mae ? (cats as any[]).filter((c) => c.parent_id === mae.id) : [] };
  });
  const maes = new Set(colunas.map(({ d }) => (cats as any[]).find((c) => c.slug === d.slug)?.id).filter(Boolean));
  const outras = (cats as any[]).filter((c) => !c.parent_id && !maes.has(c.id));

  const separadores: { nome: string; para: string; vivo?: boolean }[] = [
    ...DEPARTAMENTOS.map((d) => ({ nome: d.nome, para: `/departamento/${d.slug}` })),
    { nome: "Promoções", para: "/promocoes" },
    { nome: "Leilão", para: "/leilao" },
    { nome: "Live", para: "/live", vivo: true },
    { nome: "Empresas", para: "/empresas" },
    { nome: "Vendedores", para: "/vendedores" },
    { nome: "Ranking", para: "/ranking" },
  ];

  return (
    <header className="hidden md:block sticky top-0 z-50 w-full bg-white" style={{ boxShadow: "0 2px 12px rgba(43,26,16,0.10)" }}>
      {aberto && <div aria-hidden className="fixed inset-0" onClick={() => setAberto("")} />}

      <div className="relative max-w-[1920px] mx-auto px-4 lg:px-6 h-[68px] flex items-center gap-3 lg:gap-7">
        <Link to="/" aria-label="Zangu Shopping — início" className="flex-shrink-0">
          <img src={logoUrl || zanguLogo} alt="Zangu" className="h-9 lg:h-11 w-auto max-w-[170px] object-contain" />
        </Link>

        <form onSubmit={handleSearch} className="flex-1 min-w-0 flex items-center h-11 rounded-md border-2 bg-white overflow-hidden" style={{ borderColor: INK }}>
          <input
            type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="O que procuras? Telemóvel, ténis, air fryer..." aria-label="Pesquisar no Zangu"
            className="flex-1 min-w-0 h-full px-4 bg-transparent focus:outline-none text-[15px]" style={{ color: INK }}
          />
          <button type="button" onClick={() => cameraInputRef.current?.click()} disabled={pesquisandoFoto}
            title="Pesquisar por foto" aria-label="Pesquisar por foto"
            className="h-full px-3 flex items-center gap-1.5 text-[12.5px] font-bold border-l disabled:opacity-50 hover:bg-[#F8F1E8]" style={{ color: BROWN, borderColor: "#EADFD0" }}>
            <Camera className="w-[18px] h-[18px]" /><span className="hidden xl:inline">Por foto</span>
          </button>
          <button type="submit" aria-label="Procurar" className="h-full px-4 lg:px-6 flex items-center gap-2 text-white text-[14px] font-bold" style={{ background: FLAME }}>
            <Search className="w-[18px] h-[18px]" /><span className="hidden xl:inline">Procurar</span>
          </button>
        </form>
        <input ref={cameraInputRef} type="file" accept="image/*" onChange={handleCameraChange} className="hidden" />

        <button type="button" onClick={() => ir("/entrega-frete")} className="hidden xl:flex items-center gap-2 h-14 px-2 rounded-lg hover:bg-[#F8F1E8] text-left flex-shrink-0">
          <Truck className="w-6 h-6" style={{ color: FLAME }} />
          <span className="leading-tight">
            <span className="block text-[11.5px]" style={{ color: "#8A7360" }}>Entregamos em</span>
            <span className="block text-[13px] font-bold" style={{ color: INK }}>todo o país</span>
          </span>
        </button>

        <div className="flex items-center gap-0.5 lg:gap-1 flex-shrink-0">
          <div className="relative">
            <button type="button" onClick={() => (user ? alternar("user") : ir("/auth"))} aria-expanded={user ? aberto === "user" : undefined}
              className="flex items-center gap-2 h-14 px-2 rounded-lg hover:bg-[#F8F1E8] transition-colors">
              <span className="w-8 h-8 rounded-full flex items-center justify-center text-[14px] font-black text-white" style={{ background: INK }}>
                {user ? userDisplayName.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
              </span>
              <span className="hidden lg:block text-left leading-tight">
                <span className="block text-[11.5px] max-w-[110px] truncate" style={{ color: "#8A7360" }}>{user ? `Olá, ${userDisplayName.split(" ")[0]}` : "Olá! Entrar"}</span>
                <span className="flex items-center gap-0.5 text-[13px] font-bold whitespace-nowrap" style={{ color: INK }}>A minha conta <ChevronDown className="w-3.5 h-3.5" /></span>
              </span>
            </button>
            {aberto === "user" && (
              <div className="absolute right-0 top-full mt-2 w-56 rounded-lg bg-white shadow-2xl border border-[#EADFD0] overflow-hidden py-1.5 z-10">
                {[
                  { label: "Minha conta", path: "/conta" },
                  { label: "Meus pedidos", path: "/pedidos" },
                  { label: "Favoritos", path: "/favoritos" },
                  { label: "Vender", path: "/vender" },
                  { label: "Ajuda", path: "/ajuda" },
                ].map((l) => (
                  <button key={l.label} onClick={() => ir(l.path)} className="w-full text-left px-4 py-2.5 text-[14px] font-medium hover:bg-[#F8F1E8]" style={{ color: INK }}>{l.label}</button>
                ))}
                <div className="border-t border-[#EADFD0] mx-3 my-1" />
                <button onClick={async () => { await signOut(); ir("/"); }} className="w-full text-left px-4 py-2.5 text-[14px] font-medium flex items-center gap-2 text-red-600 hover:bg-red-50">
                  <LogOut className="w-4 h-4" /> Sair
                </button>
              </div>
            )}
          </div>

          {user && (
            <div className="relative">
              <Atalho nome="Avisos" onClick={() => alternar("notif")} badge={unread} aberto={aberto === "notif"}>
                <Bell className="w-6 h-6" style={{ color: INK }} />
              </Atalho>
              {aberto === "notif" && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-lg bg-white shadow-2xl border border-[#EADFD0] overflow-hidden z-10">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#EADFD0]">
                    <span className="text-sm font-black" style={{ color: INK }}>Notificações</span>
                    <div className="flex items-center gap-2">
                      {unread > 0 && <button onClick={markAllRead} className="text-[11px] font-bold underline" style={{ color: FLAME }}>Marcar todas</button>}
                      <button onClick={() => setAberto("")} aria-label="Fechar"><X className="w-4 h-4" style={{ color: INK }} /></button>
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#F1E8DC]">
                    {notifications.length === 0
                      ? <div className="py-8 text-center text-xs text-gray-500">Sem notificações</div>
                      : notifications.map((n: any) => (
                          <button key={n.id} className={`w-full text-left px-4 py-3 hover:bg-[#F8F1E8] ${!n.is_read ? "bg-[#FFF6EC]" : ""}`}
                            onClick={() => { setAberto(""); if (n.link_url) navigate(n.link_url); }}>
                            <p className="text-xs font-bold" style={{ color: INK }}>{n.title}</p>
                            <p className="text-[11px] mt-0.5 line-clamp-2 text-gray-600">{n.message}</p>
                          </button>
                        ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <Atalho nome="Favoritos" onClick={() => ir("/favoritos")}>
            <Heart className="w-6 h-6" style={{ color: INK }} />
          </Atalho>
          <div data-cesto="">
            <Atalho nome="Carrinho" onClick={() => ir("/carrinho")} badge={cartCount}>
              <Carro className="h-[26px]" />
            </Atalho>
          </div>
        </div>
      </div>

      <div className="relative text-white" style={{ background: INK }}>
        {/* Na página de produto, as abas com o preço entram aqui ao descer */}
        <div id="zg-barra-extra" className="absolute inset-0 z-[1] empty:hidden" />
        <div className="max-w-[1920px] mx-auto px-4 lg:px-6 h-11 flex items-center gap-2 text-[13.5px] font-semibold">
          <button type="button" onClick={() => alternar("cat")} aria-expanded={aberto === "cat"}
            className="relative flex items-center gap-2 h-full px-3 -ml-3 flex-shrink-0 hover:bg-white/10">
            <LayoutGrid className="w-4 h-4" /> Todas as categorias
            <ChevronDown className={`w-4 h-4 transition-transform ${aberto === "cat" ? "rotate-180" : ""}`} />
          </button>
          <span aria-hidden className="w-px h-5 bg-white/25 flex-shrink-0" />
          <nav aria-label="Departamentos" className="flex-1 min-w-0 h-full flex items-center gap-0.5 xl:gap-1.5 overflow-x-auto scrollbar-hide">
            {separadores.map((s) => {
              const activo = pathname === s.para;
              return (
                <button key={s.para} type="button" onClick={() => ir(s.para)} aria-current={activo ? "page" : undefined}
                  className="relative flex-shrink-0 h-full px-2.5 whitespace-nowrap border-b-[3px] hover:bg-white/10" style={{ borderColor: activo ? FLAME : "transparent" }}>
                  {s.nome}
                  {s.vivo && liveCount > 0 && (
                    <span className="ml-1.5 inline-flex min-w-[16px] h-4 px-1 rounded-full bg-[#E53935] text-[9px] font-black items-center justify-center align-middle">{liveCount > 9 ? "9+" : liveCount}</span>
                  )}
                </button>
              );
            })}
          </nav>
          <button type="button" onClick={() => ir(isAffiliate ? "/vender" : "/criar-loja")}
            className="hidden lg:flex flex-shrink-0 items-center gap-1.5 h-8 px-3.5 rounded-md text-[13px] font-bold" style={{ background: "#FFC24B", color: INK }}>
            <Store className="w-4 h-4" /> {isAffiliate ? "Vender" : "Abrir loja"}
          </button>
        </div>
      </div>

      {aberto === "cat" && (
        <div className="absolute left-0 right-0 top-full bg-white border-t border-[#EADFD0] shadow-2xl">
          <div className="max-w-[1920px] mx-auto px-4 lg:px-6 py-6 grid grid-cols-3 lg:grid-cols-6 gap-6 max-h-[calc(100vh-130px)] overflow-y-auto">
            {colunas.map(({ d, filhas }) => (
              <div key={d.slug} className="min-w-0">
                <button onClick={() => ir(`/departamento/${d.slug}`)} className="text-[15px] font-extrabold text-left hover:underline" style={{ color: INK }}>{d.nome}</button>
                <ul className="mt-2 space-y-1.5">
                  {filhas.map((c: any) => (
                    <li key={c.id}><button onClick={() => ir(caminhoCat(c))} className="text-[13.5px] text-left hover:underline hover:text-[#E8531F]" style={{ color: "#5b4a3c" }}>{c.name}</button></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-[#EADFD0]">
            <div className="max-w-[1920px] mx-auto px-4 lg:px-6 py-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13.5px]" style={{ color: "#5b4a3c" }}>
              {outras.map((c: any) => <button key={c.id} onClick={() => ir(caminhoCat(c))} className="hover:underline">{c.name}</button>)}
              <button onClick={() => ir("/seja-fornecedor")} className="hover:underline">Seja fornecedor</button>
              <button onClick={() => ir("/categorias")} className="ml-auto font-bold hover:underline" style={{ color: FLAME }}>Ver todas as categorias →</button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default DesktopNavbar;
