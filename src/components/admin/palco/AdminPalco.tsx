import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, ArrowDown, X, Loader2, Plus, Scissors, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSetting } from "@/hooks/useSiteSettings";
import { CHAVE_PALCO, LUGARES, lerPalco, type PalcoGuardado } from "@/lib/palco";
import { CHAVE_CAMPANHA, CORES, LUGARES_CAMPANHA, lerCampanha } from "@/lib/campanha";
import { recorteDe } from "@/components/promo/recortes";
import { kz, type Oferta } from "@/components/home/dados";
import Retocar, { type ProdutoFoto } from "./Retocar";
import Lote from "./Lote";

// O topo da página de promoções: o administrador escolhe os produtos e o
// fundo das fotos sai sozinho.

const COLUNAS = "id,title,price,old_price,discount_percent,image_url,stock,is_active";
const POR_LOTE = 30;

export interface Linha { id: string; title: string; price: number; old_price: number | null; discount_percent: number | null; image_url: string | null; stock: number | null; is_active: boolean }

const comoFoto = (p: Linha): ProdutoFoto => ({ id: p.id, title: p.title, foto: p.image_url || "" });

export const Procurar = ({ fora, titulo = "Juntar produto ao palco", onEscolher, onFechar }: { fora: string[]; titulo?: string; onEscolher: (p: Linha) => void; onFechar: () => void }) => {
  const [texto, setTexto] = useState("");
  const termo = texto.trim();
  const achados = useQuery({
    queryKey: ["palco_procura", termo],
    queryFn: async () => {
      let q: any = (supabase as any).from("products").select(COLUNAS).eq("is_active", true).gt("stock", 0).not("image_url", "is", null);
      // Sem nada escrito, mostra as ofertas; a escrever, procura em tudo.
      q = termo.length >= 2 ? q.ilike("title", `%${termo}%`) : q.gt("discount_percent", 0);
      const r = await q.order("created_at", { ascending: false }).order("id").limit(48);
      if (r.error) throw r.error;
      return r.data as Linha[];
    },
  });
  const lista = (achados.data || []).filter((p) => !fora.includes(p.id));

  return (
    <div className="fixed inset-0 z-[120] bg-background overflow-y-auto">
      <div className="sticky top-0 z-10 bg-background border-b border-border px-3 py-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-bold text-sm">{titulo}</p>
            <button type="button" onClick={onFechar} aria-label="Fechar" className="p-2 -m-2"><X className="w-5 h-5" /></button>
          </div>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Procurar qualquer produto pelo nome"
            className="w-full h-11 rounded-[4px] border border-border bg-background px-3 text-base" />
        </div>
      </div>
      <div className="max-w-2xl mx-auto p-3">
        {achados.isError ? <p className="text-sm text-destructive">Não consegui procurar. Tenta outra vez.</p>
        : !achados.data ? <Loader2 className="w-5 h-5 animate-spin mx-auto my-8" />
        : !lista.length ? <p className="text-sm text-muted-foreground text-center py-8">Nenhum produto encontrado.</p>
        : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {lista.map((p) => (
              <button key={p.id} type="button" onClick={() => onEscolher(p)} className="min-w-0 text-left border border-border rounded-[4px] bg-white p-1">
                <img src={p.image_url!} alt="" loading="lazy" className="w-full aspect-square object-contain" />
                <span className="block text-[11px] leading-tight line-clamp-2 text-neutral-800">{p.title}</span>
                <span className="block text-[12px] font-extrabold text-neutral-900">{kz(p.price)}</span>
                <span className={`block text-[10.5px] font-bold ${Number(p.discount_percent) > 0 ? "text-[#b30a22]" : "text-neutral-500"}`}>{Number(p.discount_percent) > 0 ? `-${p.discount_percent}%` : "sem desconto"}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Produto sem desconto: escreve-se o preço novo e o antigo fica riscado.
const Desconto = ({ p, onFeito }: { p: Linha; onFeito: () => void }) => {
  const [aberto, setAberto] = useState(false);
  const [preco, setPreco] = useState("");
  const [aGuardar, setAGuardar] = useState(false);
  const novo = Number(preco.replace(/[^\d]/g, ""));
  const pct = novo > 0 && novo < p.price ? Math.round((1 - novo / p.price) * 100) : 0;
  const com = Number(p.discount_percent) > 0 && !!p.old_price && p.old_price > p.price;

  const gravar = async (dados: Record<string, number | null>, aviso: string) => {
    setAGuardar(true);
    const r = await (supabase as any).from("products").update(dados).eq("id", p.id).select("id");
    setAGuardar(false);
    if (r.error || !r.data?.length) { toast.error("Não consegui mudar o preço."); return; }
    toast.success(aviso);
    setAberto(false); setPreco("");
    onFeito();
  };

  if (com) return (
    <button type="button" disabled={aGuardar} onClick={() => gravar({ price: p.old_price!, old_price: null, discount_percent: 0 }, "Desconto retirado.")}
      className="h-8 px-3 rounded-[4px] bg-muted text-[12px] font-bold disabled:opacity-50">Tirar o desconto</button>
  );
  if (!aberto) return <button type="button" onClick={() => setAberto(true)} className="h-8 px-3 rounded-[4px] bg-[#b30a22] text-white text-[12px] font-bold">Dar desconto</button>;
  return (
    <div className="w-full flex flex-wrap items-center gap-2">
      <input autoFocus inputMode="numeric" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="Preço novo em Kz"
        className="h-9 w-40 rounded-[4px] border border-border bg-background px-2.5 text-base" />
      <button type="button" disabled={!pct || aGuardar} onClick={() => gravar({ price: novo, old_price: p.price, discount_percent: pct }, `Desconto de ${pct}% aplicado.`)}
        className="h-9 px-3 rounded-[4px] bg-[#b30a22] text-white text-[12.5px] font-bold disabled:opacity-40">{pct ? `Aplicar -${pct}%` : "Aplicar"}</button>
      <button type="button" onClick={() => { setAberto(false); setPreco(""); }} className="h-9 px-2 text-[12px] font-bold text-muted-foreground">Cancelar</button>
      {novo >= p.price && <p className="w-full text-[11.5px] text-destructive">Tem de ser menor que {kz(p.price)}.</p>}
    </div>
  );
};

const AdminPalco = () => {
  const qc = useQueryClient();
  const guardado = useSiteSetting(CHAVE_PALCO);
  const palco = lerPalco(guardado.data);
  const [aProcurar, setAProcurar] = useState(false);
  const [aRetocar, setARetocar] = useState<ProdutoFoto | null>(null);
  const [lote, setLote] = useState<{ produtos: ProdutoFoto[]; faltam: number } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const meus = useQuery({
    queryKey: ["palco_meus", palco.escolhidos],
    enabled: palco.escolhidos.length > 0,
    queryFn: async () => {
      const r = await (supabase as any).from("products").select(COLUNAS).in("id", palco.escolhidos);
      if (r.error) throw r.error;
      return palco.escolhidos.map((id) => (r.data as Linha[]).find((p) => p.id === id)).filter(Boolean) as Linha[];
    },
  });

  // Lê o que está na base antes de gravar, para não apagar o que se fez noutro aparelho.
  const mudar = async (como: (p: PalcoGuardado) => PalcoGuardado) => {
    const r = await supabase.from("site_settings").select("value").eq("key", CHAVE_PALCO).maybeSingle();
    if (r.error) throw r.error;
    const g = await supabase.from("site_settings")
      .upsert({ key: CHAVE_PALCO, value: JSON.stringify(como(lerPalco(r.data?.value))), updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (g.error) throw g.error;
    await qc.invalidateQueries({ queryKey: ["site_settings", CHAVE_PALCO] });
  };
  const tentar = async (f: () => Promise<void>) => {
    setOcupado(true);
    try { await f(); } catch (e: any) { toast.error(e?.message || "Não consegui guardar."); } finally { setOcupado(false); }
  };

  const recorteAgora = (p: Linha) => recorteDe({ ...p, recorte: palco.recortes[p.id] } as unknown as Oferta);

  const juntar = (p: Linha) => {
    setAProcurar(false);
    tentar(async () => {
      await mudar((g) => ({ ...g, escolhidos: [...g.escolhidos.filter((i) => i !== p.id), p.id].slice(0, LUGARES) }));
      // Se ainda não há foto sem fundo, abre logo o corte.
      if (!recorteAgora(p)) setARetocar(comoFoto(p));
    });
  };
  const mover = (id: string, passo: number) => tentar(() => mudar((g) => {
    const l = [...g.escolhidos];
    const i = l.indexOf(id), j = i + passo;
    if (i < 0 || j < 0 || j >= l.length) return g;
    [l[i], l[j]] = [l[j], l[i]];
    return { ...g, escolhidos: l };
  }));
  const tirar = (id: string) => tentar(() => mudar((g) => ({ ...g, escolhidos: g.escolhidos.filter((i) => i !== id) })));

  const paraHome = (p: Linha) => tentar(async () => {
    const r = await supabase.from("site_settings").select("value").eq("key", CHAVE_CAMPANHA).maybeSingle();
    if (r.error) throw r.error;
    const lista = lerCampanha(r.data?.value);
    if (lista.some((f) => f.id === p.id)) { toast.success("Já está no banner da página inicial."); return; }
    if (lista.length >= LUGARES_CAMPANHA) { toast.error("O banner está cheio: tira um primeiro."); return; }
    const g = await supabase.from("site_settings").upsert({ key: CHAVE_CAMPANHA, value: JSON.stringify([...lista, { id: p.id, cor: CORES[lista.length % CORES.length].id }]), updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (g.error) throw g.error;
    await qc.invalidateQueries({ queryKey: ["site_settings", CHAVE_CAMPANHA] });
    await mudar((x) => ({ ...x, escolhidos: x.escolhidos.filter((i) => i !== p.id) }));
    toast.success("Passou para o banner da página inicial.");
  });

  const cortarOfertas = () => tentar(async () => {
    const r = await (supabase as any).from("products").select(COLUNAS).eq("is_active", true).gt("stock", 0)
      .gt("discount_percent", 0).not("image_url", "is", null).order("discount_percent", { ascending: false }).order("id").limit(1000);
    if (r.error) throw r.error;
    const faltam = (r.data as Linha[]).filter((p) => palco.recortes[p.id] === undefined && !recorteAgora(p));
    if (!faltam.length) { toast.success("Todas as ofertas já estão tratadas."); return; }
    setLote({ produtos: faltam.slice(0, POR_LOTE).map(comoFoto), faltam: Math.max(0, faltam.length - POR_LOTE) });
  });

  const escolhidos = palco.escolhidos.length ? meus.data : [];

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-bold text-base">Palco das promoções</h3>
        <a href="/promocoes" target="_blank" rel="noreferrer" className="shrink-0 flex items-center gap-1 text-[12.5px] font-bold text-primary">Ver a página <ExternalLink className="w-3.5 h-3.5" /></a>
      </div>
      <p className="text-[13px] text-muted-foreground mt-0.5 mb-3">
        Escolhe até {LUGARES} produtos para passarem no topo das promoções. Os teus vêm primeiro e o site completa os lugares que sobrarem.
      </p>

      {guardado.isError || meus.isError ? <p className="text-sm text-destructive">Não consegui carregar. Actualiza a página.</p>
      : guardado.isLoading || !escolhidos ? <Loader2 className="w-5 h-5 animate-spin mx-auto my-5" />
      : !escolhidos.length ? <p className="text-[13px] font-semibold rounded-[4px] border border-dashed border-border p-3">Ainda não escolheste nenhum: o site está a escolher sozinho.</p>
      : (
        <div className="space-y-2">
          {escolhidos.map((p, i) => {
            const recorte = recorteAgora(p);
            return (
              <div key={p.id} className="flex items-center gap-2.5 rounded-[4px] border border-border p-2">
                <div className="w-[68px] h-[68px] shrink-0 rounded-[4px] p-1 flex items-center justify-center" style={{ background: "#b30a22" }}>
                  <img src={recorte || p.image_url || "/placeholder.svg"} alt="" className={`max-w-full max-h-full object-contain ${recorte ? "" : "bg-white rounded-[3px]"}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold leading-tight line-clamp-2">{p.title}</p>
                  <p className="text-[12px] text-muted-foreground">{kz(p.price)} · {Number(p.discount_percent) > 0 ? `-${p.discount_percent}%` : "sem desconto"}</p>
                  {(!p.is_active || !p.stock) && <p className="text-[11.5px] font-bold text-destructive">{!p.is_active ? "Escondido: não aparece" : "Sem stock"}</p>}
                  {!(Number(p.discount_percent) > 0) && <p className="text-[11.5px] font-bold text-[#b30a22]">Sem desconto: não passa nas Promoções.</p>}
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setARetocar(comoFoto(p))} className="h-8 px-3 rounded-[4px] border border-border text-[12px] font-bold">{recorte ? "Mudar a foto" : "Tirar o fundo"}</button>
                    <Desconto p={p} onFeito={() => { qc.invalidateQueries({ queryKey: ["palco_meus"] }); qc.invalidateQueries({ queryKey: ["ofertas"] }); qc.invalidateQueries({ queryKey: ["palco_produtos"] }); }} />
                    {!(Number(p.discount_percent) > 0) && (
                      <button type="button" disabled={ocupado} onClick={() => paraHome(p)} className="h-8 px-3 rounded-[4px] bg-muted text-[12px] font-bold">Pôr na página inicial</button>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button type="button" aria-label="Subir" disabled={ocupado || i === 0} onClick={() => mover(p.id, -1)} className="w-8 h-8 grid place-items-center rounded-[4px] border border-border disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" aria-label="Descer" disabled={ocupado || i === escolhidos.length - 1} onClick={() => mover(p.id, 1)} className="w-8 h-8 grid place-items-center rounded-[4px] border border-border disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                </div>
                <button type="button" aria-label="Tirar do palco" disabled={ocupado} onClick={() => tirar(p.id)} className="w-8 h-8 shrink-0 grid place-items-center rounded-[4px] border border-border"><X className="w-4 h-4" /></button>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => setAProcurar(true)} disabled={ocupado || guardado.isLoading || palco.escolhidos.length >= LUGARES}
          className="h-11 rounded-[4px] bg-primary text-primary-foreground text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-50">
          <Plus className="w-4 h-4" /> {palco.escolhidos.length >= LUGARES ? "Palco cheio" : "Juntar produto"}
        </button>
        <button type="button" onClick={cortarOfertas} disabled={ocupado || guardado.isLoading}
          className="h-11 rounded-[4px] border border-border text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-50">
          <Scissors className="w-4 h-4" /> Tirar o fundo às ofertas
        </button>
      </div>

      {aProcurar && <Procurar fora={palco.escolhidos} onEscolher={juntar} onFechar={() => setAProcurar(false)} />}
      {aRetocar && (
        <Retocar produto={aRetocar} onFechar={() => setARetocar(null)}
          onGuardar={async (url) => {
            await mudar((g) => ({ ...g, recortes: { ...g.recortes, [aRetocar.id]: url } }));
            toast.success("Guardado. Já está na página de promoções.");
            setARetocar(null);
          }} />
      )}
      {lote && (
        <Lote produtos={lote.produtos} faltam={lote.faltam} onFechar={() => setLote(null)}
          onGuardar={async (novos) => {
            await mudar((g) => ({ ...g, recortes: { ...g.recortes, ...novos } }));
            toast.success("Fotos guardadas.");
            setLote(null);
          }} />
      )}
    </section>
  );
};

export default AdminPalco;
