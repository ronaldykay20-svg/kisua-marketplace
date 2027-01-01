import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Loader2, Package, RotateCw, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useOrders } from "@/hooks/useSupabaseData";
import { supabase } from "@/integrations/supabase/client";
import { kz, semExemplo } from "@/components/home/dados";
import { Conta, Esqueleto, Filtros, Progresso, Selo, useCapas, Vazio } from "@/components/conta/Conta";

type Aba = "todos" | "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "todos", nome: "Todos" }, { id: "pending", nome: "Pendentes" }, { id: "confirmed", nome: "Confirmados" },
  { id: "shipped", nome: "A caminho" }, { id: "delivered", nome: "Entregues" }, { id: "cancelled", nome: "Cancelados" },
];

// Volta a pôr no carrinho tudo o que veio num pedido.
export const useRepetir = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async (itens: { product_id: string | null; quantity: number; variant_id?: string | null }[]) => {
      let postos = 0;
      for (const i of itens) {
        if (!i.product_id) continue;
        const { data: existe } = await supabase.from("cart_items").select("id,quantity")
          .eq("user_id", user!.id).eq("product_id", i.product_id).maybeSingle();
        const { error } = existe
          ? await supabase.from("cart_items").update({ quantity: existe.quantity + Number(i.quantity) }).eq("id", existe.id)
          : await (supabase as any).from("cart_items").insert({ user_id: user!.id, product_id: i.product_id, quantity: Number(i.quantity), ...(i.variant_id ? { variant_id: i.variant_id } : {}) });
        if (!error) postos++;
      }
      if (!postos) throw new Error("vazio");
      return postos;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cart"] });
      toast.success("Produtos no carrinho.");
      navigate("/carrinho");
    },
    onError: () => toast.error("Estes produtos já não estão disponíveis."),
  });
};

const dia = (d: string) => new Date(d).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" });

const Pedidos = () => {
  const { data: orders = [], isLoading, isError, refetch } = useOrders();
  const [aba, setAba] = useState<Aba>("todos");
  const [procura, setProcura] = useState("");
  const repetir = useRepetir();
  const { data: capas = {} } = useCapas(orders.flatMap((o: any) => (o.order_items || []).map((i: any) => i.product_id)));

  const nome = (i: any) => semExemplo(capas[i.product_id]?.title || i.title || i.product_title || "Produto");
  const q = procura.trim().toLowerCase();
  const lista = orders.filter((o: any) =>
    (aba === "todos" || o.status === aba) &&
    (!q || `${o.order_number} ${(o.order_items || []).map(nome).join(" ")}`.toLowerCase().includes(q)));

  return (
    <Conta titulo="Os meus pedidos" subtitulo={orders.length ? `${orders.length} no total` : undefined}
      convite={{ Icone: Package, texto: "Entra para acompanhares as tuas encomendas." }}>
      {isLoading ? <Esqueleto /> : isError ? (
        <Vazio Icone={Package} titulo="Não conseguimos carregar" texto="Vê a tua ligação e tenta de novo.">
          <button onClick={() => refetch()} className="h-11 px-6 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold">Tentar de novo</button>
        </Vazio>
      ) : !orders.length ? (
        <Vazio Icone={Package} titulo="Ainda não tens pedidos" texto="Quando comprares, cada passo aparece aqui.">
          <Link to="/categorias" className="h-11 px-6 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold flex items-center">Começar a comprar</Link>
          <Link to="/promocoes" className="h-11 px-6 rounded-[4px] border border-[#E5DACB] text-[#3D1C08] text-[14px] font-extrabold flex items-center">Ver promoções</Link>
        </Vazio>
      ) : (
        <>
          <label className="flex items-center gap-2 h-11 px-3.5 rounded-[4px] border border-[#E5DACB] bg-white">
            <Search className="w-4 h-4 text-[#8a6a4a]" />
            <input value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="Procurar por produto ou número" aria-label="Procurar nos pedidos" className="flex-1 min-w-0 bg-transparent text-[16px] md:text-[14px] focus:outline-none" />
          </label>
          <Filtros<Aba> rotulo="Estado do pedido" valor={aba} mudar={setAba}
            opcoes={ABAS.map((a) => ({ ...a, n: a.id === "todos" ? orders.length : orders.filter((o: any) => o.status === a.id).length }))} />

          {!lista.length ? (
            <Vazio Icone={Package} titulo="Nada aqui" texto="Não há pedidos neste filtro.">
              <button onClick={() => { setAba("todos"); setProcura(""); }} className="h-11 px-6 rounded-[4px] border border-[#E5DACB] text-[#3D1C08] text-[14px] font-extrabold">Ver todos</button>
            </Vazio>
          ) : (
            <div className="space-y-2.5">
              {lista.map((o: any) => {
                const itens = o.order_items || [];
                return (
                  <article key={o.id} className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
                    <Link to={`/pedido/${o.id}`} className="block">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-extrabold text-[#2B1A10] truncate">{o.order_number || `Pedido ${o.id.slice(0, 8)}`}</p>
                          <p className="text-[11.5px] text-gray-500">{dia(o.created_at)}</p>
                        </div>
                        <Selo s={o.status} />
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        {itens.slice(0, 3).map((i: any) => (
                          <span key={i.id} className="w-16 h-16 flex-shrink-0 rounded-[8px] border border-[#F0E8DD] overflow-hidden">
                            <img src={capas[i.product_id]?.url || i.image_url || "/placeholder.svg"} alt="" loading="lazy" className="w-full h-full object-contain" />
                          </span>
                        ))}
                        {itens.length > 3 && <span className="text-[12px] font-bold text-gray-500">+{itens.length - 3}</span>}
                        {itens.length === 1 && <span className="text-[13px] leading-snug text-[#4a423c] line-clamp-2">{nome(itens[0])}</span>}
                      </div>
                      <div className="mt-2.5"><Progresso s={o.status} /></div>
                    </Link>
                    <div className="mt-3 flex items-center gap-2">
                      <p className="flex-1 text-[17px] font-extrabold text-[#14100c]">{kz(Number(o.total || o.subtotal || 0))}</p>
                      {(o.status === "delivered" || o.status === "cancelled") && (
                        <button onClick={() => repetir.mutate(itens)} disabled={repetir.isPending} className="h-9 px-3.5 rounded-[4px] border border-[#E5DACB] text-[12.5px] font-extrabold text-[#3D1C08] flex items-center gap-1.5">
                          {repetir.isPending && repetir.variables === itens ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCw className="w-3.5 h-3.5" />} Comprar de novo
                        </button>
                      )}
                      <Link to={`/pedido/${o.id}`} className="h-9 px-3.5 rounded-full bg-[#2B1A10] text-white text-[12.5px] font-extrabold flex items-center gap-1">Detalhes <ChevronRight className="w-3.5 h-3.5" /></Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </Conta>
  );
};

export default Pedidos;
