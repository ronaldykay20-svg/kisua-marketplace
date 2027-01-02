import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useUpdateSiteSetting } from "@/hooks/useSiteSettings";
import { useVitrine, kz, type Cat } from "@/components/home/dados";
import {
  CHAVE_CARTOES, DESTAQUES_COM_CARTOES, cartoesDe, lerEscolhas, useDadosBanner,
  type Escolha,
} from "@/components/home/cartoesBanner";

// Os cartões pequenos do destaque do topo: o Adm escolhe o produto (ou a
// categoria) de cada um. O que ficar em "automático" o site escolhe sozinho.

interface Alvo { dep: string; nome: string; lugar: number }

const idsDoDep = (cats: Cat[], slug: string) => {
  const mae = cats.find((c) => c.slug === slug && !c.parent_id);
  return mae ? cats.filter((c) => c.parent_id === mae.id || c.id === mae.id).map((c) => c.id) : [];
};

const Escolher = ({ alvo, cats, aGravar, onEscolher, onFechar }: {
  alvo: Alvo; cats: Cat[]; aGravar: boolean; onEscolher: (e: Escolha) => void; onFechar: () => void;
}) => {
  const [tipo, setTipo] = useState<"p" | "c">("p");
  const [texto, setTexto] = useState("");
  const [soReais, setSoReais] = useState(true);
  const termo = texto.trim();

  const lojas = useQuery({
    queryKey: ["banner_lojas_reais"],
    queryFn: async () => {
      const r = await (supabase as any).from("lojas_importadas").select("seller_id,nome").eq("publicada", true);
      if (r.error) throw r.error;
      return (r.data || []) as { seller_id: string; nome: string }[];
    },
  });
  const ids = (lojas.data || []).map((l) => l.seller_id).filter(Boolean);
  const nomeDaLoja = new Map((lojas.data || []).map((l) => [l.seller_id, l.nome]));

  const achados = useQuery({
    queryKey: ["banner_procura", alvo.dep, termo, soReais, ids.length],
    enabled: tipo === "p" && !lojas.isLoading,
    queryFn: async () => {
      let q: any = supabase.from("products").select("id,title,price,image_url,seller_id")
        .eq("is_active", true).gt("stock", 0).not("image_url", "is", null);
      // Sem nada escrito, mostra os deste destaque; a escrever, procura em tudo.
      if (termo.length >= 2) q = q.ilike("title", `%${termo}%`);
      else if (alvo.dep === "promocoes") q = q.gt("discount_percent", 0);
      else q = q.in("category_id", idsDoDep(cats, alvo.dep));
      if (soReais && ids.length) q = q.in("seller_id", ids);
      const r = await q.order("created_at", { ascending: false }).order("id").limit(40);
      if (r.error) throw r.error;
      return (r.data || []) as { id: string; title: string; price: number; image_url: string; seller_id: string }[];
    },
  });

  const doDep = new Set(idsDoDep(cats, alvo.dep));
  const categorias = cats.filter((c) => c.image_url)
    .sort((a, b) => Number(doDep.has(b.id)) - Number(doDep.has(a.id)));

  return (
    <div className="fixed inset-0 z-[120] bg-background overflow-y-auto">
      <div className="sticky top-0 z-10 bg-background border-b border-border px-3 py-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-bold text-sm">{alvo.nome} — cartão {alvo.lugar + 1}</p>
            <button onClick={onFechar} aria-label="Fechar" className="p-2 -m-2"><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-2 gap-2 mb-2">
            {([["p", "Produto"], ["c", "Categoria"]] as const).map(([t, n]) => (
              <button key={t} onClick={() => setTipo(t)}
                className={`h-10 rounded-[4px] border text-sm font-bold ${tipo === t ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}>{n}</button>
            ))}
          </div>
          {tipo === "p" && (
            <>
              <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Procurar produto pelo nome"
                className="w-full h-11 rounded-[4px] border border-border bg-background px-3 text-base" />
              <label className="flex items-center gap-2 mt-2 text-[13px]">
                <input type="checkbox" checked={soReais} onChange={(e) => setSoReais(e.target.checked)} />
                Só produtos de lojas verdadeiras
              </label>
            </>
          )}
        </div>
      </div>

      <div className={`max-w-2xl mx-auto p-3 ${aGravar ? "opacity-50 pointer-events-none" : ""}`}>
        {tipo === "p" ? (
          achados.isError ? <p className="text-sm text-destructive">Não consegui procurar. Tenta outra vez.</p>
          : !achados.data ? <Loader2 className="w-5 h-5 animate-spin mx-auto my-8" />
          : !achados.data.length ? <p className="text-sm text-muted-foreground text-center py-8">Nenhum produto encontrado.</p>
          : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {achados.data.map((p) => (
                <button key={p.id} onClick={() => onEscolher({ t: "p", id: p.id })} className="min-w-0 text-left border border-border rounded-[4px] bg-white p-1">
                  <img src={p.image_url} alt="" loading="lazy" className="w-full aspect-square object-contain" />
                  <span className="block text-[11px] leading-tight line-clamp-2 text-neutral-800">{p.title}</span>
                  <span className="block text-[12px] font-extrabold text-neutral-900">{kz(p.price)}</span>
                  <span className="block text-[10px] truncate text-neutral-500">{nomeDaLoja.get(p.seller_id) || "Loja de exemplo"}</span>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {categorias.map((c) => (
              <button key={c.id} onClick={() => onEscolher({ t: "c", id: c.id })} className="min-w-0 border border-border rounded-[4px] bg-white p-1">
                <img src={c.image_url!} alt="" loading="lazy" className="w-full aspect-square object-contain" />
                <span className="block text-[11.5px] font-bold leading-tight line-clamp-2 text-neutral-800">{c.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const AdminCartoesBanner = () => {
  const qc = useQueryClient();
  const { data: vitrine } = useVitrine();
  const { data: banner, isError } = useDadosBanner();
  const gravar = useUpdateSiteSetting();
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const cats = vitrine?.cats || [];
  const produtos = vitrine?.products || [];

  const guardar = async (dep: string, lugar: number, escolha: Escolha) => {
    setAGravar(true);
    try {
      // Lê o que está na base antes de gravar, para não apagar escolhas feitas noutro telemóvel.
      const s = await supabase.from("site_settings").select("value").eq("key", CHAVE_CARTOES).maybeSingle();
      if (s.error) throw s.error;
      const todas = lerEscolhas(s.data?.value);
      const par = [0, 1].map((k) => todas[dep]?.[k] || null);
      par[lugar] = escolha;
      if (par.every((x) => !x)) delete todas[dep]; else todas[dep] = par;
      await gravar.mutateAsync({ key: CHAVE_CARTOES, value: JSON.stringify(todas) });
      await qc.invalidateQueries({ queryKey: ["banner_cartoes"] });
      setAlvo(null);
    } catch (e: any) {
      toast.error(e?.message || "Não consegui guardar.");
    } finally {
      setAGravar(false);
    }
  };

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-3">
      <h3 className="font-bold text-base">Cartões do banner de cima</h3>
      <p className="text-[13px] text-muted-foreground mt-0.5 mb-3">
        Os 2 cartões pequenos de cada destaque, no telemóvel. Toca em <b>Trocar</b> para pores outro produto ou uma categoria.
        Em <b>automático</b>, o site escolhe produtos das lojas verdadeiras e muda-os de dia para dia.
      </p>
      {isError ? <p className="text-sm text-destructive">Não consegui carregar. Actualiza a página.</p>
      : !banner || !vitrine ? <Loader2 className="w-5 h-5 animate-spin mx-auto my-6" />
      : (
        <div className="space-y-4">
          {DESTAQUES_COM_CARTOES.map((d) => {
            const ids = new Set(idsDoDep(cats, d.id));
            const reserva = d.id === "promocoes" ? produtos : produtos.filter((p) => p.category_id && ids.has(p.category_id));
            const cartoes = cartoesDe(d.id, banner, cats, reserva);
            return (
              <div key={d.id}>
                <p className="font-bold text-sm mb-1.5">{d.nome}</p>
                <div className="grid grid-cols-2 gap-2 max-w-sm">
                  {cartoes.map((c, k) => (
                    <div key={k} className="min-w-0 rounded-[4px] border border-border p-1.5 flex flex-col">
                      <div className="rounded-[4px] bg-white p-1">
                        {c ? <img src={c.img} alt="" loading="lazy" className="w-full aspect-square object-contain" /> : <div className="aspect-square" />}
                      </div>
                      <p className="text-[12px] leading-tight line-clamp-1 mt-1">{c?.nome || "Vazio"}</p>
                      <p className="text-[12.5px] font-extrabold">{c ? (c.tipo === "produto" ? kz(c.preco!) : "Categoria") : ""}</p>
                      <p className="text-[11px] text-muted-foreground mb-1">{c?.escolhido ? "Escolhido por ti" : "Automático"}</p>
                      <div className="mt-auto flex gap-1.5">
                        <button onClick={() => setAlvo({ dep: d.id, nome: d.nome, lugar: k })} disabled={aGravar}
                          className="flex-1 h-9 rounded-[4px] bg-primary text-primary-foreground text-[13px] font-bold">Trocar</button>
                        {c?.escolhido && (
                          <button onClick={() => guardar(d.id, k, null)} disabled={aGravar} aria-label="Voltar ao automático" title="Voltar ao automático"
                            className="h-9 w-9 grid place-items-center rounded-[4px] border border-border"><RefreshCw className="w-4 h-4" /></button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {alvo && <Escolher alvo={alvo} cats={cats} aGravar={aGravar} onFechar={() => setAlvo(null)} onEscolher={(e) => guardar(alvo.dep, alvo.lugar, e)} />}
    </section>
  );
};

export default AdminCartoesBanner;
