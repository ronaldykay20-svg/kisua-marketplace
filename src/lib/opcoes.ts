// Tamanhos, cores e outras opções de um produto.
// Estrutura: opções «mãe» (ex.: cor) e, dentro de cada uma, opções «filhas» (ex.: tamanho).
import { supabase } from "@/integrations/supabase/client";

const NOMES: Record<string, string> = { color: "Cor", size: "Tamanho", material: "Material", style: "Estilo", weight: "Peso", capacity: "Capacidade", model: "Modelo", voltage: "Voltagem", pack: "Pacote", other: "Opção" };
const tipoDe = (t: string) => (t || "").trim().toLowerCase();
export const nomeDoTipo = (tipo: string) => NOMES[tipoDe(tipo)] ?? tipo;

interface Opcao { id: string; parent_id: string | null; variant_type: string; name: string | null; value: string }

/** «Cor: Preto · Tamanho: 40» */
export const textoDaOpcao = (...opcoes: (Opcao | null | undefined)[]) =>
  opcoes.filter(Boolean).map((o) => `${nomeDoTipo(o!.variant_type)}: ${o!.name || o!.value}`).join(" · ");

/** O nome do que ainda falta escolher («cor», «tamanho»), ou null se já se pode comprar. */
export const opcaoEmFalta = (variantes: Opcao[], escolhidas: Record<string, string>, filhas: Record<string, string>): string | null => {
  const maes = variantes.filter((v) => !v.parent_id);
  for (const tipo of new Set(maes.map((v) => tipoDe(v.variant_type)))) {
    const grupo = maes.filter((v) => tipoDe(v.variant_type) === tipo);
    if (!grupo.some((v) => v.id === escolhidas[tipo])) return nomeDoTipo(tipo).toLowerCase();
  }
  const dasEscolhidas = variantes.filter((v) => v.parent_id && Object.values(escolhidas).includes(v.parent_id));
  if (dasEscolhidas.length && !dasEscolhidas.some((v) => Object.values(filhas).includes(v.id))) {
    return nomeDoTipo(dasEscolhidas[0].variant_type).toLowerCase();
  }
  return null;
};

/** O produto obriga a escolher uma opção antes de ir para o carrinho? */
export const temOpcoes = async (productId: string) => {
  const { count } = await supabase.from("product_variants").select("id", { count: "exact", head: true }).eq("product_id", productId).eq("is_active", true);
  return !!count;
};

/** A linha do carrinho deste produto nesta opção (cada tamanho é uma linha). */
export const linhaDoCarrinho = async (userId: string, productId: string, variantId?: string | null) => {
  let consulta = supabase.from("cart_items").select("id, quantity").eq("user_id", userId).eq("product_id", productId);
  consulta = variantId ? consulta.eq("variant_id", variantId) : consulta.is("variant_id", null);
  const { data } = await consulta.limit(1);
  return data?.[0] ?? null;
};
