// Guarda neste aparelho o passo onde a pessoa deixou a compra, para o aviso
// "compra por terminar" saber o que mostrar e para onde voltar.
export type Passo = "address" | "payment" | "confirm";
export interface CompraPendente {
  passo: Passo;
  t: number;
  solo?: { productId: string; variantId?: string | null; quantity: number } & Record<string, unknown>;
  selecao?: boolean;
  itens?: string[]; // o que estava marcado no carrinho
}

const chave = (userId: string) => `zg_compra_passo:${userId}`;
const VALIDADE = 72 * 60 * 60 * 1000;

export const marcarCompra = (userId: string, dados: Omit<CompraPendente, "t">) => {
  try { localStorage.setItem(chave(userId), JSON.stringify({ ...dados, t: Date.now() })); } catch { /* sem armazenamento */ }
};

export const lerCompra = (userId: string): CompraPendente | null => {
  try {
    const c = JSON.parse(localStorage.getItem(chave(userId)) || "null") as CompraPendente | null;
    return c && Date.now() - c.t < VALIDADE ? c : null;
  } catch { return null; }
};

export const limparCompra = (userId: string) => {
  try { localStorage.removeItem(chave(userId)); } catch { /* sem armazenamento */ }
};
