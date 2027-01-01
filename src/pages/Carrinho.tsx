import Carro from "@/components/Carro";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Check, Heart, Minus, Plus, RotateCcw, ShoppingCart, Store, Ticket, Trash2, Truck } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/hooks/useSupabaseData";
import { useAuth } from "@/contexts/AuthContext";
import Cartao from "@/components/home/Cartao";
import { kz, semExemplo, useVitrine } from "@/components/home/dados";
import { trackEvent } from "@/lib/analytics";

const titulo = { fontFamily: "'Space Grotesk', sans-serif" };
const um = (x: any) => (Array.isArray(x) ? x[0] : x);

const Caixa = ({ sim, mudar, nome, desligada = false }: { sim: boolean; mudar: () => void; nome: string; desligada?: boolean }) => (
  <button onClick={mudar} disabled={desligada} role="checkbox" aria-checked={sim} aria-label={nome} className="flex-shrink-0 w-8 h-8 -m-1.5 flex items-center justify-center disabled:opacity-40">
    <span className={`w-5 h-5 rounded-full border-[1.5px] flex items-center justify-center ${sim ? "bg-[#F97316] border-[#F97316]" : "bg-white border-[#CDBBA3]"}`}>
      {sim && <Check className="w-3 h-3 text-white" strokeWidth={3.5} />}
    </span>
  </button>
);

// O prazo em Luanda, como está configurado na tabela de fretes.
const usePrazoLuanda = () =>
  useQuery({
    queryKey: ["prazo_luanda"],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const bd = supabase as any;
      const { data: p } = await bd.from("provinces").select("id").ilike("name", "Luanda").limit(1).maybeSingle();
      if (!p) return null;
      const { data: z } = await bd.from("freight_zones").select("standard_days_min,standard_days_max")
        .eq("origin_province_id", p.id).eq("dest_province_id", p.id).eq("zone_type", "intra_municipal").eq("is_active", true).limit(1).maybeSingle();
      return z ? { min: z.standard_days_min, max: z.standard_days_max } : null;
    },
  });

