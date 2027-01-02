import { Bell, X } from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSettings";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { classifyNotification } from "@/lib/notificationStyle";
import zanguLogo from "@/assets/navbar/zangu-logo.webp";
import CabecalhoMovel from "@/components/CabecalhoMovel";
import MenuLateral from "@/components/MenuLateral";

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

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { data: logoUrl } = useSiteSetting("site_logo_url");
  const qc = useQueryClient();

  useEffect(() => { setMenuOpen(false); setNotifOpen(false); }, [pathname]);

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
  const hasUrgentUnread = notifications.some((n: any) => !n.is_read && classifyNotification(n).tone === "red");

  const markAllRead = async () => {
    if (!user) return;
    await (supabase as any).from("notifications").update({ is_read: true })
      .eq("user_id", user.id).eq("is_read", false);
    qc.invalidateQueries({ queryKey: ["navbar_notifications", user.id] });
  };

  const markOneRead = async (id: string, link_url?: string) => {
    await (supabase as any).from("notifications").update({ is_read: true }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["navbar_notifications", user?.id] });
    if (link_url) { navigate(link_url); setNotifOpen(false); }
  };

  const { data: cartCount = 0 } = useCartCount(user?.id);

  const { data: isAffiliate } = useQuery({
    queryKey: ["is_affiliate", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("affiliates").select("id").eq("user_id", user!.id).maybeSingle();
      return !!data;
    },
    enabled: !!user,
  });

  const fecharMenu = useCallback(() => setMenuOpen(false), []);

  const sand     = "#D4B896";
  const sandDark = "#B8956A";
  const brown    = "#4A2E0A";

  return (
    <>
      <CabecalhoMovel
        logo={logoUrl || zanguLogo}
        unread={unread}
        urgente={hasUrgentUnread}
        cartCount={cartCount}
        onMenu={() => { setMenuOpen(!menuOpen); setNotifOpen(false); }}
        onBell={() => { if (!user) { navigate("/auth"); return; } setNotifOpen(!notifOpen); setMenuOpen(false); }}
        onSearch={(q) => navigate(q ? `/pesquisa?q=${encodeURIComponent(q)}` : "/pesquisa")}
      />

      {/* ══ PAINEL NOTIFICAÇÕES ══ */}
      {notifOpen && user && (
        <div className="fixed inset-0 z-[55]" onClick={() => setNotifOpen(false)}>
          <div
            className="absolute right-2 top-[72px] w-[92vw] max-w-sm bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between px-4 py-3 border-b border-border"
              style={{ background: `linear-gradient(135deg, ${sand}, ${sandDark})` }}
            >
              <div>
                <h3 className="text-sm font-black" style={{ color: brown }}>Notificações</h3>
                {hasUrgentUnread && (
                  <p className="text-[10px] font-bold text-red-600">⚠ Há avisos urgentes por ler</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unread > 0 && (
                  <button onClick={markAllRead} className="text-[10px] font-bold underline" style={{ color: brown }}>
                    Marcar todas como lidas
                  </button>
                )}
                <button onClick={() => setNotifOpen(false)}>
                  <X className="w-4 h-4" style={{ color: brown }} />
                </button>
              </div>
            </div>
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
              {notifications.length === 0 && (
                <div className="py-8 text-center">
                  <Bell className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">Sem notificações</p>
                </div>
              )}
              {notifications.map((n: any) => {
                const style = classifyNotification(n);
                return (
                  <button
                    key={n.id}
                    onClick={() => markOneRead(n.id, n.link_url)}
                    className={`w-full text-left px-4 py-3 hover:bg-muted transition border-l-4 ${style.border} ${!n.is_read ? style.bg : ""}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${style.iconBg}`}>
                        <style.Icon className={`w-4 h-4 ${style.iconText}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className={`text-xs font-bold ${!n.is_read ? style.titleText : "text-foreground"}`}>{n.title}</p>
                          {!n.is_read && <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${style.dot}`} />}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1">
                          {new Date(n.created_at).toLocaleString("pt-AO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══ MENU LATERAL ══ */}
      {menuOpen && <MenuLateral fechar={fecharMenu} afiliado={!!isAffiliate} />}
    </>
  );
};

export default Navbar;
