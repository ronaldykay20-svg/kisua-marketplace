import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// O que a página «Importa Connosco» e o painel do Adm partilham.

export const bd = supabase as any;

export interface Taxas {
  cambio: number;
  comissao_pct: number;
  alfandega_pct: number;
  envio_usd: number;
  entrega_kz: number;
  frete_gratis: boolean;
  limite_mensal: number;
  limite_ali: number;
  limite_dia: number;
  nota: string;
}

export interface ProdutoLido {
  link: string;
  loja: string;
  titulo: string;
  imagem: string | null;
  preco_usd: number | null;
  opcoes: { nome: string; preco_usd: number; disponivel: boolean }[];
  disponivel: boolean | null;
  aviso: string | null;
  envio_usd?: number | null;
}

export const LOJAS = ["AliExpress", "Shein", "Amazon", "Outra loja"] as const;

/** Um produto que o Adm pôs na montra. */
export interface ProdutoMontra {
  id: string;
  loja: (typeof LOJAS)[number];
  link: string;
  titulo: string;
  imagem: string | null;
  preco_usd: number;
  envio_usd: number | null;
  opcoes: string[];
  visivel: boolean;
}

export const paraPedido = (m: ProdutoMontra): ProdutoLido => ({
  link: m.link, loja: m.loja, titulo: m.titulo, imagem: m.imagem, preco_usd: Number(m.preco_usd),
  opcoes: m.opcoes.map((nome) => ({ nome, preco_usd: Number(m.preco_usd), disponivel: true })),
  disponivel: null, aviso: null, envio_usd: m.envio_usd == null ? null : Number(m.envio_usd),
});

/** A montra; o Adm também recebe os produtos escondidos. */
export const useMontra = (comEscondidos = false) =>
  useQuery({
    queryKey: ["importa_montra", comEscondidos],
    staleTime: 60_000,
    queryFn: async () => {
      let q = bd.from("importa_montra").select("*").order("criado_em", { ascending: false }).limit(200);
      if (!comEscondidos) q = q.eq("visivel", true);
      const { data, error } = await q;
      if (error) throw error;
      return data as ProdutoMontra[];
    },
  });

export type Estado = "pedido" | "confirmado" | "recusado" | "pago" | "comprado" | "enviado" | "entregue" | "cancelado";

export interface Pedido {
  id: string;
  numero: string;
  user_id: string;
  link: string;
  loja: string;
  titulo: string;
  imagem: string | null;
  opcoes: string;
  quantidade: number;
  preco_usd: number;
  preco_lido: boolean;
  captura_path: string | null;
  comprovativo_path: string | null;
  telefone: string;
  cambio: number;
  comissao_pct: number;
  alfandega_pct: number;
  envio_usd: number;
  entrega_kz: number;
  produto_kz: number;
  envio_kz: number;
  alfandega_kz: number;
  comissao_kz: number;
  total_kz: number;
  estado: Estado;
  nota: string;
  criado_em: string;
}

export const ESTADOS: Record<Estado, { nome: string; cor: string }> = {
  pedido: { nome: "À espera de confirmação", cor: "bg-[#FFF1E6] text-[#B4530A]" },
  confirmado: { nome: "Confirmado, falta pagar", cor: "bg-[#EAF2FF] text-[#0053E2]" },
  pago: { nome: "Pago", cor: "bg-[#EEF8F1] text-[#158A4A]" },
  comprado: { nome: "Comprado na loja", cor: "bg-[#EEF8F1] text-[#158A4A]" },
  enviado: { nome: "A caminho", cor: "bg-[#EEF8F1] text-[#158A4A]" },
  entregue: { nome: "Entregue", cor: "bg-[#EEF8F1] text-[#158A4A]" },
  recusado: { nome: "Recusado", cor: "bg-[#FDE8E8] text-[#B42318]" },
  cancelado: { nome: "Cancelado", cor: "bg-[#F1ECE5] text-[#7A6A5B]" },
};

export const kz = (n: number) => `${Math.round(Number(n)).toLocaleString("pt-PT").replace(/\./g, " ")} Kz`;
export const usd = (n: number) => `${Number(n).toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;

export const useTaxas = () =>
  useQuery({
    queryKey: ["importa_taxas"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await bd.from("importa_config").select("*").eq("id", 1).single();
      if (error) throw error;
      return data as Taxas;
    },
  });

/** As mesmas contas que o servidor faz ao guardar o pedido. */
export const calcular = (c: { cambio: number; comissao_pct: number; alfandega_pct: number; entrega_kz: number }, precoUsd: number, qtd: number, envioUsd: number) => {
  const produto = Math.round(precoUsd * qtd * Number(c.cambio));
  const envio = Math.round(envioUsd * Number(c.cambio));
  const alfandega = Math.round(((produto + envio) * Number(c.alfandega_pct)) / 100);
  const comissao = Math.round((produto * Number(c.comissao_pct)) / 100);
  const entrega = Math.round(Number(c.entrega_kz));
  return { produto, envio, alfandega, comissao, entrega, total: produto + envio + alfandega + comissao + entrega };
};

/** Guarda uma imagem ou PDF no cofre privado dos comprovativos. */
export const guardarFicheiro = async (userId: string, tipo: "captura" | "comprovativo", f: File) => {
  if (f.size > 8 * 1024 * 1024) throw new Error("O ficheiro é maior que 8 MB.");
  if (!/^image\/|^application\/pdf$/.test(f.type)) throw new Error("Escolhe uma imagem ou um PDF.");
  const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const caminho = `${userId}/importa-${tipo}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("payment-proofs").upload(caminho, f, { contentType: f.type });
  if (error) throw new Error("Não deu para enviar o ficheiro. Tenta de novo.");
  return caminho;
};
