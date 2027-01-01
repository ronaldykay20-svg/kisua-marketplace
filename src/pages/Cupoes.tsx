import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Loader2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { collectCoupon, fetchWalletCoupons } from "@/lib/coupons";
import { kz, semExemplo } from "@/components/home/dados";
import { Caixa, Pagina, Perguntas, Titulo } from "@/components/info/Kit";

// Todos os cupões que estão a valer agora. Quem tem conta apanha-os para a
// carteira e o melhor entra sozinho na finalização da compra.
interface Cupao {
  id: string; code: string; title: string | null; discount_type: string; discount_value: number;
  scope: string; owner_id: string | null; min_purchase_amount: number | null; max_discount_amount: number | null; expires_at: string | null;
}

const useCupoes = () =>
  useQuery({
    queryKey: ["cupoes_publicos"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("coupons")
        .select("id,code,title,discount_type,discount_value,scope,owner_id,min_purchase_amount,max_discount_amount,expires_at")
        .eq("is_active", true).order("discount_value", { ascending: false });
      if (error) throw error;
      return ((data || []) as Cupao[]).filter((c) => c.code && (!c.expires_at || new Date(c.expires_at) > new Date()));
    },
  });

const valor = (c: Cupao) => (c.discount_type === "percent" ? `${c.discount_value}%` : kz(c.discount_value));
const ate = (d: string) => new Date(d).toLocaleDateString("pt-PT", { day: "numeric", month: "long" });

const Cupoes = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: cupoes = [], isLoading, isError, refetch } = useCupoes();
  const { data: carteira = [] } = useQuery({ queryKey: ["wallet_coupons", user?.id], queryFn: fetchWalletCoupons, enabled: !!user });
  const [copiado, setCopiado] = useState("");
  const meus = new Set((carteira as any[]).map((c) => c.coupon_id));

  const apanhar = useMutation({
    mutationFn: (id: string) => collectCoupon(id),
    onSuccess: (r) => {
      if (!r?.success) { toast.error("Este cupão já não está disponível."); return; }
      toast.success("Cupão guardado. Entra sozinho ao finalizar a compra.");
      qc.invalidateQueries({ queryKey: ["wallet_coupons"] });
    },
    onError: () => toast.error("Não deu para guardar o cupão. Tenta de novo."),
  });

  const copiar = async (codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(codigo);
      toast.success(`Código ${codigo} copiado.`);
    } catch {
      toast.error(`Não deu para copiar. O código é ${codigo}.`);
    }
  };

  return (
    <Pagina titulo="Cupões" resumo="Apanha, guarda e paga menos. O frete não entra no desconto." Icone={Ticket}>
      <Titulo>A valer agora</Titulo>
      {isLoading && <div className="h-[130px] rounded-[6px] bg-[#F6F2EC]" />}
      {isError && <Caixa><p className="text-[14px]">Não conseguimos carregar os cupões. <button onClick={() => refetch()} className="font-extrabold text-[#0053E2]">Tentar de novo</button></p></Caixa>}
      {!isLoading && !isError && !cupoes.length && (
        <Caixa><p className="text-[14px] text-[#2B1A10]">Não há cupões neste momento. Vê as <Link to="/promocoes" className="font-extrabold text-[#0053E2]">promoções</Link>.</p></Caixa>
      )}
      <div className="grid gap-2.5 md:grid-cols-2">
        {cupoes.map((c) => {
          const guardado = meus.has(c.id);
          return (
            <article key={c.id} className="flex rounded-[6px] border border-[#F6D3B5] bg-white overflow-hidden">
              <div className="w-[104px] flex-shrink-0 flex flex-col items-center justify-center text-center text-white p-2" style={{ background: "linear-gradient(160deg,#F97316,#C2410C)" }}>
                <span className={`font-extrabold leading-tight whitespace-nowrap ${valor(c).length > 4 ? "text-[17px]" : "text-[24px]"}`}>{valor(c)}</span>
                <span className="text-[11px] font-bold opacity-90">de desconto</span>
              </div>
              <div className="flex-1 min-w-0 p-3 border-l-2 border-dashed border-[#F6D3B5]">
                <p className="text-[13.5px] font-bold leading-snug text-[#2B1A10]">{semExemplo(c.title || c.code)}</p>
                <p className="mt-0.5 text-[12px] text-gray-500">
                  {c.min_purchase_amount ? `A partir de ${kz(c.min_purchase_amount)}` : "Sem compra mínima"}
                  {c.max_discount_amount ? ` · até ${kz(c.max_discount_amount)}` : ""}
                  {c.expires_at ? ` · válido até ${ate(c.expires_at)}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button onClick={() => copiar(c.code)} aria-label={`Copiar o código ${c.code}`} className="h-9 px-2.5 rounded-[6px] border border-dashed border-[#F97316] bg-[#FFF8F1] flex items-center gap-1.5 text-[13px] font-extrabold tracking-wide text-[#2B1A10]">
                    {c.code} {copiado === c.code ? <Check className="w-3.5 h-3.5 text-[#158A4A]" /> : <Copy className="w-3.5 h-3.5 text-[#0053E2]" />}
                  </button>
                  {guardado ? (
                    <button onClick={() => navigate("/categorias")} className="h-9 px-3.5 rounded-[4px] bg-[#E2F4E9] text-[#0F5C34] text-[13px] font-extrabold flex items-center gap-1"><Check className="w-4 h-4" /> Guardado · usar</button>
                  ) : (
                    <button onClick={() => (user ? apanhar.mutate(c.id) : navigate("/auth"))} disabled={apanhar.isPending && apanhar.variables === c.id}
                      className="h-9 px-4 rounded-[4px] bg-[#F97316] text-white text-[13px] font-extrabold flex items-center gap-1.5">
                      {apanhar.isPending && apanhar.variables === c.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Apanhar
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Titulo>Como funciona</Titulo>
      <Perguntas itens={[
        { p: "Onde uso o cupão?", r: "Na finalização da compra. Se o apanhaste, o melhor entra sozinho; se não, escreve o código." },
        { p: "Posso juntar dois cupões?", r: "Não. É um cupão por pedido." },
        { p: "O cupão desconta o frete?", r: "Não, só o valor dos produtos a que se aplica." },
      ]} />
    </Pagina>
  );
};

export default Cupoes;
