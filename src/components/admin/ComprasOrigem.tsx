import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { bd, botao, caixa, kz } from "./importar/comum";

// O que foi vendido aqui e ainda é preciso ir comprar na loja de origem.

interface Artigo {
  item_id: string; pedido: string | null; feito_em: string; estado: string; pagamento: string | null; pago: boolean;
  cidade: string | null; loja: string; titulo: string; opcao: string | null; quantidade: number;
  preco_venda: number; preco_loja: number; link: string | null; imagem: string | null; comprado_em: string | null;
}

const NA_PORTA = /cash|entrega/i;

const ComprasOrigem = () => {
  const qc = useQueryClient();
  const [verFeitas, setVerFeitas] = useState(false);
  const [aGravar, setAGravar] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["compras_origem"],
    refetchInterval: 60000,
    queryFn: async () => {
      const { data, error } = await bd.rpc("zg_compras_importadas");
      if (error) throw error;
      return data as Artigo[];
    },
  });

  const marcar = async (a: Artigo) => {
    setAGravar(a.item_id);
    const { error } = a.comprado_em
      ? await bd.from("compras_origem").delete().eq("order_item_id", a.item_id)
      : await bd.from("compras_origem").insert({ order_item_id: a.item_id });
    setAGravar("");
    if (error) { toast.error("Não deu para guardar. Tenta de novo."); return; }
    qc.invalidateQueries({ queryKey: ["compras_origem"] });
  };

  if (isLoading) return <div className="h-32 animate-pulse rounded-[6px] bg-[#F1ECE5]" />;
  if (isError) {
    return (
      <div className={`${caixa} text-center`}>
        <p>Não consegui abrir as compras.</p>
        <button onClick={() => refetch()} className={`${botao} mx-auto mt-2 border border-[#E5DACB]`}>Tentar de novo</button>
      </div>
    );
  }

  const porComprar = data!.filter((a) => !a.comprado_em && a.estado !== "cancelled");
  const feitas = data!.filter((a) => a.comprado_em || a.estado === "cancelled");
  const lista = verFeitas ? feitas : porComprar;

  // Um cartão por pedido e por loja, como se vai comprar.
  const grupos = new Map<string, Artigo[]>();
  lista.forEach((a) => {
    const k = `${a.pedido}|${a.loja}`;
    grupos.set(k, [...(grupos.get(k) || []), a]);
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-[6px] bg-[#F1ECE5] p-1">
        {[[false, `Por comprar (${porComprar.length})`], [true, `Feitas (${feitas.length})`]].map(([v, nome]) => (
          <button key={String(v)} aria-pressed={verFeitas === v} onClick={() => setVerFeitas(v as boolean)}
            className={`h-9 rounded-[5px] text-[13px] font-bold ${verFeitas === v ? "bg-white text-[#2B1A10] shadow" : "text-[#8a6a4a]"}`}>{nome as string}</button>
        ))}
      </div>

      {!lista.length && (
        <p className="rounded-[6px] border border-[#EFE7DC] bg-white px-4 py-10 text-center text-[13.5px] text-gray-500">
          {verFeitas ? "Ainda não há compras feitas." : "Nada por comprar. Quando venderes um produto de outra loja, aparece aqui e recebes um aviso."}
        </p>
      )}

      {[...grupos.values()].map((g) => {
        const a = g[0];
        const total = g.reduce((s, x) => s + Number(x.preco_loja) * x.quantidade, 0);
        const cancelado = a.estado === "cancelled";
        const porta = NA_PORTA.test(a.pagamento || "");
        return (
          <section key={`${a.pedido}|${a.loja}`} className="overflow-hidden rounded-[6px] border border-[#EFE7DC] bg-white">
            <header className="flex items-start justify-between gap-2 border-b border-[#F0E8DD] bg-[#FFF8F1] px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-extrabold text-[#2B1A10]">{a.loja}</p>
                <p className="text-[11.5px] text-[#7A6A5B]">
                  {a.pedido || "Pedido"} · {new Date(a.feito_em).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{a.cidade ? ` · ${a.cidade}` : ""}
                </p>
              </div>
              <span className={`flex-shrink-0 rounded-[5px] px-2 py-1 text-[11px] font-bold ${cancelado ? "bg-[#FDE8E8] text-[#B42318]" : a.pago ? "bg-[#EEF8F1] text-[#158A4A]" : "bg-[#FFF1E6] text-[#B4530A]"}`}>
                {cancelado ? "Cancelado" : a.pago ? "Pago" : porta ? "Paga na entrega" : "Falta confirmar o pagamento"}
              </span>
            </header>
            <ul className="divide-y divide-[#F0E8DD]">
              {g.map((x) => (
                <li key={x.item_id} className="p-3">
                  <div className="flex gap-2.5">
                    {x.imagem && <img src={x.imagem} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-16 w-16 flex-shrink-0 rounded-[5px] bg-[#F6F2EC] object-contain" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold leading-snug text-[#2B1A10]">{x.titulo}</p>
                      {x.opcao && <p className="text-[12px] font-bold text-[#B4530A]">{x.opcao}</p>}
                      <p className="text-[12px] text-[#7A6A5B]">Quantidade: <b className="text-[#2B1A10]">{x.quantidade}</b></p>
                      <p className="text-[12px] text-[#7A6A5B]">Na loja: <b className="text-[#2B1A10]">{kz(x.preco_loja)}</b> · vendeste a {kz(x.preco_venda)}</p>
                    </div>
                  </div>
                  {!cancelado && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {x.link
                        ? <a href={x.link} target="_blank" rel="noreferrer noopener" className={`${botao} bg-[#F97316] text-white`}><ExternalLink className="h-3.5 w-3.5" /> Abrir e comprar</a>
                        : <span className={`${botao} border border-[#E5DACB] text-gray-400`}>Sem link</span>}
                      <button onClick={() => marcar(x)} disabled={aGravar === x.item_id} className={`${botao} border border-[#E5DACB] ${x.comprado_em ? "text-[#7A6A5B]" : "text-[#158A4A]"}`}>
                        {x.comprado_em ? <><RotateCcw className="h-3.5 w-3.5" /> Afinal não</> : <><Check className="h-3.5 w-3.5" /> Já comprei</>}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {!cancelado && <p className="border-t border-[#F0E8DD] px-3 py-2 text-right text-[12.5px] text-[#7A6A5B]">Total a pagar na loja: <b className="text-[14px] text-[#2B1A10]">{kz(total)}</b></p>}
          </section>
        );
      })}
    </div>
  );
};

export default ComprasOrigem;