const Carrinho = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: itens = [], isLoading, isError, refetch } = useCart();
  const { data: vitrine } = useVitrine();
  const { data: prazo } = usePrazoLuanda();
  const [fora, setFora] = useState<string[]>([]); // o que a pessoa desmarcou
  const [editar, setEditar] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const chave = ["cart", user?.id];
  const linhas = (itens as any[]).filter((i) => i.products);
  const disponivel = (i: any) => !i.faltaOpcao && i.products.is_active !== false && i.products.stock !== 0;
  const marcado = (i: any) => !fora.includes(i.id) && (editar || disponivel(i));
  const escolhidos = linhas.filter(marcado);
  const marcaveis = linhas.filter((i) => editar || disponivel(i));
  const tudo = marcaveis.length > 0 && marcaveis.every(marcado);
  const alternar = (ids: string[], ligar: boolean) => setFora((f) => (ligar ? f.filter((x) => !ids.includes(x)) : [...new Set([...f, ...ids])]));

  const produtoIds = linhas.map((i) => i.products.id);
  const { data: donos = [] } = useQuery({
    queryKey: ["carrinho_lojas", produtoIds.join(",")],
    enabled: produtoIds.length > 0,
    queryFn: async () => {
      const { data } = await (supabase as any).from("products")
        .select("id,sellers(id,name,logo_url,is_verified),companies(id,name,logo_url,is_verified)").in("id", produtoIds);
      return data || [];
    },
  });

  const lojas = useMemo(() => {
    const m = new Map<string, { chave: string; nome: string; logo: string | null; verificada: boolean; para: string | null; itens: any[] }>();
    for (const i of linhas) {
      const d: any = (donos as any[]).find((x) => x.id === i.products.id);
      const v = um(d?.sellers), e = um(d?.companies), l = v || e;
      const k = l?.id || "zangu";
      if (!m.has(k)) m.set(k, { chave: k, nome: semExemplo(l?.name || "Zangu"), logo: l?.logo_url || null, verificada: !!l?.is_verified, para: l ? (v ? `/vendedor/${l.id}` : `/empresa/${l.id}`) : null, itens: [] });
      m.get(k)!.itens.push(i);
    }
    return [...m.values()];
  }, [itens, donos]);

  const subtotal = escolhidos.reduce((s, i) => s + Number(i.products.price) * i.quantity, 0);
  const antes = escolhidos.reduce((s, i) => s + Math.max(Number(i.products.old_price || 0), Number(i.products.price)) * i.quantity, 0);
  const poupa = antes - subtotal;
  const unidades = escolhidos.reduce((s, i) => s + i.quantity, 0);

  const sugestoes = useMemo(() => {
    const cats = new Set(linhas.map((i) => i.products.category_id));
    return (vitrine?.products || []).filter((p) => !produtoIds.includes(p.id) && p.stock !== 0)
      .sort((a, b) => Number(cats.has(b.category_id)) - Number(cats.has(a.category_id)) || (b.sales_count || 0) - (a.sales_count || 0))
      .slice(0, 12);
  }, [vitrine, itens]);

  const refrescar = () => qc.invalidateQueries({ queryKey: ["cart"] });

  const mudarQuantidade = async (i: any, n: number) => {
    const max = i.products.stock > 0 ? i.products.stock : 99;
    const q = Math.min(max, Math.max(1, n));
    if (q === i.quantity) return;
    qc.setQueryData<any[]>(chave, (v = []) => v.map((x) => (x.id === i.id ? { ...x, quantity: q } : x)));
    const { error } = await supabase.from("cart_items").update({ quantity: q }).eq("id", i.id);
    if (error) { toast.error("Não deu para mudar a quantidade."); refrescar(); }
  };

  const repor = async (quais: any[]) => {
    const { error } = await (supabase as any).from("cart_items").insert(quais.map((i) => ({
      user_id: user!.id, product_id: i.products.id, quantity: i.quantity, ...(i.variant_id ? { variant_id: i.variant_id } : {}),
    })));
    if (error) toast.error("Não deu para repor.");
    refrescar();
  };

  const tirar = async (quais: any[], paraFavoritos = false) => {
    if (!quais.length || ocupado) return;
    setOcupado(true);
    const ids = quais.map((i) => i.id);
    if (paraFavoritos) {
      for (const i of quais) {
        const { error } = await supabase.from("favorites").insert({ user_id: user!.id, product_id: i.products.id });
        // 23505: já estava nos favoritos, está tudo bem.
        if (error && error.code !== "23505") { toast.error("Não deu para guardar nos favoritos."); setOcupado(false); return; }
      }
      qc.invalidateQueries({ queryKey: ["favoritos_ids"] });
      qc.invalidateQueries({ queryKey: ["favorites"] });
    }
    qc.setQueryData<any[]>(chave, (v = []) => v.filter((x) => !ids.includes(x.id)));
    const { error } = await supabase.from("cart_items").delete().in("id", ids);
    setOcupado(false);
    refrescar();
    if (error) { toast.error("Não deu para tirar do carrinho."); return; }
    trackEvent("remove_from_cart");
    if (paraFavoritos) toast.success("Guardado nos favoritos", { action: { label: "Ver", onClick: () => navigate("/favoritos") } });
    else toast.success(quais.length === 1 ? "Removido do carrinho" : `${quais.length} removidos`, { action: { label: "Anular", onClick: () => repor(quais) } });
    if (quais.length === linhas.length) setEditar(false);
  };

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const Vazio = ({ t, x, botao, para }: { t: string; x: string; botao: string; para: string }) => (
    <div className="rounded-[6px] border border-[#EFE7DC] bg-white px-4 py-10 text-center">
      <Carro tipo="vazio" className="mx-auto h-28" />
      <h2 className="mt-3 text-[18px] font-extrabold text-[#2B1A10]">{t}</h2>
      <p className="text-[13.5px] text-gray-500">{x}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Link to={para} className="h-11 px-6 inline-flex items-center rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold">{botao}</Link>
        <Link to="/promocoes" className="h-11 px-5 inline-flex items-center rounded-[4px] border border-[#E5DACB] text-[14px] font-extrabold text-[#3D1C08]">Promoções</Link>
      </div>
    </div>
  );

  return (
    <div className="pdp-body min-h-screen bg-white pb-40">
      <header className="sticky top-0 z-40 border-b border-[#F0E8DD] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-[1100px] h-14 px-3 flex items-center gap-2.5">
          <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))} aria-label="Voltar" className="w-9 h-9 rounded-full border border-[#E5DACB] flex items-center justify-center"><ArrowLeft className="w-4 h-4" /></button>
          {linhas.length > 0 && <Carro tipo="cheio" className="h-10" />}
          <h1 className="flex-1 text-[19px] font-extrabold text-[#2B1A10]" style={titulo}>O meu carrinho{linhas.length > 0 && <span className="text-[14px] text-[#8a6a4a]"> ({linhas.length})</span>}</h1>
          {linhas.length > 0 && <button onClick={() => { setEditar(!editar); setFora(editar ? [] : linhas.map((i) => i.id)); }} className="h-9 px-3 text-[14px] font-extrabold text-[#0053E2]">{editar ? "Concluir" : "Editar"}</button>}
        </div>
      </header>

      <div className="mx-auto max-w-[1100px] px-3 pt-3">
        {!user ? (
          <Vazio t="Entra para ver o teu carrinho" x="Com a tua conta, o carrinho fica guardado." botao="Entrar" para="/auth" />
        ) : isLoading ? (
          <div className="space-y-2.5 animate-pulse">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-[6px] bg-[#F6F2EC]" />)}</div>
        ) : isError ? (
          <p className="py-10 text-center text-[14px]">Não conseguimos carregar o carrinho. <button onClick={() => refetch()} className="font-extrabold text-[#0053E2]">Tentar de novo</button></p>
        ) : !linhas.length ? (
          <Vazio t="O carrinho está vazio" x="Os produtos que escolheres aparecem aqui." botao="Ver produtos" para="/categorias" />
        ) : (
          <div className="md:grid md:grid-cols-[1fr_340px] md:gap-4 md:items-start">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 px-1">
                <Caixa sim={tudo} mudar={() => alternar(marcaveis.map((i) => i.id), !tudo)} nome="Marcar tudo" />
                <span className="text-[13px] font-bold text-[#2B1A10]">Marcar tudo</span>
                <span className="ml-auto text-[12px] text-gray-500">{escolhidos.length} de {linhas.length}</span>
              </div>

              {lojas.map((l) => {
                const dela = l.itens.filter((i) => editar || disponivel(i));
                const todos = dela.length > 0 && dela.every(marcado);
                return (
                  <section key={l.chave} className="rounded-[6px] border border-[#EFE7DC] bg-white overflow-hidden">
                    <div className="flex items-center gap-2.5 px-3 py-2.5 bg-[#FFF8F1] border-b border-[#F0E8DD]">
                      <Caixa sim={todos} mudar={() => alternar(dela.map((i) => i.id), !todos)} nome={`Marcar tudo de ${l.nome}`} desligada={!dela.length} />
                      {l.logo ? <img src={l.logo} alt="" className="w-7 h-7 rounded-full object-cover border border-[#F0E8DD]" /> : <Store className="w-4 h-4 text-[#8a6a4a]" />}
                      {l.para
                        ? <Link to={l.para} className="flex items-center gap-1 min-w-0 text-[13.5px] font-extrabold text-[#2B1A10]"><span className="truncate">{l.nome}</span>{l.verificada && <BadgeCheck className="w-4 h-4 flex-shrink-0 text-[#0053E2]" aria-label="Loja verificada" />}<span className="text-[#8a6a4a]">›</span></Link>
                        : <span className="text-[13.5px] font-extrabold text-[#2B1A10]">{l.nome}</span>}
                    </div>
                    <ul className="divide-y divide-[#F0E8DD]">
                      {l.itens.map((i) => {
                        const p = i.products;
                        const ok = disponivel(i);
                        const desconto = p.old_price && p.old_price > p.price ? (p.old_price - p.price) * i.quantity : 0;
                        const max = p.stock > 0 ? p.stock : 99;
                        return (
                          <li key={i.id} className="p-3">
                            <div className="flex gap-2.5">
                              <div className="pt-9"><Caixa sim={marcado(i)} mudar={() => alternar([i.id], !marcado(i))} nome={`Marcar ${p.title}`} desligada={!ok && !editar} /></div>
                              <Link to={`/produto/${p.id}`} className="flex-shrink-0 w-[92px] h-[92px] rounded-[10px] bg-[#F6F2EC] overflow-hidden">
                                <img src={p.cover_url || p.image_url || "/placeholder.svg"} alt={p.title} className="w-full h-full object-contain p-1.5 mix-blend-multiply" />
                              </Link>
                              <div className="flex-1 min-w-0">
                                <Link to={`/produto/${p.id}`} className="block text-[13.5px] font-semibold leading-snug text-[#1f1a16] line-clamp-2">{semExemplo(p.title)}</Link>
                                {i.opcao && <p className="text-[12px] text-[#6b5a49]">{i.opcao}</p>}
                                <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                                  <span className="text-[17px] font-extrabold text-[#14100c]">{kz(p.price)}</span>
                                  {desconto > 0 && <span className="text-[12px] text-gray-400 line-through">{kz(p.old_price)}</span>}
                                </p>
                                {i.faltaOpcao ? <Link to={`/produto/${p.id}`} className="block text-[12px] font-extrabold text-[#C62828] underline">Falta escolher o tamanho ou a cor</Link>
                                  : !ok ? <p className="text-[12px] font-extrabold text-[#C62828]">{p.is_active === false ? "Já não está à venda" : "Esgotado"}</p>
                                  : p.stock > 0 && p.stock <= 5 ? <p className="text-[12px] font-bold text-[#C2410C]">{p.stock === 1 ? "Só resta 1" : `Só restam ${p.stock}`}</p>
                                  : desconto > 0 ? <p className="text-[12px] font-bold text-[#158A4A]">Poupas {kz(desconto)}</p> : null}
                              </div>
                            </div>
                            <div className="mt-2 flex items-center gap-1 pl-[30px]">
                              <button onClick={() => tirar([i])} disabled={ocupado} className="h-9 px-2 flex items-center gap-1 text-[12.5px] font-bold text-[#8a6a4a]"><Trash2 className="w-3.5 h-3.5" /> Remover</button>
                              <button onClick={() => tirar([i], true)} disabled={ocupado} className="h-9 px-2 flex items-center gap-1 text-[12.5px] font-bold text-[#8a6a4a]"><Heart className="w-3.5 h-3.5" /> Guardar</button>
                              {ok && (
                                <div className="ml-auto flex items-center rounded-full border border-[#E5DACB]">
                                  <button onClick={() => mudarQuantidade(i, i.quantity - 1)} disabled={i.quantity <= 1} aria-label="Menos um" className="w-9 h-9 flex items-center justify-center disabled:opacity-30"><Minus className="w-3.5 h-3.5" /></button>
                                  <span className="w-7 text-center text-[14px] font-extrabold tabular-nums" aria-live="polite">{i.quantity}</span>
                                  <button onClick={() => mudarQuantidade(i, i.quantity + 1)} disabled={i.quantity >= max} aria-label="Mais um" className="w-9 h-9 flex items-center justify-center disabled:opacity-30"><Plus className="w-3.5 h-3.5" /></button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>

            <aside className="mt-2.5 md:mt-0 md:sticky md:top-16 space-y-2.5">
              <div className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
                <h2 className="text-[15px] font-extrabold text-[#2B1A10]">Resumo</h2>
                <dl className="mt-1.5 space-y-1 text-[13.5px]">
                  <div className="flex justify-between"><dt className="text-gray-500">Produtos ({unidades})</dt><dd className="font-bold">{kz(antes)}</dd></div>
                  {poupa > 0 && <div className="flex justify-between"><dt className="text-gray-500">Desconto</dt><dd className="font-bold text-[#158A4A]">-{kz(poupa)}</dd></div>}
                  <div className="flex justify-between"><dt className="text-gray-500">Entrega</dt><dd className="text-[12.5px] text-gray-500">calculada no passo seguinte</dd></div>
                  <div className="flex justify-between border-t border-[#F0E8DD] pt-2 text-[16px]"><dt className="font-extrabold">Subtotal</dt><dd className="font-extrabold">{kz(subtotal)}</dd></div>
                </dl>
              </div>
              <Link to="/cupoes" className="flex items-center gap-2.5 rounded-[6px] border border-dashed border-[#F2A66B] bg-[#FFF8F1] p-3">
                <Ticket className="w-5 h-5 text-[#E8531F]" />
                <span className="flex-1 text-[13px] text-[#3D1C08]"><b>Tens um cupão?</b> Escreve-o no passo do pagamento.</span>
                <span className="text-[13px] font-extrabold text-[#0053E2]">Ver</span>
              </Link>
              <div className="rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD] text-[13px] text-[#3D1C08]">
                {prazo && <p className="flex items-center gap-2.5 p-3"><Truck className="w-4 h-4 text-[#E8531F]" /> Em Luanda, entrega em {prazo.min === prazo.max ? prazo.min : `${prazo.min} a ${prazo.max}`} dias úteis</p>}
                <Link to="/devolucoes" className="flex items-center gap-2.5 p-3"><RotateCcw className="w-4 h-4 text-[#E8531F]" /> <span className="flex-1">Troca em 3 dias se vier com defeito</span><span className="text-[#8a6a4a]">›</span></Link>
              </div>
            </aside>
          </div>
        )}

        {sugestoes.length > 0 && !editar && (
          <section className="mt-6">
            <h2 className="text-[18px] font-extrabold text-[#2B1A10]" style={titulo}>Também podes gostar</h2>
            <div className="mt-2.5 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-x-2.5 gap-y-5">
              {sugestoes.map((p) => <Cartao key={p.id} p={p} grelha />)}
            </div>
          </section>
        )}
      </div>

      {user && linhas.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-50 border-t border-[#EFE7DC] bg-white px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-[1100px] flex items-center gap-3">
            {editar ? (
              <>
                <button onClick={() => tirar(escolhidos, true)} disabled={!escolhidos.length || ocupado} className="flex-1 h-12 rounded-[4px] border border-[#E5DACB] text-[13.5px] font-extrabold text-[#3D1C08] disabled:opacity-40">Guardar ({escolhidos.length})</button>
                <button onClick={() => tirar(escolhidos)} disabled={!escolhidos.length || ocupado} className="flex-1 h-12 rounded-[4px] bg-[#C62828] text-white text-[13.5px] font-extrabold disabled:opacity-40">Remover ({escolhidos.length})</button>
              </>
            ) : (
              <>
                <div className="flex-shrink-0">
                  <p className="text-[11px] text-gray-500 leading-tight">Subtotal</p>
                  <p className="text-[18px] font-extrabold text-[#14100c] leading-tight">{kz(subtotal)}</p>
                </div>
                <button onClick={() => navigate("/checkout", { state: { selectedCartItems: escolhidos } })} disabled={!escolhidos.length}
                  className="flex-1 h-12 rounded-[4px] bg-[#F97316] text-white text-[14.5px] font-extrabold disabled:opacity-40">
                  {escolhidos.length ? `Finalizar compra (${unidades})` : "Marca o que queres levar"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Carrinho;
