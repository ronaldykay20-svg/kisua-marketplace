import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Heart, ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useAddToCart } from "@/hooks/useCartActions";
import { supabase } from "@/integrations/supabase/client";
import { kz, semExemplo } from "@/components/home/dados";
import { Conta, Esqueleto, Filtros, Vazio } from "@/components/conta/Conta";

type Ordem = "recentes" | "baratos" | "caros" | "desconto";
const ORDENS: { id: Ordem; nome: string }[] = [
  { id: "recentes", nome: "Mais recentes" }, { id: "desconto", nome: "Com desconto" },
  { id: "baratos", nome: "Mais baratos" }, { id: "caros", nome: "Mais caros" },
];

const Favoritos = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const add = useAddToCart();
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const chave = ["favoritos_pagina", user?.id];

  const { data: lista = [], isLoading } = useQuery({
    queryKey: chave,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("favorites")
        .select("id, product_id, created_at, products (id, title, price, old_price, discount_percent, image_url, rating, total_reviews, stock, product_media (url, is_cover))")
        .eq("user_id", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return ((data || []) as any[]).filter((f) => f.products);
    },
  });

  const refrescar = () => ["favoritos_pagina", "favoritos_ids", "favorites"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  // Tira da lista e deixa voltar atrás durante uns segundos.
  const tirar = async (productId: string) => {
    qc.setQueryData<any[]>(chave, (v = []) => v.filter((f) => f.product_id !== productId));
    const { error } = await supabase.from("favorites").delete().eq("user_id", user!.id).eq("product_id", productId);
    refrescar();
    if (error) { toast.error("Não deu para tirar. Tenta de novo."); return; }
    toast.success("Tirado dos favoritos", {
      action: { label: "Anular", onClick: async () => { await supabase.from("favorites").insert({ user_id: user!.id, product_id: productId }); refrescar(); } },
    });
  };

  const preco = (f: any) => Number(f.products.price);
  const mostrados = [...lista]
    .filter((f) => ordem !== "desconto" || f.products.discount_percent > 0)
    .sort((a, b) => ordem === "baratos" ? preco(a) - preco(b) : ordem === "caros" ? preco(b) - preco(a)
      : ordem === "desconto" ? b.products.discount_percent - a.products.discount_percent : 0);

  return (
    <Conta titulo="Favoritos" subtitulo={lista.length ? `${lista.length} ${lista.length === 1 ? "produto guardado" : "produtos guardados"}` : undefined}
      convite={{ Icone: Heart, texto: "Entra para guardares os produtos de que gostas." }}>
      {isLoading ? <Esqueleto /> : !lista.length ? (
        <Vazio Icone={Heart} titulo="Ainda não guardaste nada" texto="Toca no coração de um produto e ele aparece aqui.">
          <Link to="/categorias" className="h-11 px-6 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold flex items-center">Explorar produtos</Link>
        </Vazio>
      ) : (
        <>
          <Filtros<Ordem> rotulo="Ordenar" valor={ordem} mudar={setOrdem} opcoes={ORDENS} />
          {!mostrados.length ? (
            <Vazio Icone={Heart} titulo="Sem descontos por agora" texto="Nenhum dos teus favoritos está com desconto.">
              <button onClick={() => setOrdem("recentes")} className="h-11 px-6 rounded-[4px] border border-[#E5DACB] text-[#3D1C08] text-[14px] font-extrabold">Ver todos</button>
            </Vazio>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
              {mostrados.map((f) => {
                const p = f.products;
                const capa = p.product_media?.find((m: any) => m.is_cover) || p.product_media?.[0];
                const titulo = semExemplo(p.title);
                const posto = add.isSuccess && add.variables?.productId === p.id;
                return (
                  <article key={f.id} className="rounded-[6px] border border-[#EFE7DC] bg-white overflow-hidden flex flex-col">
                    <div className="relative">
                      <button onClick={() => navigate(`/produto/${p.id}`)} className="block w-full aspect-square bg-white" aria-label={titulo}>
                        <img src={capa?.url || p.image_url || "/placeholder.svg"} alt="" loading="lazy" className="w-full h-full object-contain p-2" />
                      </button>
                      {p.discount_percent > 0 && <span className="absolute left-0 top-2 pl-1.5 pr-2 py-0.5 rounded-r-full bg-[#E62E3C] text-white text-[11px] font-extrabold">-{p.discount_percent}%</span>}
                      <button onClick={() => tirar(p.id)} aria-label={`Tirar ${titulo} dos favoritos`} className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-white shadow-md flex items-center justify-center">
                        <Trash2 className="w-4 h-4 text-[#A5121F]" />
                      </button>
                    </div>
                    <Link to={`/produto/${p.id}`} className="px-2.5 pt-1 flex-1">
                      <p className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-[17px] font-extrabold text-[#14100c]">{kz(preco(f))}</span>
                        {p.old_price > p.price && <span className="text-[11px] text-gray-400 line-through">{kz(p.old_price)}</span>}
                      </p>
                      <h2 className="text-[13px] leading-snug text-[#4a423c] line-clamp-2">{titulo}</h2>
                      {p.total_reviews > 0 && <p className="text-[11.5px] text-gray-500"><span className="text-[#F5A623]">★</span> {Number(p.rating).toFixed(1)} <span className="text-[#0053E2]">({p.total_reviews})</span></p>}
                    </Link>
                    <div className="p-2.5">
                      <button onClick={() => add.mutate({ productId: p.id, quantity: 1 })} disabled={add.isPending}
                        className={`w-full h-9 rounded-[4px] text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 text-white ${posto ? "bg-[#158A4A]" : "bg-[#F97316]"}`}>
                        {posto ? <><Check className="w-4 h-4" /> No carrinho</> : <><ShoppingCart className="w-4 h-4" /> Carrinho</>}
                      </button>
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

export default Favoritos;
