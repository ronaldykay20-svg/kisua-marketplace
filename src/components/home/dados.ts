import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface P {
  id: string; title: string; price: number; old_price: number | null;
  discount_percent: number | null; image_url: string | null;
  category_id: string | null; seller_id: string | null; company_id: string | null;
  rating: number | null; total_reviews: number | null; free_shipping: boolean | null;
  free_shipping_scope?: string | null; free_shipping_province_id?: string | number | null;
  zonaGratis?: string | null; // onde a entrega é grátis, ex.: "Em Luanda"
  stock?: number | null; sales_count?: number | null;
  condition?: string | null;
  store_section?: string | null; // separador da loja de origem, ex.: "Mulher / Sapatos"
}
export interface Cat { id: string; name: string; slug: string; image_url: string | null; color: string | null; parent_id: string | null }
export interface Loja {
  id: string; name: string; slug: string; logo_url: string | null; cover_url: string | null;
  is_featured: boolean | null; is_verified: boolean | null; empresa?: boolean;
}

export interface Vitrine {
  products: P[]; cats: Cat[]; lojas: Loja[]; todas: Loja[];
  parcial?: boolean; // há mais produtos na base do que os da montra
}

export const kz = (n: number) => `${Number(n).toLocaleString("pt-PT", { useGrouping: "always" } as any).replace(/[.\u00a0\u202f]/g, " ")} Kz`;
export const recorte = (n: string) => `/teste/recortes/${n}.webp`;
export const semExemplo = (n: string) => n.replace(/\s*\(exemplo\)/i, "");
export const paginaLoja = (l: Loja) => (l.empresa ? `/empresa/${l.id}` : `/vendedor/${l.id}`);

// A última vitrine fica guardada no telemóvel: na visita seguinte a página
// aparece logo, e só depois confirma na base se algo mudou.
const GUARDA = "zangu_vitrine_2";
function lerGuardada(): { t: number; d: any } | null {
  try {
    const x = JSON.parse(localStorage.getItem(GUARDA) || "null");
    return x && x.d && Date.now() - x.t < 1000 * 60 * 60 * 24 ? x : null;
  } catch { return null; }
}

const COLUNAS = "id,title,price,old_price,discount_percent,image_url,category_id,seller_id,company_id,rating,total_reviews,free_shipping,free_shipping_scope,free_shipping_province_id,stock,sales_count,condition";
const LIMITE = 900;
export const POR_LOJA = 80;
const VAZIO: P[] = [];

// A montra leva no máximo POR_LOJA de cada loja, à vez, para uma loja muito
// grande não tapar as outras. Sem a função na base, ficam os mais recentes.
const produtosDaMontra = async () => {
  const r: any = await (supabase as any).rpc("zg_vitrine", { por_loja: POR_LOJA }).select(COLUNAS);
  if (!r.error) return r;
  return (supabase as any).from("products").select(COLUNAS)
    .eq("is_active", true).eq("is_digital", false).order("created_at", { ascending: false }).order("id").limit(LIMITE);
};

// Todos os produtos à venda, aos bocados de mil.
const todosOsProdutos = async () => {
  const linhas: any[] = [];
  for (let de = 0; de < 8000; de += 1000) {
    const r: any = await (supabase as any).from("products").select(COLUNAS)
      .eq("is_active", true).eq("is_digital", false).order("created_at", { ascending: false }).order("id").range(de, de + 999);
    if (r.error) throw r.error;
    linhas.push(...r.data);
    if (r.data.length < 1000) break;
  }
  return linhas;
};

// Miniaturas de 480px das fotos de capa (se falhar, usa-se a grande).
// Só as das fotos guardadas no nosso lado: os produtos importados já trazem a
// pequena no próprio produto, e pedi-las aqui gastava dados para nada.
const pedirMiniaturas = () =>
  (supabase as any).from("product_media").select("url,thumb_url").eq("is_cover", true).not("thumb_url", "is", null).like("url", "%.supabase.co/%").limit(1000);

