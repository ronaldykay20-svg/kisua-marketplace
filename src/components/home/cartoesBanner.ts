import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import type { Cat, P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Os dois cartões de cada destaque do topo. Cada um é um produto verdadeiro
// (das lojas importadas) ou representa uma categoria. O Adm pode escolher
// cada um no painel; o que não escolher é preenchido sozinho.
// ─────────────────────────────────────────────────────────────────────────

export const CHAVE_CARTOES = "home_banner_cartoes";
export type Escolha = { t: "p" | "c"; id: string } | null;
export type Escolhas = Record<string, Escolha[]>;

export interface ProdutoCartao { id: string; title: string; price: number; image_url: string; discount_percent: number | null }
export interface DadosBanner {
  escolhas: Escolhas;
  reais: (ProdutoCartao & { dep: string; sub: string })[];
  escolhidos: ProdutoCartao[];
}
export interface CartaoBanner {
  tipo: "produto" | "categoria";
  id: string; nome: string; img: string; para: string;
  preco?: number;
  escolhido: boolean;
}

export const DESTAQUES_COM_CARTOES = [
  ...DEPARTAMENTOS.map((d) => ({ id: d.slug, nome: d.nome })),
  { id: "promocoes", nome: "Promoções" },
];

// As subcategorias que ficam melhor num cartão vão à frente.
const ORDEM = ["telemoveis", "calcado", "audio", "casacos-hoodies", "tv-projeccao", "vestidos-saias", "computadores",
  "t-shirts-camisas", "electrodomesticos", "malas-acessorios", "gaming", "casa", "smartwatches", "beleza-higiene",
  "cuidado-pessoal", "cozinha", "ferramentas", "relogios"];
const lugar = (slug: string) => { const i = ORDEM.indexOf(slug); return i < 0 ? 99 : i; };
// Categorias de outro departamento que também ficam bem num destaque.
const VIZINHAS: Record<string, string[]> = { "dep-relogios": ["smartwatches"] };

export function lerEscolhas(texto?: string | null): Escolhas {
  try {
    const x = JSON.parse(texto || "{}");
    return x && typeof x === "object" && !Array.isArray(x) ? x : {};
  } catch { return {}; }
}

const GUARDA = "zangu_banner_1";
function lerGuardado(): { t: number; d: DadosBanner } | null {
  try {
    const x = JSON.parse(localStorage.getItem(GUARDA) || "null");
    return x && x.d && Date.now() - x.t < 1000 * 60 * 60 * 24 ? x : null;
  } catch { return null; }
}

export const useDadosBanner = () => {
  const [guardado] = useState(lerGuardado);
  return useQuery({
    queryKey: ["banner_cartoes"],
    staleTime: 1000 * 60 * 5,
    initialData: guardado?.d,
    initialDataUpdatedAt: guardado?.t,
    queryFn: async (): Promise<DadosBanner> => {
      const [s, r] = await Promise.all([
        supabase.from("site_settings").select("value").eq("key", CHAVE_CARTOES).maybeSingle(),
        (supabase as any).rpc("zg_banner_reais"),
      ]);
      if (s.error) throw s.error;
      const escolhas = lerEscolhas(s.data?.value);
      const ids = Object.values(escolhas).flat().filter((e) => e?.t === "p").map((e) => e!.id);
      let escolhidos: ProdutoCartao[] = [];
      if (ids.length) {
        const p = await supabase.from("products").select("id,title,price,image_url,discount_percent").in("id", ids).eq("is_active", true);
        if (p.error) throw p.error;
        escolhidos = (p.data || []) as unknown as ProdutoCartao[];
      }
      // Sem a função na base (ou sem lojas verdadeiras), usa-se o que a vitrine tiver.
      const d: DadosBanner = { escolhas, reais: r.error ? [] : (r.data || []), escolhidos };
      try { localStorage.setItem(GUARDA, JSON.stringify({ t: Date.now(), d })); } catch { /* sem espaço */ }
      return d;
    },
  });
};

const deProduto = (p: { id: string; title: string; price: number; image_url: string | null }, escolhido: boolean): CartaoBanner =>
  ({ tipo: "produto", id: p.id, nome: p.title, preco: Number(p.price), img: p.image_url || "", para: `/produto/${p.id}`, escolhido });

const deCategoria = (c: Cat, escolhido: boolean): CartaoBanner =>
  ({ tipo: "categoria", id: c.id, nome: c.name, img: c.image_url || "", para: c.parent_id ? `/categoria/${c.slug}` : `/departamento/${c.slug}`, escolhido });

// Os dois cartões de um destaque. `reserva` são os produtos da vitrine,
// usados só quando não há nenhum produto verdadeiro no site.
export function cartoesDe(id: string, dados: DadosBanner | undefined, cats: Cat[], reserva: P[]): (CartaoBanner | null)[] {
  const promo = id === "promocoes";
  const escolhas = dados?.escolhas[id] || [];
  const fixos = [0, 1].map((k) => {
    const e = escolhas[k];
    if (e?.t === "p") { const p = dados!.escolhidos.find((x) => x.id === e.id); if (p) return deProduto(p, true); }
    if (e?.t === "c") { const c = cats.find((x) => x.id === e.id); if (c) return deCategoria(c, true); }
    return null;
  });

  // Produtos para os lugares livres: um por subcategoria primeiro.
  const reais = dados?.reais || [];
  let candidatos: CartaoBanner[];
  if (reais.length) {
    const daqui = reais.filter((r) => (promo ? (r.discount_percent || 0) > 0 : r.dep === id)).sort((a, b) => lugar(a.sub) - lugar(b.sub));
    const vistas = new Set<string>();
    const primeiros = daqui.filter((r) => { if (vistas.has(r.sub)) return false; vistas.add(r.sub); return true; });
    candidatos = [...primeiros, ...daqui.filter((r) => !primeiros.includes(r))].map((p) => deProduto(p, false));
  } else {
    candidatos = reserva.filter((p) => p.image_url && (!promo || p.discount_percent))
      .sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0)).slice(0, 4).map((p) => deProduto(p, false));
  }

  // Onde não há produto, o cartão representa uma categoria.
  const mae = cats.find((c) => c.slug === id && !c.parent_id);
  const filhas = cats.filter((c) => c.image_url && (promo ? ORDEM.includes(c.slug) : mae && c.parent_id === mae.id))
    .sort((a, b) => lugar(a.slug) - lugar(b.slug));
  filhas.push(...cats.filter((c) => c.image_url && VIZINHAS[id]?.includes(c.slug)));
  if (mae?.image_url) filhas.push(mae);
  candidatos.push(...filhas.map((c) => deCategoria(c, false)));

  // Sem repetir o mesmo cartão nem a mesma imagem (há categorias com foto igual).
  const usados = new Set(fixos.filter(Boolean).flatMap((c) => [c!.id, c!.img]));
  return fixos.map((c) => {
    if (c) return c;
    const proximo = candidatos.find((x) => !usados.has(x.id) && !usados.has(x.img));
    if (proximo) { usados.add(proximo.id); usados.add(proximo.img); }
    return proximo || null;
  });
}
