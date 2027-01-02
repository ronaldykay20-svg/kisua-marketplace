import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useCupoes, type Cupao } from "@/hooks/useCupoes";
import { collectCoupon, fetchWalletCoupons } from "@/lib/coupons";
import { kz } from "@/components/home/dados";
import { Peca } from "./pecas";
import type { Tema } from "./tema";

const valor = (c: Cupao) => (c.discount_type === "percent" ? `${c.discount_value}%` : kz(c.discount_value));

// Os cupões ali mesmo: com conta, guarda-se na carteira; sem conta, copia-se
// o código para escrever ao finalizar.
const FaixaCupoes = ({ tema }: { tema: Tema }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: cupoes = [] } = useCupoes();
  const { data: carteira = [] } = useQuery({ queryKey: ["wallet_coupons", user?.id], queryFn: fetchWalletCoupons, enabled: !!user });
  const meus = new Set((carteira as any[]).map((c) => c.coupon_id));
  const [copiado, setCopiado] = useState("");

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
      toast.success(`Código ${codigo} copiado. Escreve-o ao finalizar a compra.`);
    } catch {
      toast.error(`Não deu para copiar. O código é ${codigo}.`);
    }
  };

  if (!cupoes.length) return null;
  return (
    <section aria-label="Cupões" className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[18px] font-black leading-tight" style={{ color: tema.escuro }}><Peca nome="saco" className="w-10 h-10 shrink-0" />Cupões para juntar ao desconto</h2>
        <Link to="/cupoes" className="text-[13px] font-extrabold text-[#0053E2] whitespace-nowrap">Ver todos</Link>
      </div>
      <div className={`mt-2 flex gap-2.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 md:grid ${Math.min(cupoes.length, 6) % 3 === 0 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {cupoes.slice(0, 6).map((c) => {
          const guardado = meus.has(c.id);
          const feito = guardado || copiado === c.code;
          return (
            <article key={c.id} className="flex-shrink-0 w-[85%] max-w-[420px] md:w-auto md:max-w-none flex items-stretch rounded-[5px] overflow-hidden text-white" style={{ background: tema.barra }}>
              <div className="flex-1 min-w-0 px-3 py-2.5">
                <p className="text-[22px] font-black leading-none whitespace-nowrap">{valor(c)} <span className="text-[12px] font-bold">de desconto</span></p>
                <p className="mt-1 text-[12px] text-white/85 truncate">{c.min_purchase_amount ? `Em compras a partir de ${kz(c.min_purchase_amount)}` : "Sem compra mínima"}</p>
                <p className="mt-0.5 text-[12.5px] font-extrabold tracking-widest text-[#ffe45c]">{c.code}</p>
              </div>
              <div className="w-[104px] flex-shrink-0 flex items-center justify-center border-l border-white/30 bg-black/10">
                <button type="button" disabled={apanhar.isPending && apanhar.variables === c.id}
                  onClick={() => (user && !guardado ? apanhar.mutate(c.id) : copiar(c.code))}
                  className="h-10 px-3 rounded-[4px] bg-white text-[13px] font-extrabold flex items-center gap-1 active:scale-95 transition-transform" style={{ color: tema.forte }}>
                  {apanhar.isPending && apanhar.variables === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : feito ? <Check className="w-4 h-4" /> : null}
                  {guardado ? "Guardado" : copiado === c.code ? "Copiado" : user ? "Apanhar" : "Copiar"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default FaixaCupoes;