function preparar(linhas: any[], provinciasDados: any[], media: any[]): P[] {
  const miniaturas = new Map(media.map((x) => [x.url as string, x.thumb_url as string]));
  const provincias = new Map(provinciasDados.map((x) => [String(x.id), x.name as string]));
  // Só há "entrega grátis" quando o pagamento também a aplica: é preciso
  // ter uma zona definida, e o cartão diz qual é.
  return (linhas as P[]).map((x) => {
    const zona = x.free_shipping && x.free_shipping_scope && x.free_shipping_scope !== "nenhum";
    const nome = provincias.get(String(x.free_shipping_province_id));
    const zonaGratis = !zona ? null
      : x.free_shipping_scope === "toda_provincia" ? (nome ? `Em ${nome}` : "Em algumas zonas")
      : nome ? `Em alguns municípios de ${nome}` : "Em alguns municípios";
    const image_url = (x.image_url && miniaturas.get(x.image_url)) || x.image_url;
    return { ...x, image_url, free_shipping: !!zona, zonaGratis };
  });
}

// Produtos, categorias, lojas e empresas que a página inicial e as páginas
// de categoria usam. É uma só consulta, partilhada entre todas.
export const useVitrine = () => {
  const [guardada] = useState(lerGuardada);
  return useQuery({
    queryKey: ["home_vitrine"],
    staleTime: 1000 * 60 * 5,
    initialData: guardada?.d as Vitrine | undefined,
    initialDataUpdatedAt: guardada?.t,
    queryFn: async (): Promise<Vitrine> => {
      const [p, c, s, e, pr, m] = await Promise.all([
        produtosDaMontra(),
        supabase.from("categories").select("id,name,slug,image_url,color,parent_id").eq("is_active", true).order("sort_order"),
        supabase.from("sellers").select("id,name,slug,logo_url,cover_url,is_featured,is_verified")
          .eq("is_active", true).order("featured_order"),
        (supabase as any).from("companies").select("id,name,slug,logo_url,cover_url,is_featured,is_verified").eq("is_active", true),
        (supabase as any).from("provinces").select("id,name"),
        pedirMiniaturas(),
      ]);
      if (p.error) throw p.error;
      const vendedores = (s.data || []) as Loja[];
      const empresas = ((e.data || []) as Loja[]).map((x) => ({ ...x, empresa: true }));
      const products = preparar((p.data || []) as any[], (pr.data || []) as any[], (m.data || []) as any[]);
      const porLoja = new Map<string, number>();
      products.forEach((x) => { const k = x.seller_id || x.company_id || ""; porLoja.set(k, (porLoja.get(k) || 0) + 1); });
      const vitrine: Vitrine = {
        parcial: products.length >= LIMITE || [...porLoja.values()].some((n) => n >= POR_LOJA),
        products,
        cats: (c.data || []) as Cat[],
        lojas: vendedores.filter((l) => l.is_featured),
        todas: [...vendedores, ...empresas],
      };
      try { localStorage.setItem(GUARDA, JSON.stringify({ t: Date.now(), d: vitrine })); } catch { /* sem espaço: segue sem guardar */ }
      return vitrine;
    },
  });
};

// Todos os produtos de uma loja, já prontos para os cartões.
export const useProdutosDaLoja = (coluna: "seller_id" | "company_id", id: string) =>
  useQuery({
    queryKey: ["loja_produtos", coluna, id],
    enabled: !!id,
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      // Aos bocados de mil, para uma loja grande aparecer inteira.
      const todos = async () => {
        const linhas: any[] = [];
        let colunas = `${COLUNAS},store_section`;
        for (let de = 0; de < 6000; de += 1000) {
          let r: any = await (supabase as any).from("products").select(colunas).eq(coluna, id)
            .eq("is_active", true).order("created_at", { ascending: false }).order("id").range(de, de + 999);
          // Enquanto o site real não tiver os separadores, vive sem eles.
          if (r.error?.code === "42703" && colunas !== COLUNAS) { colunas = COLUNAS; de -= 1000; continue; }
          if (r.error) throw r.error;
          linhas.push(...r.data);
          if (r.data.length < 1000) break;
        }
        return linhas;
      };
      const [p, pr, m] = await Promise.all([
        todos(),
        (supabase as any).from("provinces").select("id,name"),
        pedirMiniaturas(),
      ]);
      return preparar(p, (pr.data || []) as any[], (m.data || []) as any[]);
    },
  });

// Tudo o que há à venda: para pesquisar e para as páginas que listam
// produtos. Enquanto a montra tiver tudo, usa-a; senão pede o resto à base.
export const useCatalogo = (vitrine: Vitrine | undefined) => {
  const { data, isError } = useQuery({
    queryKey: ["catalogo"],
    enabled: !!vitrine?.parcial,
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const [p, pr, m] = await Promise.all([
        todosOsProdutos(),
        (supabase as any).from("provinces").select("id,name"),
        pedirMiniaturas(),
      ]);
      return preparar(p, (pr.data || []) as any[], (m.data || []) as any[]);
    },
  });
  return {
    products: (vitrine?.parcial && data) || vitrine?.products || VAZIO,
    completo: !!vitrine && (!vitrine.parcial || !!data || isError),
  };
};

