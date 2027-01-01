import {
  Bell, Boxes, Building2, ChevronRight, CircleHelp, CreditCard, Crown, Heart, LogOut, MapPin, Package, Settings, Shield,
  ShoppingBag, Store, Ticket, Truck, User, type LucideIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useFavorites, useOrders } from "@/hooks/useSupabaseData";
import { supabase } from "@/integrations/supabase/client";
import { fetchWalletCoupons } from "@/lib/coupons";
import { contacto } from "@/lib/telefone";
import { Conta, Progresso, Selo, TITULO, useCapas } from "@/components/conta/Conta";

const ATALHOS: { para: string; nome: string; desc: string; Icone: LucideIcon }[] = [
  { para: "/enderecos", nome: "Endereços", desc: "Onde entregamos", Icone: MapPin },
  { para: "/pagamentos", nome: "Pagamentos", desc: "Como e o que pagaste", Icone: CreditCard },
  { para: "/notificacoes", nome: "Notificações", desc: "Avisos dos pedidos", Icone: Bell },
  { para: "/seguranca", nome: "Segurança", desc: "Palavra-passe e sessões", Icone: Shield },
  { para: "/definicoes", nome: "Definições", desc: "Nome e telefone", Icone: Settings },
  { para: "/ajuda", nome: "Ajuda", desc: "Perguntas e contactos", Icone: CircleHelp },
];

