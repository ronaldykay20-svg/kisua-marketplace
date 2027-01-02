import { IMPORTA_LIGADO } from "@/components/importa/ligado";
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BookOpen, ChevronRight, ExternalLink, Home, LayoutGrid, PartyPopper, Shield, X } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import ConfirmPasswordModal from "@/components/admin/ConfirmPasswordModal";
import AdminOverview from "@/components/admin/AdminOverview";
import AdminRolesTab, { roleBadge } from "@/components/admin/AdminRolesTab";
import { GRUPOS, RESUMO, type Seccao } from "@/components/admin/seccoes";
import AdminUsersTab from "@/components/admin/AdminUsersTab";
import AdminAdsTab from "@/components/admin/AdminAdstab";
import AdminLeiloesTab from "@/components/admin/AdminLeiloesTab";
import AdminPartnersTab from "@/components/admin/AdminPartnersTab";
import AdminCategoriesTab from "@/components/admin/AdminCategoriesTab";
import AdminOrdersTab from "@/components/admin/AdminOrdersTab";
import AdminPresentesTab from "@/components/admin/AdminPresentesTab";
import AdminSettingsTab from "@/components/admin/AdminSettingsTab";
import AdminBannersTab from "@/components/admin/AdminBannersTab";
import AdminCartoesBanner from "@/components/admin/AdminCartoesBanner";
import AdminPalco from "@/components/admin/palco/AdminPalco";
import AdminCampanha from "@/components/admin/palco/AdminCampanha";
import AdminEbooks from "@/components/admin/AdminEbooks";
import AdminFreightTab from "@/components/admin/AdminFreightTab";
import AdminFreightCompaniesTab from "@/components/admin/AdminFreightCompaniesTab";
import AdminFreeShippingTab from "@/components/admin/AdminFreeShippingTab";
import AdminSuppliersTab from "@/components/admin/AdminSuppliersTab";
import AdminProductImportTab from "@/components/admin/AdminProductImportTab";
import ImportarLojas from "@/components/admin/ImportarLojas";
import ComprasOrigem from "@/components/admin/ComprasOrigem";
import ImportaAdmin from "@/components/admin/ImportaAdmin";
import AdminPaymentReviewTab from "@/components/admin/AdminPaymentReviewTab";
import CouponManagerTab from "@/components/coupons/CouponManagerTab";
import AdminAnalyticsTab from "@/components/admin/AdminAnalyticsTab";
import AdminPageInteractionsTab from "@/components/admin/AdminPageInteractionsTab";
import AdminMarketingApprovalsTab from "@/components/admin/AdminMarketingApprovalsTab";
import TabManualModal, { TAB_MANUALS } from "@/components/admin/TabManuals";

