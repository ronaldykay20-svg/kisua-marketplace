import { useState } from "react";
import { Shield, Users, Search, Plus, Trash2, Crown, Store, ShieldCheck, Megaphone, Truck, Banknote } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole, AppRole, TEAM_ROLES } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import ConfirmPasswordModal from "@/components/admin/ConfirmPasswordModal";

export const roleBadge: Record<string, { label: string; plural: string; color: string; icon: any }> = {
  admin: { label: "Admin", plural: "Admins", color: "bg-red-500/10 text-red-500 border-red-500/20", icon: Crown },
  moderator: { label: "Moderador", plural: "Moderadores", color: "bg-amber-500/10 text-amber-500 border-amber-500/20", icon: Shield },
  user: { label: "Utilizador", plural: "Utilizadores", color: "bg-primary/10 text-primary border-primary/20", icon: Users },
  // ── Cargos da equipa ──────────────────────────────────────────────────
  operacoes:  { label: "Operações", plural: "Operações",  color: "bg-orange-500/10 text-orange-500 border-orange-500/20", icon: ShieldCheck },
  financeiro: { label: "Financeiro", plural: "Financeiro", color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", icon: Banknote },
  logistica:  { label: "Logística", plural: "Logística",  color: "bg-sky-500/10 text-sky-500 border-sky-500/20", icon: Truck },
  parceiros:  { label: "Parceiros", plural: "Parceiros",  color: "bg-purple-500/10 text-purple-500 border-purple-500/20", icon: Store },
  marketing:  { label: "Marketing", plural: "Marketing",  color: "bg-pink-500/10 text-pink-500 border-pink-500/20", icon: Megaphone },
};

const AdminRolesTab = () => {
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [pendingRoleAssignment, setPendingRoleAssignment] = useState<AppRole | null>(null);

  const { data: allRoles = [], isLoading } = useQuery({
    queryKey: ["admin_all_roles"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_user_roles_overview");
      if (error) throw error;
      // Mantém a mesma forma que o resto do código já espera: r.id, r.role,
      // r.user_id, r.profiles.full_name — só troca a fonte dos dados.
      return (data || []).map((r: any) => ({
        id: r.role_id,
        user_id: r.user_id,
        role: r.role,
        profiles: { full_name: r.full_name },
        email: r.email,
      }));
    },
    enabled: isAdmin,
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["admin_profiles", searchTerm],
    queryFn: async () => {
      let q = (supabase as any).from("profiles").select("id, full_name").limit(20);
      if (searchTerm) q = q.ilike("full_name", `%${searchTerm}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    enabled: isAdmin,
  });

  const addRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      const { error } = await (supabase as any)
        .from("user_roles")
        .insert({ user_id: userId, role: role as any });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin_all_roles"] });
      toast.success("Cargo atribuído");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const removeRole = useMutation({
    mutationFn: async (roleId: string) => {
      const { error } = await (supabase as any).from("user_roles").delete().eq("id", roleId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin_all_roles"] });
      toast.success("Cargo removido");
    },
    onError: (e: any) => toast.error(e.message),
  });


  const grouped = allRoles.reduce((acc: any, r: any) => {
    acc[r.role] = acc[r.role] || [];
    acc[r.role].push(r);
    return acc;
  }, {});

  return (
    <>
            {/* Ordem lógica: poder da plataforma primeiro, depois os 5 cargos
                de equipa, "user" por último (é o estado normal, não um cargo
                atribuído por ninguém). */}
            <div className="grid grid-cols-4 lg:grid-cols-8 gap-2 mb-4">
              {(["admin", "moderator", "operacoes", "financeiro", "logistica", "parceiros", "marketing", "user"] as const).map(role => {
                const info = roleBadge[role];
                return (
                  <div key={role} className={`rounded-xl border p-3 text-center ${info.color}`}>
                    <info.icon className="w-5 h-5 mx-auto mb-1" />
                    <p className="text-lg font-bold">{grouped[role]?.length || 0}</p>
                    <p className="text-[10px]">{info.plural}</p>
                  </div>
                );
              })}
            </div>
            <div className="bg-card rounded-xl border border-border p-4 mb-4">
              <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <Plus className="w-4 h-4" /> Atribuir Cargo
              </h2>
              <p className="text-[11px] text-muted-foreground mb-3">
                Podes atribuir mais do que um cargo à mesma pessoa (ex: Financeiro + Logística) — basta clicar em mais do que um botão abaixo.
              </p>
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Procurar utilizador..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-muted border border-border text-base md:text-sm text-foreground"
                />
              </div>
              {searchTerm && profiles.length > 0 && (
                <div className="bg-muted rounded-lg border border-border mb-3 max-h-32 overflow-y-auto">
                  {profiles.map((p: any) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedUserId(p.id);
                        setSearchTerm(p.full_name || p.id.slice(0, 8));
                      }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-accent transition ${
                        selectedUserId === p.id ? "bg-accent" : ""
                      }`}
                    >
                      {p.full_name || p.id.slice(0, 8)}
                    </button>
                  ))}
                </div>
              )}
              {selectedUserId && (
                <>
                  <p className="text-[10px] font-bold text-muted-foreground mb-1.5 mt-1">Poder da plataforma</p>
                  <div className="flex gap-2 mb-3">
                    {(["admin", "moderator", "user"] as const).map(role => (
                      <button
                        key={role}
                        onClick={() => setPendingRoleAssignment(role)}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold border ${roleBadge[role].color}`}
                      >
                        {roleBadge[role].label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] font-bold text-muted-foreground mb-1.5">Cargos de equipa (podes escolher mais do que um)</p>
                  <div className="grid grid-cols-2 gap-2">
                    {TEAM_ROLES.map(role => (
                      <button
                        key={role}
                        onClick={() => setPendingRoleAssignment(role)}
                        className={`py-2 rounded-lg text-xs font-bold border ${roleBadge[role].color}`}
                      >
                        {roleBadge[role].label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            {pendingRoleAssignment && (
              <ConfirmPasswordModal
                actionLabel={`Dar o cargo "${roleBadge[pendingRoleAssignment].label}" a ${searchTerm || "esta pessoa"}`}
                onConfirm={() => addRole.mutate({ userId: selectedUserId, role: pendingRoleAssignment })}
                onClose={() => setPendingRoleAssignment(null)}
              />
            )}
            {(["admin", "moderator", "operacoes", "financeiro", "logistica", "parceiros", "marketing", "user"] as const).map(role => {
              const items = grouped[role] || [];
              if (!items.length) return null;
              const info = roleBadge[role];
              return (
                <div key={role} className="mb-4">
                  <h3
                    className={`text-sm font-bold mb-2 flex items-center gap-2 ${
                      info.color.split(" ")[1]
                    }`}
                  >
                    <info.icon className="w-4 h-4" /> {info.plural} ({items.length})
                  </h3>
                  <div className="bg-card rounded-xl border border-border divide-y divide-border">
                    {items.map((r: any) => {
                      // Outros cargos de equipa que esta mesma pessoa já tem —
                      // é como "cargo duplo" fica visível sem termos de
                      // duplicar dados: basta olhar para o resto de allRoles.
                      const otherRoles = allRoles.filter(
                        (x: any) => x.user_id === r.user_id && x.id !== r.id && TEAM_ROLES.includes(x.role)
                      );
                      return (
                        <div key={r.id} className="flex items-center justify-between px-4 py-3">
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {r.profiles?.full_name || r.user_id.slice(0, 8)}
                            </p>
                            {r.email && (
                              <p className="text-[10px] text-muted-foreground">{r.email}</p>
                            )}
                            {otherRoles.length > 0 && (
                              <div className="flex items-center gap-1 mt-1 flex-wrap">
                                <span className="text-[9px] text-muted-foreground">também:</span>
                                {otherRoles.map((or: any) => (
                                  <span key={or.id} className={`text-[9px] font-bold px-1.5 py-0.5 rounded-[3px] border ${roleBadge[or.role].color}`}>
                                    {roleBadge[or.role].label}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          {r.user_id !== user?.id && (
                            <button
                              onClick={() => removeRole.mutate(r.id)}
                              className="p-2 rounded-lg hover:bg-destructive/10 text-destructive transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {isLoading && (
        <div className="flex justify-center py-8">
          <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </>
  );
};

export default AdminRolesTab;