// Os produtos de uma ou várias categorias. Enquanto o site for pequeno já vêm
// todos na vitrine; quando passar do limite dela, pede-os à base, para não
// faltar nenhum.
export const useProdutosDe = (vitrine: Vitrine | undefined, ids: string[]) => {
  const cheia = !!vitrine?.parcial;
  const chave = ids.join(",");
  const daVitrine = useMemo(
    () => (vitrine?.products || []).filter((p) => p.category_id && chave.split(",").includes(p.category_id)),
    [vitrine, chave],
  );
  const { data } = useQuery({
    queryKey: ["categoria_produtos", ...ids],
    enabled: cheia && ids.length > 0,
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const [p, pr, m] = await Promise.all([
        supabase.from("products").select(COLUNAS).in("category_id", ids)
          .eq("is_active", true).order("created_at", { ascending: false }).order("id").limit(1000),
        (supabase as any).from("provinces").select("id,name"),
        pedirMiniaturas(),
      ]);
      if (p.error) throw p.error;
      return preparar((p.data || []) as any[], (pr.data || []) as any[], (m.data || []) as any[]);
    },
  });
  return cheia && data ? data : daVitrine;
};

export type Oferta = P & { promotion_ends_at?: string | null; foto_grande?: string | null; recorte?: string | null };

// Os produtos que o administrador pôs no palco, tenham ou não desconto.
export const useProdutos = (ids: string[]) =>
  useQuery({
    queryKey: ["palco_produtos", ids],
    enabled: ids.length > 0,
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      let colunas = `${COLUNAS},promotion_ends_at`;
      const pedir = () => (supabase as any).from("products").select(colunas).eq("is_active", true).in("id", ids);
      let r: any = await pedir();
      if (r.error?.code === "42703") { colunas = COLUNAS; r = await pedir(); }
      if (r.error) throw r.error;
      const [pr, m] = await Promise.all([(supabase as any).from("provinces").select("id,name"), pedirMiniaturas()]);
      const produtos = preparar(r.data.map((x: any) => ({ ...x, foto_grande: x.image_url })), (pr.data || []) as any[], (m.data || []) as any[]) as Oferta[];
      // Na ordem em que foram escolhidos.
      return ids.map((id) => produtos.find((p) => p.id === id)).filter(Boolean) as Oferta[];
    },
  });

// Só os produtos em oferta (são poucos): a página de promoções não precisa de
// descarregar o catálogo todo, por isso abre depressa.
export const useOfertas = (tipo: "desconto" | "frete") =>
  useQuery({
    queryKey: ["ofertas", tipo],
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      let colunas = `${COLUNAS},promotion_ends_at`;
      const linhas: any[] = [];
      for (let de = 0; de < 4000; de += 1000) {
        const base = (supabase as any).from("products").select(colunas).eq("is_active", true);
        const r: any = await (tipo === "frete" ? base.eq("free_shipping", true) : base.gt("discount_percent", 0))
          .order("created_at", { ascending: false }).order("id").range(de, de + 999);
        // Enquanto o site real não tiver a data de fim, vive sem o relógio.
        if (r.error?.code === "42703" && colunas !== COLUNAS) { colunas = COLUNAS; de -= 1000; continue; }
        if (r.error) throw r.error;
        linhas.push(...r.data);
        if (r.data.length < 1000) break;
      }
      const [c, pr, m] = await Promise.all([
        supabase.from("categories").select("id,name,slug,image_url,color,parent_id").eq("is_active", true).order("sort_order"),
        (supabase as any).from("provinces").select("id,name"),
        pedirMiniaturas(),
      ]);
      // «preparar» troca a foto pela miniatura; a grande fica guardada para o destaque.
      const produtos = preparar(linhas.map((x) => ({ ...x, foto_grande: x.image_url })), (pr.data || []) as any[], (m.data || []) as any[]) as Oferta[];
      return {
        produtos: tipo === "frete" ? produtos.filter((p) => p.zonaGratis) : produtos,
        cats: (c.data || []) as Cat[],
      };
    },
  });
