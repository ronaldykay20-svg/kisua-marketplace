import Carro from "@/components/Carro";
import { Home, Search, Gavel, ShoppingCart, User } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { hasAccess: hasLeiloesAccess } = useFeatureAccess("leiloes");
  const { user } = useAuth();

  const { data: cartCount = 0 } = useQuery({
    queryKey: ["cart_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      const { count } = await supabase
        .from("cart_items")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);
      return count || 0;
    },
    enabled: !!user,
    refetchInterval: 15000,
  });

  const tabs = [
    { icon: Home, label: "Início", path: "/" },
    { icon: Search, label: "Pesquisar", path: "/pesquisa" },
    ...(hasLeiloesAccess ? [{ icon: Gavel, label: "Leilão", path: "/leilao" }] : []),
    { icon: ShoppingCart, label: "Carrinho", path: "/carrinho", badge: cartCount },
    { icon: User, label: "Mim", path: "/conta" },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden border-t-[3px] border-[#F97316]"
      style={{ backgroundColor: "#2B1A10" }}
    >
      <div className="flex items-stretch h-14">
        {tabs.map(tab => {
          const isActive = location.pathname === tab.path;
          return (
            <button
              key={tab.label}
              onClick={() => navigate(tab.path)}
              aria-current={isActive ? "page" : undefined}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform"
            >
              <span data-cesto={tab.path === "/carrinho" ? "" : undefined} className="relative flex items-center justify-center w-11 h-7 rounded-[6px] transition-colors" style={{ background: isActive && tab.path !== "/carrinho" ? "#F97316" : "transparent" }}>
                {tab.path === "/carrinho"
                  ? <Carro tipo={isActive ? "activo" : "carrinho"} className={isActive ? "h-[27px]" : "h-[23px]"} />
                  : <tab.icon className="w-[23px] h-[23px]" style={{ color: isActive ? "#FFFFFF" : "#CDB9A6" }} />}
                {tab.badge > 0 && (
                  <span
                    key={tab.badge}
                    className="zg-pop absolute -top-1 right-0 min-w-[16px] h-4 rounded-full text-white text-[9px] font-black flex items-center justify-center px-1 border border-[#2B1A10]"
                    style={{ background: "#E53935" }}
                  >
                    {tab.badge > 9 ? "9+" : tab.badge}
                  </span>
                )}
              </span>
              <span className="text-[10.5px] font-semibold leading-none" style={{ color: isActive ? "#FFFFFF" : "#CDB9A6" }}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
