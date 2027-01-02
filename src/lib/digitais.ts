import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// E-books e outros produtos que chegam em ficheiro: têm apresentação própria.
export interface Ebook {
  id: string; title: string; price: number; old_price: number | null; discount_percent: number | null;
  image_url: string | null; sales_count: number | null; rating: number | null; total_reviews: number | null;
}

const COLUNAS = "id,title,price,old_price,discount_percent,image_url,sales_count,rating,total_reviews";

// Lê aos bocados; se a base ainda não tiver a marca, não há e-books.
const ler = async <T,>(colunas: string): Promise<T[]> => {
  const linhas: T[] = [];
  for (let de = 0; de < 5000; de += 1000) {
    const r = await (supabase as any).from("products").select(colunas).eq("is_active", true).eq("is_digital", true)
      .order("sales_count", { ascending: false }).order("created_at", { ascending: false }).order("id").range(de, de + 999);
    if (r.error?.code === "42703") return [];
    if (r.error) throw r.error;
    linhas.push(...r.data);
    if (r.data.length < 1000) break;
  }
  return linhas;
};

export const useEbooks = (ligado = true) =>
  useQuery({ queryKey: ["ebooks"], enabled: ligado, staleTime: 1000 * 60 * 5, queryFn: () => ler<Ebook>(COLUNAS) });

/** Quais são digitais, para um cartão saber como se mostrar. */
export const useDigitais = () => {
  const { data } = useQuery({ queryKey: ["digitais"], staleTime: 1000 * 60 * 5, queryFn: () => ler<{ id: string }>("id") });
  return useMemo(() => new Set((data || []).map((x) => x.id)), [data]);
};

// Os temas da livraria, pelas palavras do título.
/** Títulos de conteúdo íntimo: ficam na livraria, mas não na estante da página inicial. */
export const EBOOK_INTIMO = /orgasm|\bsexo\b|sexual|p[eé]nis|vagina|er[oó]tic|kama ?sutra|intimidade|na cama|prazer/i;

export const TEMAS_EBOOK: { id: string; nome: string; re: RegExp }[] = [
  { id: "dinheiro", nome: "Dinheiro e negócios", re: /dinheiro|stock|contabil|com[eé]rci|neg[oó]cio|renda|finan|invest|empreend|riqueza|kz\b|milion|lucr|sal[aá]rio|poupar/i },
  { id: "vendas", nome: "Marketing e vendas", re: /marketing|vend|cliente|tr[aá]fego|an[uú]ncio|whatsapp|importa|exporta|afili/i },
  { id: "receitas", nome: "Cozinha", re: /receita|bolo|gelado|cozinh|culin|doce|funge|forno|confeit|coquet/i },
  { id: "saude", nome: "Saúde e beleza", re: /sa[uú]de|emagre|pele|cabelo|beleza|dieta|gravidez|beb[eé]|treino|sono|ansied|depress/i },
  { id: "relacoes", nome: "Relações", re: /relacionamento|mulher|homem|amor|casamento|namor|cantada|sedu|amizade|sexo|sexual/i },
  { id: "estudo", nome: "Estudo e trabalho", re: /emprego|concurso|excel|ingl[eê]s|english|inform[aá]tica|programa|curso|entrevista|estud|gest[aã]o|contabil|direito/i },
];
