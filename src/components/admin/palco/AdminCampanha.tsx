import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, ExternalLink, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSetting } from "@/hooks/useSiteSettings";
import { CHAVE_PALCO, lerPalco } from "@/lib/palco";
import { CHAVE_CAMPANHA, CORES, LUGARES_CAMPANHA, corDe, lerCampanha, type Faixa } from "@/lib/campanha";
import { recorteDe } from "@/components/promo/recortes";
import { kz, type Oferta } from "@/components/home/dados";
import Retocar, { type ProdutoFoto } from "./Retocar";
import { Procurar, type Linha } from "./AdminPalco";

// O banner de cor da página inicial: que produtos passam, em que cor e com que texto.
const AdminCampanha = () => {
  const qc = useQueryClient();
  const guardado = useSiteSetting(CHAVE_CAMPANHA);
  const palcoGuardado = useSiteSetting(CHAVE_PALCO);
  const palco = lerPalco(palcoGuardado.data);
  const lista = lerCampanha(guardado.data);
  const ids = lista.map((f) => f.id);
  const [aProcurar, setAProcurar] = useState(false);
  const [aRetocar, setARetocar] = useState<ProdutoFoto | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const meus = useQuery({
    queryKey: ["campanha_meus", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const r = await (supabase as any).from("products").select("id,title,price,old_price,discount_percent,image_url,stock,is_active").in("id", ids);
      if (r.error) throw r.error;
      return r.data as Linha[];
    },
  });

  // Lê o que está na base antes de gravar, para não apagar o que se fez noutro aparelho.
  const gravar = async (chave: string, como: (texto?: string) => unknown) => {
    const r = await supabase.from("site_settings").select("value").eq("key", chave).maybeSingle();
    if (r.error) throw r.error;
    const g = await supabase.from("site_settings")
      .upsert({ key: chave, value: JSON.stringify(como(r.data?.value)), updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (g.error) throw g.error;
    await qc.invalidateQueries({ queryKey: ["site_settings", chave] });
  };
  const mudar = async (como: (l: Faixa[]) => Faixa[]) => {
    setOcupado(true);
    try { await gravar(CHAVE_CAMPANHA, (t) => como(lerCampanha(t))); }
    catch (e: any) { toast.error(e?.message || "Não consegui guardar."); }
    finally { setOcupado(false); }
  };
  const mudarUm = (id: string, dados: Partial<Faixa>) => mudar((l) => l.map((f) => (f.id === id ? { ...f, ...dados } : f)));
  const recorteAgora = (p: Linha) => recorteDe({ ...p, recorte: palco.recortes[p.id] } as unknown as Oferta);

  const juntar = async (p: Linha) => {
    setAProcurar(false);
    await mudar((l) => [...l.filter((f) => f.id !== p.id), { id: p.id, cor: CORES[l.length % CORES.length].id }].slice(0, LUGARES_CAMPANHA));
    if (!recorteAgora(p)) setARetocar({ id: p.id, title: p.title, foto: p.image_url || "" });
  };

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-bold text-base">Banner da página inicial</h3>
        <a href="/" target="_blank" rel="noreferrer" className="shrink-0 flex items-center gap-1 text-[12.5px] font-bold text-primary">Ver a página <ExternalLink className="w-3.5 h-3.5" /></a>
      </div>
      <p className="text-[13px] text-muted-foreground mt-0.5 mb-3">
        Fundo de cor com o produto recortado. Podes pôr até {LUGARES_CAMPANHA}; não precisam de desconto. Sem nenhum, o site usa os que já têm a foto sem fundo.
      </p>

      {guardado.isError || meus.isError ? <p className="text-sm text-destructive">Não consegui carregar. Actualiza a página.</p>
      : guardado.isLoading || (ids.length > 0 && !meus.data) ? <Loader2 className="w-5 h-5 animate-spin mx-auto my-5" />
      : (
        <div className="space-y-2">
          {lista.map((f, i) => {
            const p = meus.data?.find((x) => x.id === f.id);
            const cor = corDe(f.cor);
            const recorte = p ? recorteAgora(p) : null;
            return (
              <div key={f.id} className="rounded-[4px] border border-border p-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-[76px] h-[76px] shrink-0 rounded-[4px] p-1 flex items-center justify-center" style={{ background: `radial-gradient(circle at 60% 45%, ${cor.claro}, ${cor.escuro})` }}>
                    {p && <img src={recorte || p.image_url || "/placeholder.svg"} alt="" className={`max-w-full max-h-full object-contain ${recorte ? "" : "bg-white rounded-[3px]"}`} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold leading-tight line-clamp-2">{p?.title || "Produto que já não existe"}</p>
                    {p && <p className="text-[12px] text-muted-foreground">{kz(p.price)}</p>}
                    {p && !p.is_active && <p className="text-[11.5px] font-bold text-destructive">Escondido: não aparece</p>}
                    {p && <button type="button" onClick={() => setARetocar({ id: p.id, title: p.title, foto: p.image_url || "" })} className="mt-1 h-8 px-3 rounded-[4px] border border-border text-[12px] font-bold">{recorte ? "Mudar a foto" : "Tirar o fundo"}</button>}
                  </div>
                  <button type="button" aria-label="Subir" disabled={ocupado || i === 0} onClick={() => mudar((l) => { const n = [...l]; const j = n.findIndex((x) => x.id === f.id); if (j > 0) [n[j - 1], n[j]] = [n[j], n[j - 1]]; return n; })} className="w-8 h-8 shrink-0 grid place-items-center rounded-[4px] border border-border disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" aria-label="Tirar do banner" disabled={ocupado} onClick={() => mudar((l) => l.filter((x) => x.id !== f.id))} className="w-8 h-8 shrink-0 grid place-items-center rounded-[4px] border border-border"><X className="w-4 h-4" /></button>
                </div>
                <input defaultValue={f.titulo || ""} maxLength={40} placeholder="Texto em cima (ex.: Campanha de Ano Novo)"
                  onBlur={(e) => { const t = e.target.value.trim(); if (t !== (f.titulo || "")) mudarUm(f.id, { titulo: t }); }}
                  className="mt-2 w-full h-10 rounded-[4px] border border-border bg-background px-3 text-base" />
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Cor do fundo">
                  {CORES.map((c) => (
                    <button key={c.id} type="button" aria-label={c.nome} aria-pressed={cor.id === c.id} disabled={ocupado} onClick={() => mudarUm(f.id, { cor: c.id })}
                      className={`w-8 h-8 rounded-full ${cor.id === c.id ? "ring-2 ring-offset-2 ring-foreground" : ""}`} style={{ background: c.medio }} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button type="button" onClick={() => setAProcurar(true)} disabled={ocupado || guardado.isLoading || lista.length >= LUGARES_CAMPANHA}
        className="mt-3 w-full h-11 rounded-[4px] bg-primary text-primary-foreground text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-50">
        <Plus className="w-4 h-4" /> {lista.length >= LUGARES_CAMPANHA ? "Banner cheio" : "Juntar produto ao banner"}
      </button>

      {aProcurar && <Procurar titulo="Juntar produto ao banner" fora={ids} onEscolher={juntar} onFechar={() => setAProcurar(false)} />}
      {aRetocar && (
        <Retocar produto={aRetocar} onFechar={() => setARetocar(null)}
          onGuardar={async (url) => {
            await gravar(CHAVE_PALCO, (t) => { const g = lerPalco(t); return { ...g, recortes: { ...g.recortes, [aRetocar.id]: url } }; });
            toast.success("Foto guardada.");
            setARetocar(null);
          }} />
      )}
    </section>
  );
};

export default AdminCampanha;
