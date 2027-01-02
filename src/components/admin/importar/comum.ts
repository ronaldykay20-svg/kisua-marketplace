import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// O que as várias partes de «Importar lojas» partilham.

export const bd = supabase as any;

export interface LojaImportada {
  id: string;
  nome: string;
  site_url: string;
  dominio: string;
  plataforma: "woocommerce" | "shopify" | "vtex" | "redicom" | "mapa" | "paginas" | "ficheiro";
  moeda: string;
  cambio: number;
  margem: number;
  unidades: number;
  category_id: string | null;
  autorizado: boolean;
  contacto_dono: string | null;
  seller_id: string | null;
  publicada: boolean;
  logo_url: string | null;
  capa_url: string | null;
  descricao: string | null;
  fotos_site: { logos?: string[]; capas?: string[] } | null;
  telefone: string | null;
  email_loja: string | null;
  morada: string | null;
  municipality_id: string | null;
  lida_em: string | null;
  /** Linhas escolhidas; vazio quer dizer a loja toda. */
  linhas: Linha[] | null;
  /** Só produtos com estas palavras (separadas por vírgulas). */
  filtro: string | null;
  /** Categorias que se vendem; nulo quer dizer todas. */
  categorias: string[] | null;
  /** Onde a leitura parou, para continuar na próxima parte. */
  retoma: Retoma | null;
}

export interface Retoma { caminho: number; pagina: number; inicio: string; total?: number | null; incompleto?: boolean }

/** «Alimentação / Frutas / Banana» → «Alimentação / Frutas» (igual à base de dados). */
export const categoriaCurta = (categoria: string | null | undefined) =>
  (categoria ?? "").split("/").map((p) => p.trim()).filter(Boolean).slice(0, 2).join(" / ");

export interface Linha { id: string; nome: string; total?: number | null }

export interface ProdutoImportado {
  id: string;
  ref_origem: string;
  titulo: string;
  descricao: string | null;
  preco_origem: number;
  imagens: string[];
  miniatura: string | null;
  disponivel: boolean;
  escolhido: boolean;
  removido: boolean;
  link_origem: string | null;
  categoria_auto: string | null;
  categoria_minha: string | null;
  titulo_meu: string | null;
  descricao_minha: string | null;
  preco_meu: number | null;
  variantes: { t1: string; v1: string; t2?: string; v2?: string; disp: boolean }[] | null;
}

/** «7 tamanhos · 2 cores» */
export const resumoOpcoes = (variantes: ProdutoImportado["variantes"]) => {
  const porTipo = new Map<string, Set<string>>();
  for (const v of variantes ?? []) {
    for (const [tipo, valor] of [[v.t1, v.v1], [v.t2, v.v2]]) {
      if (tipo && valor) porTipo.set(tipo, (porTipo.get(tipo) ?? new Set()).add(valor));
    }
  }
  const nomes: Record<string, [string, string]> = { color: ["cor", "cores"], size: ["tamanho", "tamanhos"] };
  return [...porTipo].map(([tipo, valores]) => `${valores.size} ${(nomes[tipo] ?? ["opção", "opções"])[valores.size === 1 ? 0 : 1]}`).join(" · ");
};

export interface Categoria { id: string; slug: string; nome: string }

// Igual ao cálculo feito na base de dados.
export const precoZangu = (preco: number, cambio: number, margem: number) =>
  Math.ceil(Math.round(preco * cambio * (1 + margem / 100) * 100) / 100 / 50) * 50;

export const kz = (n: number) => `${Math.round(n).toLocaleString("pt-PT").replace(/\./g, " ")} Kz`;

export const caixa = "w-full rounded-[5px] border border-[#E5DACB] bg-white px-2.5 py-2 text-sm text-[#2B1A10]";
export const rotulo = "block text-[11px] font-bold text-[#7A6A5B] mb-1";
export const botao = "flex items-center justify-center gap-1.5 rounded-[5px] px-3 py-2 text-[13px] font-bold active:scale-95 transition disabled:opacity-50";

export const useCategorias = () =>
  useQuery<Categoria[]>({
    queryKey: ["importar_categorias"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, slug, name, parent_id").eq("is_active", true).order("sort_order");
      if (error) throw error;
      const pais = data.filter((c) => !c.parent_id);
      return pais.flatMap((p) => [
        { id: p.id, slug: p.slug, nome: p.name },
        ...data.filter((c) => c.parent_id === p.id).map((c) => ({ id: c.id, slug: c.slug, nome: `${p.name} › ${c.name}` })),
      ]);
    },
  });

export interface Municipio { id: string; name: string; province_id: string }

export const useLugares = () =>
  useQuery<{ provincias: { id: string; name: string }[]; municipios: Municipio[] }>({
    queryKey: ["importar_lugares"],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const [p, m] = await Promise.all([
        bd.from("provinces").select("id, name").order("name"),
        bd.from("municipalities").select("id, name, province_id").order("name"),
      ]);
      if (p.error || m.error) throw p.error || m.error;
      return { provincias: p.data, municipios: m.data };
    },
  });