const MinhaConta = () => {
  const navigate = useNavigate();
  const { user, userDisplayName, signOut } = useAuth();
  const { isAdmin, isModerator } = useUserRole();
  const { data: favorites } = useFavorites();
  const { data: orders } = useOrders();
  const { data: cupoes } = useQuery({ queryKey: ["wallet_coupons", user?.id], queryFn: fetchWalletCoupons, enabled: !!user });
  const { data: porLer = 0 } = useQuery({
    queryKey: ["notifications_unread", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user!.id).eq("is_read", false);
      return count || 0;
    },
  });

  // Todas as funções numa só consulta, para os painéis aparecerem juntos.
  const { data: roles, isLoading: rolesLoading } = useQuery({
    queryKey: ["my_account_roles", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [seller, company, supplier, dropship] = await Promise.all([
        supabase.from("sellers").select("id").eq("user_id", user!.id).maybeSingle(),
        supabase.from("company_members").select("id").eq("user_id", user!.id).maybeSingle(),
        supabase.from("suppliers").select("id").eq("user_id", user!.id).maybeSingle(),
        supabase.from("dropship_stores").select("id").eq("user_id", user!.id).maybeSingle(),
      ]);
      return { seller: !!seller.data, company: !!company.data, supplier: !!supplier.data, dropship: !!dropship.data };
    },
  });

  const paineis = [
    roles?.seller && { para: "/painel-vendedor", nome: "Painel do vendedor", desc: "Loja e produtos", Icone: Store },
    roles?.company && { para: "/painel-empresa", nome: "Painel da empresa", desc: "Empresa e equipa", Icone: Building2 },
    roles?.supplier && { para: "/painel-fornecedor", nome: "Painel do fornecedor", desc: "Catálogo e pedidos", Icone: Boxes },
    roles?.dropship && { para: "/painel-dropship", nome: "Painel do afiliado", desc: "Loja de revenda", Icone: ShoppingBag },
    (isModerator || isAdmin) && { para: "/painel-moderador", nome: "Moderação", desc: "Produtos e vendedores", Icone: Shield },
    isAdmin && { para: "/admin", nome: "Administração", desc: "Utilizadores e cargos", Icone: Crown },
    (roles?.seller || roles?.company || roles?.supplier || roles?.dropship) && { para: "/central-pedidos", nome: "Central de pedidos", desc: "Vendas e avisos", Icone: Truck },
  ].filter(Boolean) as { para: string; nome: string; desc: string; Icone: LucideIcon }[];

  const emCurso = orders?.find((o: any) => !["delivered", "cancelled"].includes(o.status));
  const { data: capas = {} } = useCapas((emCurso?.order_items || []).map((i: any) => i.product_id));

  const numeros = [
    { n: orders?.length, nome: "Pedidos", para: "/pedidos", Icone: Package },
    { n: favorites?.length, nome: "Favoritos", para: "/favoritos", Icone: Heart },
    { n: cupoes?.filter((c: any) => !c.is_used).length, nome: "Cupões", para: "/cupoes", Icone: Ticket },
  ];

  const sair = async () => {
    await signOut();
    toast.success("Sessão terminada.");
    navigate("/");
  };

  return (
    <Conta exigeSessao={false}>
      <div className="rounded-[16px] text-white p-4 md:p-6" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>
        <div className="flex items-center gap-3">
          <span className="w-14 h-14 flex-shrink-0 rounded-full bg-white text-[#B4530A] flex items-center justify-center text-[24px] font-extrabold">
            {user ? userDisplayName.charAt(0).toUpperCase() : <User className="w-7 h-7" />}
          </span>
          <div className="flex-1 min-w-0">
            <h1 className="text-[20px] md:text-[26px] font-extrabold leading-tight truncate" style={TITULO}>Olá, {user ? userDisplayName : "visitante"}</h1>
            <p className="text-[12.5px] text-white/85 truncate">{user ? contacto(user.email) : "Entra para veres os teus pedidos e favoritos."}</p>
          </div>
          {user
            ? <Link to="/definicoes" className="h-9 px-3.5 rounded-full bg-white/15 text-[12.5px] font-extrabold flex items-center">Editar</Link>
            : <Link to="/auth" className="h-10 px-5 rounded-full bg-white text-[#B4530A] text-[13px] font-extrabold flex items-center">Entrar</Link>}
        </div>
        {user && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {numeros.map(({ n, nome, para, Icone }) => (
              <Link key={nome} to={para} className="rounded-[12px] bg-white/10 py-2.5 flex flex-col items-center active:bg-white/25 md:hover:bg-white/20">
                <span className="text-[22px] font-extrabold leading-none tabular-nums">{n ?? "…"}</span>
                <span className="mt-1 flex items-center gap-1 text-[11.5px] font-bold text-white/85"><Icone className="w-3.5 h-3.5" /> {nome}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {user && porLer > 0 && (
        <Link to="/notificacoes" className="mt-2.5 flex items-center gap-3 rounded-[14px] border border-[#F6D3B5] bg-[#FFF8F1] p-3">
          <Bell className="w-5 h-5 text-[#E8531F]" />
          <span className="flex-1 text-[13.5px] font-bold text-[#2B1A10]">Tens {porLer} {porLer === 1 ? "aviso por ler" : "avisos por ler"}</span>
          <ChevronRight className="w-4 h-4 text-[#0053E2]" />
        </Link>
      )}

      {emCurso && (
        <Link to={`/pedido/${emCurso.id}`} className="mt-2.5 block rounded-[14px] border border-[#EFE7DC] bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] font-extrabold text-[#2B1A10]">Pedido em curso</p>
            <Selo s={emCurso.status} />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {(emCurso.order_items || []).slice(0, 4).map((i: any) => (
              <span key={i.id} className="w-14 h-14 rounded-[8px] border border-[#F0E8DD] bg-white overflow-hidden">
                <img src={capas[i.product_id]?.url || i.image_url || "/placeholder.svg"} alt="" className="w-full h-full object-contain" />
              </span>
            ))}
            <span className="ml-auto text-[12.5px] font-extrabold text-[#0053E2]">Acompanhar</span>
          </div>
          <div className="mt-3"><Progresso s={emCurso.status} /></div>
        </Link>
      )}

      {user && rolesLoading && <div className="mt-2.5 h-24 rounded-[14px] bg-[#F6F2EC] animate-pulse" />}
      {user && !rolesLoading && paineis.length > 0 && (
        <section aria-label="Gestão" className="mt-5">
          <h2 className="mb-2 text-[17px] font-extrabold text-[#2B1A10]" style={TITULO}>Gestão</h2>
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
            {paineis.map(({ para, nome, desc, Icone }) => (
              <Link key={para} to={para} className="rounded-[14px] bg-[#2B1A10] text-white p-3.5 active:opacity-90">
                <Icone className="w-6 h-6 text-[#F9A05A]" />
                <p className="mt-2 text-[13.5px] font-extrabold leading-tight">{nome}</p>
                <p className="text-[11.5px] text-[#d9bfa5]">{desc}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-label="A minha conta" className="mt-5">
        <h2 className="mb-2 text-[17px] font-extrabold text-[#2B1A10]" style={TITULO}>A minha conta</h2>
        <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
          {ATALHOS.map(({ para, nome, desc, Icone }) => (
            <Link key={para} to={para} className="rounded-[14px] border border-[#EFE7DC] bg-white p-3.5 active:bg-[#FFF8F1] md:hover:border-[#F97316]">
              <span className="w-10 h-10 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-5 h-5" /></span>
              <p className="mt-2 text-[14px] font-extrabold leading-tight text-[#2B1A10]">{nome}</p>
              <p className="text-[12px] text-gray-500">{desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {(!user || (roles && !roles.seller && !roles.company)) && (
        <Link to="/criar-loja" className="mt-3 flex items-center gap-3 rounded-[14px] border border-dashed border-[#F97316] bg-[#FFF8F1] p-3.5">
          <Store className="w-7 h-7 text-[#E8531F]" />
          <span className="flex-1"><span className="block text-[14px] font-extrabold text-[#2B1A10]">Começa a vender no Zangu</span><span className="block text-[12px] text-gray-500">Abre a tua loja; publicar é grátis.</span></span>
          <ChevronRight className="w-4 h-4 text-[#0053E2]" />
        </Link>
      )}

      {user && (
        <button onClick={sair} className="mt-4 w-full h-12 rounded-full border border-[#F5CFD2] bg-white text-[#A5121F] text-[14px] font-extrabold flex items-center justify-center gap-2">
          <LogOut className="w-4 h-4" /> Sair da conta
        </button>
      )}
    </Conta>
  );
};

export default MinhaConta;
