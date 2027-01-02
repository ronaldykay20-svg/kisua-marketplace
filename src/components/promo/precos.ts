import type { Oferta } from "@/components/home/dados";

/** Quanto se poupa, em Kz. */
export const poupanca = (p: Oferta) => (p.old_price && p.old_price > p.price ? p.old_price - p.price : 0);

/** A percentagem de desconto, a que vier na base ou a que sai dos preços. */
export const desconto = (p: Oferta) =>
  p.discount_percent || (poupanca(p) ? Math.round((poupanca(p) / p.old_price!) * 100) : 0);

/** Poucas unidades: de 1 a 5. */
export const restam = (p: Oferta) => (p.stock != null && p.stock > 0 && p.stock <= 5 ? p.stock : null);
