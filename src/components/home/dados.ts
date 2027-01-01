import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface P {
  id: string; title: string; price: number; old_price: number | null;
  discount_percent: number | null; image_url: string | null;
  category_id: string | null; seller_id: string | null; company_id: string | null;
  rating: number | null; total_reviews: number | null; free_shipping: boolean | null;
}
export interface Cat { id: string; name: string; slug: string; image_url: string | null; color: string | null; parent_id: string | null }
export interface Loja {
  id: string; name: string; slug: string; logo_url: string | null; cover_url: string | null;
  is_featured: boolean | null; is_verified: boolean | null; empresa?: boolean;
}

export const kz = (n: number) => `${Number(n).toLocaleString("pt-PT", { useGrouping: "always" } as any).replace(/[.\u00a0\u202f]/g, " ")} Kz`;
export const recorte = (n: string) => `/teste/recortes/${n}.webp`;
export const semExemplo = (n: string) => n.replace(/\s*\(exemplo\)/i, "");
export const paginaLoja = (l: Loja) => (l.empresa ? `/empresa/${l.id}` : `/vendedor/${l.id}`);

// Produtos, categorias, lojas e empresas que a página inicial e as páginas
// de departamento usam. É uma só consulta, partilhada entre as duas.
export const useVitrine = () =>
  useQuery({
    queryKey: ["home_vitrine"],
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      const [p, c, s, e] = await Promise.all([
        supabase.from("products")
          .select("id,title,price,old_price,discount_percent,image_url,category_id,seller_id,company_id,rating,total_reviews,free_shipping")
          .eq("is_active", true).order("created_at", { ascending: false }).order("id").limit(600),
        supabase.from("categories").select("id,name,slug,image_url,color,parent_id").eq("is_active", true).order("sort_order"),
        supabase.from("sellers").select("id,name,slug,logo_url,cover_url,is_featured,is_verified")
          .eq("is_active", true).order("featured_order"),
        (supabase as any).from("companies").select("id,name,slug,logo_url,cover_url,is_featured,is_verified").eq("is_active", true),
      ]);
      if (p.error) throw p.error;
      const vendedores = (s.data || []) as Loja[];
      const empresas = ((e.data || []) as Loja[]).map((x) => ({ ...x, empresa: true }));
      return {
        products: (p.data || []) as unknown as P[],
        cats: (c.data || []) as Cat[],
        lojas: vendedores.filter((l) => l.is_featured),
        todas: [...vendedores, ...empresas],
      };
    },
  });
