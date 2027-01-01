import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { classifyNotification, NotificationTone } from "@/lib/notificationStyle";
import { Conta, Esqueleto, Filtros, Vazio } from "@/components/conta/Conta";

type Filtro = NotificationTone | "all" | "novas";
const FILTROS: { id: Filtro; nome: string }[] = [
  { id: "all", nome: "Todas" }, { id: "novas", nome: "Por ler" }, { id: "red", nome: "Urgentes" },
  { id: "amber", nome: "Avisos" }, { id: "blue", nome: "Pedidos" }, { id: "green", nome: "Confirmados" },
];

const grupo = (d: string) => {
  const dias = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  return dias <= 0 ? "Hoje" : dias === 1 ? "Ontem" : dias < 7 ? "Esta semana" : "Antes";
};

const Notificacoes = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState<Filtro>("all");

  const { data: avisos = [], isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("notifications").select("*")
        .eq("user_id", user!.id).order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      return (data || []) as any[];
    },
  });

  const refrescar = () => ["notifications", "notifications_unread"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const marcar = useMutation({
    mutationFn: async (id?: string) => {
      const q = supabase.from("notifications").update({ is_read: true });
      const { error } = id ? await q.eq("id", id) : await q.eq("user_id", user!.id).eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: refrescar,
    onError: () => toast.error("Não deu para marcar como lido."),
  });

  const porLer = avisos.filter((n) => !n.is_read).length;
  const lista = avisos.filter((n) => filtro === "all" || (filtro === "novas" ? !n.is_read : classifyNotification(n).tone === filtro));
  const grupos = lista.reduce<Record<string, any[]>>((a, n) => { (a[grupo(n.created_at)] ||= []).push(n); return a; }, {});

  const abrir = (n: any) => {
    if (!n.is_read) marcar.mutate(n.id);
    if (n.link_url) navigate(n.link_url);
  };

  return (
    <Conta titulo="Notificações" subtitulo={porLer ? `${porLer} por ler` : "Está tudo lido."}
      convite={{ Icone: Bell, texto: "Entra para veres os avisos dos teus pedidos." }}
      accao={porLer > 0 ? (
        <button onClick={() => marcar.mutate(undefined)} className="h-10 px-3 text-[12.5px] font-extrabold text-[#0053E2] flex items-center gap-1"><CheckCheck className="w-4 h-4" /> Ler tudo</button>
      ) : undefined}>
      {isLoading ? <Esqueleto /> : !avisos.length ? (
        <Vazio Icone={Bell} titulo="Sem notificações" texto="Avisamos-te aqui quando um pedido mudar de estado.">
          <Link to="/categorias" className="h-11 px-6 rounded-full bg-[#F97316] text-white text-[14px] font-extrabold flex items-center">Ver produtos</Link>
        </Vazio>
      ) : (
        <>
          <Filtros<Filtro> rotulo="Tipo de aviso" valor={filtro} mudar={setFiltro} opcoes={FILTROS} />
          {!lista.length && <Vazio Icone={Bell} titulo="Nada neste filtro" texto="Experimenta «Todas»." />}
          {Object.entries(grupos).map(([nome, itens]) => (
            <section key={nome} className="mt-2">
              <h2 className="mb-1.5 text-[12px] font-extrabold uppercase tracking-wide text-gray-500">{nome}</h2>
              <div className="space-y-2">
                {itens.map((n) => {
                  const e = classifyNotification(n);
                  return (
                    <button key={n.id} onClick={() => abrir(n)} className={`w-full text-left flex gap-3 rounded-[14px] border p-3 ${n.is_read ? "bg-white border-[#EFE7DC]" : "bg-[#FFF8F1] border-[#F6D3B5]"}`}>
                      <span className={`w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center ${e.iconBg}`}><e.Icon className={`w-[18px] h-[18px] ${e.iconText}`} /></span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className={`text-[13.5px] text-[#2B1A10] ${n.is_read ? "font-semibold" : "font-extrabold"}`}>{n.title}</span>
                          {!n.is_read && <span className="w-2 h-2 flex-shrink-0 rounded-full bg-[#F97316]" aria-label="por ler" />}
                        </span>
                        {n.message && <span className="block text-[12.5px] leading-snug text-[#5b5047]">{n.message}</span>}
                        <span className="block mt-0.5 text-[11px] text-gray-400">{new Date(n.created_at).toLocaleString("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                      </span>
                      {n.link_url && <ChevronRight className="w-4 h-4 self-center flex-shrink-0 text-[#0053E2]" />}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </Conta>
  );
};

export default Notificacoes;
