// O que o administrador escolheu para o topo da página de promoções.
export const CHAVE_PALCO = "promo_palco";
export const LUGARES = 6;

export interface PalcoGuardado {
  /** Produtos que passam primeiro no palco. */
  escolhidos: string[];
  /** Foto sem fundo de cada produto; "" manda usar o quadro branco. */
  recortes: Record<string, string>;
}

export function lerPalco(texto?: string | null): PalcoGuardado {
  try {
    const x = JSON.parse(texto || "{}");
    return {
      escolhidos: Array.isArray(x?.escolhidos) ? x.escolhidos.filter((i: unknown) => typeof i === "string") : [],
      recortes: x?.recortes && typeof x.recortes === "object" && !Array.isArray(x.recortes) ? x.recortes : {},
    };
  } catch {
    return { escolhidos: [], recortes: {} };
  }
}