const AdminPanel = () => {
  const { isAdmin, allowedAdminTabs, hasDualRole, roles, loading: roleLoading } = useUserRole();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [showManual, setShowManual] = useState(false);
  const [staffConfirmed, setStaffConfirmed] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);

  // O que cada pessoa pode ver: o admin vê tudo; a equipa só a união das
  // secções dos seus cargos. Um endereço escrito à mão não dá mais do que isso.
  const grupos = GRUPOS
    .map(g => ({ ...g, seccoes: g.seccoes.filter(s => isAdmin || (!s.rota && allowedAdminTabs.includes(s.key))) }))
    .filter(g => g.seccoes.length > 0);
  const permitidas = grupos.flatMap(g => g.seccoes).filter(s => !s.rota);
  if (isAdmin) permitidas.unshift(RESUMO);

  const pedida = params.get("aba");
  const atual: Seccao | undefined = permitidas.find(s => s.key === pedida) ?? permitidas[0];
  const tab = atual?.key ?? "";

  const abrir = (s: string | Seccao) => {
    const chave = typeof s === "string" ? s : s.key;
    setMenuAberto(false);
    if (typeof s !== "string" && s.rota) return navigate(s.rota);
    setParams(chave === "resumo" ? {} : { aba: chave });
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    if (!menuAberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setMenuAberto(false);
    window.addEventListener("keydown", fechar);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener("keydown", fechar);
    };
  }, [menuAberto]);

  const titulo = isAdmin ? "Administração" : hasDualRole ? "Painel da Equipa" : `Painel de ${roleBadge[roles[0]]?.label || "Equipa"}`;

  const linha = (s: Seccao) => (
    <button key={s.key} onClick={() => abrir(s)} className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[5px] text-[13px] font-semibold text-left ${tab === s.key ? "bg-[#FFF1E6] text-[#B4530A]" : "text-[#2B1A10] hover:bg-[#FAF7F4]"}`}>
      <s.icon className="w-4 h-4 shrink-0" />
      <span className="flex-1">{s.label}</span>
      {s.rota && <ExternalLink className="w-3 h-3 text-[#C9BBA8]" />}
    </button>
  );

  return (
    <div className="zg-admin min-h-screen bg-[#FAF7F4] pb-16 md:pb-10">
      <div className="lg:flex lg:gap-5 lg:max-w-[1400px] lg:mx-auto lg:px-5 lg:pt-5">
        {/* Computador: menu fixo à esquerda */}
        <aside className="hidden lg:block w-[236px] shrink-0">
          <div className="sticky top-[128px] max-h-[calc(100vh-148px)] overflow-y-auto bg-white border border-[#EFE7DC] rounded-[6px]">
            <div className="flex items-center gap-2 px-4 py-3 text-white" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>
              <Shield className="w-4 h-4" />
              <span className="text-sm font-bold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{titulo}</span>
            </div>
            <nav className="p-2">
              {isAdmin && linha(RESUMO)}
              {grupos.map(g => (
                <div key={g.nome} className="mt-3">
                  <p className="px-2.5 mb-1 text-[10px] font-bold uppercase tracking-wide text-[#9A8878]">{g.nome}</p>
                  {g.seccoes.map(linha)}
                </div>
              ))}
            </nav>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          {/* Telemóvel: cabeçalho com o botão das secções */}
          <div className="lg:hidden sticky md:static top-0 z-40 text-white px-3 py-3 flex items-center gap-3" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>
            <button onClick={() => navigate("/")} aria-label="Voltar à loja" className="md:hidden w-9 h-9 shrink-0 flex items-center justify-center rounded-[5px] bg-white/15">
              <Home className="w-4 h-4" />
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] opacity-80 flex items-center gap-1"><Shield className="w-3 h-3" /> {titulo}</p>
              <h1 className="text-lg font-bold leading-tight truncate text-white" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{atual?.label}</h1>
            </div>
            <button onClick={() => setMenuAberto(true)} aria-expanded={menuAberto} className="flex items-center gap-1.5 px-3 py-2 rounded-[5px] bg-white text-[#6e2718] text-xs font-bold">
              <LayoutGrid className="w-4 h-4" /> Secções
            </button>
          </div>

          <div className="px-3 py-3 lg:p-0">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h1 className="hidden lg:block text-[22px] font-bold text-[#2B1A10]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{atual?.label}</h1>
                <p className="text-[13px] text-[#7A6A5B]">{atual?.desc}</p>
              </div>
              {!isAdmin && TAB_MANUALS[tab] && (
                <button onClick={() => setShowManual(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[#FFF1E6] text-[#B4530A] text-xs font-bold">
                  <BookOpen className="w-3.5 h-3.5" /> Manual
                </button>
              )}
            </div>

            {!isAdmin && !hasDualRole && roles[0] && (
              <div className="flex items-start gap-2 bg-white border border-[#F6D3B5] rounded-[6px] p-3 mb-3">
                <PartyPopper className="w-4 h-4 text-[#B4530A] flex-shrink-0 mt-0.5" />
                <p className="text-xs text-foreground">
                  <span className="font-black">Parabéns pela promoção a {roleBadge[roles[0]]?.label}!</span>{" "}
                  Este é o teu painel. Sempre que tiveres dúvidas, toca em <span className="font-bold">Manual</span>.
                </p>
              </div>
            )}

            <div key={tab} className="zg-admin-corpo">
              {tab === "resumo"       && <AdminOverview abrir={abrir} />}
              {tab === "utilizadores" && <AdminUsersTab />}
              {tab === "cargos"       && <AdminRolesTab />}
              {tab === "analytics"    && <AdminAnalyticsTab />}
              {tab === "interacoes"   && <AdminPageInteractionsTab />}
              {tab === "categorias"   && <AdminCategoriesTab />}
              {tab === "publicidade"  && <AdminAdsTab />}
              {tab === "encomendas"   && <AdminOrdersTab />}
              {tab === "pagamentos"   && <AdminPaymentReviewTab />}
              {tab === "compras"      && <ComprasOrigem />}
              {IMPORTA_LIGADO && tab === "importa" && isAdmin && <ImportaAdmin />}
              {tab === "banners"      && <>{isAdmin && <AdminCartoesBanner />}<AdminBannersTab /></>}
              {tab === "palco" && isAdmin && <><AdminPalco /><AdminCampanha /></>}
              {tab === "ebooks" && isAdmin && <AdminEbooks />}
              {tab === "presentes"    && <AdminPresentesTab />}
              {tab === "definicoes"   && <AdminSettingsTab />}
              {tab === "leiloes"      && <AdminLeiloesTab />}
              {tab === "aprovacoes"   && <AdminMarketingApprovalsTab />}
              {tab === "frete"        && <AdminFreightTab />}
              {tab === "frete_gratis" && <AdminFreeShippingTab />}
              {tab === "frete_empresas" && <AdminFreightCompaniesTab />}
              {tab === "fornecedores" && <AdminSuppliersTab />}
              {tab === "importar_produtos" && <AdminProductImportTab />}
              {tab === "importar_lojas" && isAdmin && <ImportarLojas />}
              {tab === "cupons"       && <CouponManagerTab scope="platform" ownerId={null} heading="Cupões da Plataforma" />}
              {(tab === "vendedores" || tab === "empresas" || tab === "pedidos") && <AdminPartnersTab parte={tab} />}
            </div>
          </div>
        </main>
      </div>

      {/* Telemóvel: todas as secções, em grelha, por cima da página */}
      {menuAberto && (
        <div role="dialog" aria-label="Secções do painel" className="lg:hidden fixed inset-0 z-[60] bg-[#FAF7F4] overflow-y-auto overscroll-contain">
          <div className="sticky top-0 z-10 flex items-center justify-between bg-white border-b border-[#EFE7DC] px-3 py-3">
            <span className="text-base font-bold text-[#2B1A10]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Secções do painel</span>
            <button onClick={() => setMenuAberto(false)} aria-label="Fechar" className="w-9 h-9 flex items-center justify-center rounded-[5px] bg-[#FFF1E6] text-[#B4530A]">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-3 pb-10 space-y-4">
            {isAdmin && (
              <button onClick={() => abrir(RESUMO)} className={`w-full flex items-center gap-3 p-3 rounded-[6px] border text-left ${tab === "resumo" ? "border-[#F97316] bg-[#FFF8F1]" : "border-[#EFE7DC] bg-white"}`}>
                <RESUMO.icon className="w-5 h-5 text-[#B4530A]" />
                <span className="flex-1 text-sm font-bold text-[#2B1A10]">Resumo</span>
                <ChevronRight className="w-4 h-4 text-[#C9BBA8]" />
              </button>
            )}
            {grupos.map(g => (
              <div key={g.nome}>
                <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#9A8878] mb-1.5">{g.nome}</h3>
                <div className="grid grid-cols-3 gap-2">
                  {g.seccoes.map(s => (
                    <button key={s.key} onClick={() => abrir(s)} className={`relative flex flex-col items-center gap-1.5 px-1 py-3 rounded-[6px] border text-center active:scale-95 transition ${tab === s.key ? "border-[#F97316] bg-[#FFF8F1]" : "border-[#EFE7DC] bg-white"}`}>
                      {s.rota && <ExternalLink className="absolute top-1.5 right-1.5 w-3 h-3 text-[#C9BBA8]" />}
                      <s.icon className="w-5 h-5 text-[#B4530A]" />
                      <span className="text-[11.5px] leading-tight font-semibold text-[#2B1A10]">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showManual && <TabManualModal tabKey={tab} onClose={() => setShowManual(false)} />}

      {/* Portão de password: quem tem um cargo de equipa (não-admin) tem de
          confirmar a password antes de poder alterar fosse o que fosse no
          painel — uma vez por sessão, não em cada clique. As alterações em
          si ficam sempre registadas para o Admin confirmar depois (ver
          marketing_change_log / aba "Aprovações"). */}
      {!roleLoading && !isAdmin && roles.length > 0 && !staffConfirmed && (
        <ConfirmPasswordModal
          actionLabel={`entrar no teu painel de ${roleBadge[roles[0]]?.label || "equipa"} e poder fazer alterações`}
          onConfirm={() => setStaffConfirmed(true)}
          onClose={() => navigate("/")}
        />
      )}
    </div>
  );
};

export default AdminPanel;
