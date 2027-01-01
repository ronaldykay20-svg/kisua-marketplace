import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ShoppingBag, Banknote, UserCheck, UsersRound, Package, Store, CheckCircle, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as any;

// Só conta linhas (head: true), não descarrega nada.
const contar = async (tabela: string, filtro?: (q: any) => any): Promise<number> => {
  let q = db.from(tabela).select("id", { count: "exact", head: true });
  if (filtro) q = filtro(q);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
};

const numero = (n: number | undefined) => (n === undefined ? "…" : n.toLocaleString("pt-PT"));

const Numero = ({ icon: Icon, rotulo, valor, onClick }: { icon: LucideIcon; rotulo: string; valor?: number; onClick: () => void }) => (
  <button onClick={onClick} className="text-left bg-white border border-[#EFE7DC] rounded-[6px] p-3 lg:p-4 active:scale-[0.98] hover:border-[#F6D3B5] transition">
    <span className="flex items-center justify-between">
      <span className="w-8 h-8 rounded-[5px] bg-[#FFF1E6] text-[#B4530A] flex items-center justify-center">
        <Icon className="w-4 h-4" />
      </span>
      <ChevronRight className="w-4 h-4 text-[#C9BBA8]" />
    </span>
    <span className="block mt-2 text-2xl font-extrabold text-[#2B1A10] tabular-nums" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
      {numero(valor)}
    </span>
    <span className="block text-[12px] leading-tight text-[#7A6A5B]">{rotulo}</span>
  </button>
);

const AdminOverview = ({ abrir }: { abrir: (aba: string) => void }) => {
  const { data: n } = useQuery({
    queryKey: ["admin_resumo"],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const pendente = (q: any) => q.eq("status", "pending");
      // Cada número é pedido à parte: se um falhar, os outros aparecem na mesma.
      const pedidos = {
        encomendas: contar("orders"),
        porConfirmar: contar("orders", q => q.not("payment_proof_url", "is", null).or("payment_verified.is.null,payment_verified.eq.false")),
        vendedoresPendentes: contar("seller_applications", pendente),
        fornecedoresPendentes: contar("suppliers", pendente),
        afiliadosPendentes: contar("dropship_stores", pendente),
        aprovacoes: contar("marketing_change_log", pendente),
        utilizadores: contar("profiles"),
        produtos: contar("products", q => q.eq("is_active", true)),
        lojas: contar("sellers", q => q.eq("is_active", true)),
      };
      const nomes = Object.keys(pedidos) as (keyof typeof pedidos)[];
      const respostas = await Promise.allSettled(Object.values(pedidos));
      return Object.fromEntries(
        nomes.map((k, i) => [k, respostas[i].status === "fulfilled" ? (respostas[i] as PromiseFulfilledResult<number>).value : undefined]),
      ) as Partial<Record<keyof typeof pedidos, number>>;
    },
  });

  const { data: visitas } = useQuery({
    queryKey: ["admin_analytics_overview", 7],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await db.rpc("get_analytics_overview", { p_days: 7 });
      if (error) throw error;
      return data;
    },
  });

  const dias: { day: string; sessions: number }[] = visitas?.sessions_by_day ?? [];
  const maximo = Math.max(1, ...dias.map(d => d.sessions));

  const porTratar = [
    { aba: "pagamentos", um: "comprovativo por confirmar", varios: "comprovativos por confirmar", n: n?.porConfirmar, icon: Banknote },
    { aba: "pedidos", um: "candidatura de vendedor", varios: "candidaturas de vendedor", n: n?.vendedoresPendentes, icon: UserCheck },
    { aba: "fornecedores", um: "fornecedor ou afiliado à espera", varios: "fornecedores e afiliados à espera", n: (n?.fornecedoresPendentes ?? 0) + (n?.afiliadosPendentes ?? 0), icon: Store },
    { aba: "aprovacoes", um: "alteração da equipa por aprovar", varios: "alterações da equipa por aprovar", n: n?.aprovacoes, icon: CheckCircle },
  ].filter(x => (x.n ?? 0) > 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2 lg:gap-3">
        <Numero icon={ShoppingBag} rotulo="Encomendas" valor={n?.encomendas} onClick={() => abrir("encomendas")} />
        <Numero icon={Banknote} rotulo="Pagamentos por confirmar" valor={n?.porConfirmar} onClick={() => abrir("pagamentos")} />
        <Numero icon={Package} rotulo="Produtos à venda" valor={n?.produtos} onClick={() => abrir("categorias")} />
        <Numero icon={Store} rotulo="Lojas activas" valor={n?.lojas} onClick={() => abrir("vendedores")} />
        <Numero icon={UsersRound} rotulo="Utilizadores" valor={n?.utilizadores} onClick={() => abrir("utilizadores")} />
      </div>

      <div className="grid lg:grid-cols-2 gap-3">
        <section className="bg-white border border-[#EFE7DC] rounded-[6px] p-4">
          <h2 className="text-sm font-bold text-[#2B1A10] mb-2">Precisa de ti</h2>
          {n && porTratar.length === 0 && (
            <p className="text-[13px] text-[#7A6A5B] flex items-center gap-2 py-2">
              <CheckCircle className="w-4 h-4 text-[#158A4A]" /> Está tudo em dia.
            </p>
          )}
          {!n && <p className="text-[13px] text-[#7A6A5B] py-2">A contar…</p>}
          <div className="divide-y divide-[#F0E8DD]">
            {porTratar.map(x => (
              <button key={x.aba} onClick={() => abrir(x.aba)} className="w-full flex items-center gap-3 py-2.5 text-left">
                <x.icon className="w-4 h-4 text-[#B4530A] shrink-0" />
                <span className="flex-1 text-[13px] text-[#2B1A10]"><b>{x.n}</b> {x.n === 1 ? x.um : x.varios}</span>
                <span className="text-[12px] font-bold text-[#0053E2]">Ver</span>
              </button>
            ))}
          </div>
        </section>

        <section className="bg-white border border-[#EFE7DC] rounded-[6px] p-4">
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="text-sm font-bold text-[#2B1A10]">Visitas em 7 dias</h2>
            <button onClick={() => abrir("analytics")} className="text-[12px] font-bold text-[#0053E2]">Ver mais</button>
          </div>
          <p className="text-[13px] text-[#7A6A5B]">
            <b className="text-[#2B1A10]">{numero(visitas?.total_sessions)}</b> visitas ·{" "}
            <b className="text-[#2B1A10]">{numero(visitas?.total_page_views)}</b> páginas vistas ·{" "}
            <b className="text-[#2B1A10]">{numero(visitas?.cart_adds)}</b> no carrinho
          </p>
          <div className="mt-3 h-24 flex items-end gap-1.5">
            {dias.map(d => (
              <div key={d.day} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
                <span className="text-[10px] font-bold text-[#2B1A10]">{d.sessions}</span>
                <span className="w-full rounded-t-[3px]" style={{ height: `${Math.max(4, (d.sessions / maximo) * 62)}px`, background: "linear-gradient(180deg,#cf7436,#6e2718)" }} />
                <span className="text-[10px] text-[#7A6A5B]">{d.day.slice(8, 10)}/{d.day.slice(5, 7)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default AdminOverview;
