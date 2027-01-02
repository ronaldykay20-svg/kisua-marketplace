import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { bd, type Linha } from "./comum";

// Os produtos são lidos no servidor (função «importar-fundo»): o painel só põe
// a leitura na fila e vai vendo como está. Pode-se fechar a página.

type Corpo = { links: string; plataforma?: string; pagina?: number; linha?: string; linhas?: boolean };

const chamar = async (funcao: string, corpo: Corpo) => {
  const { data, error } = await supabase.functions.invoke(funcao, { body: corpo });
  if (!error) return { data, erro: "" };
  const resposta = await (error as any).context?.json?.().catch(() => null);
  return { data: null, erro: String(resposta?.erro || "") };
};

/** Quando o leitor principal não percebe o site, tentam-se os outros dois. */
const NAO_PERCEBEU = /^$|Não consegui ler este site|não mostra as linhas|Não foi possível ler a loja/;
const LEITORES: Record<string, string> = { redicom: "importar-redicom", mapa: "importar-geral" };

/** Só o endereço do site, sem página nenhuma. */
const soOSite = (links: string) => {
  const partes = links.trim().split(/[\s,]+/);
  return partes.length === 1 && partes[0].replace(/^https?:\/\//i, "").replace(/\/+$/, "").indexOf("/") < 0;
};

const doServidor = async (corpo: Corpo, falha: string) => {
  const proprio = LEITORES[corpo.plataforma ?? ""];
  if (proprio) {
    const r = await chamar(proprio, corpo);
    if (!r.data) throw new Error(r.erro || falha);
    return r.data;
  }
  const r = await chamar("importar-loja", corpo);
  if (r.data) {
    // Na página inicial de um site pode haver um só produto em destaque: o mapa do site diz mais.
    if (!corpo.plataforma && r.data.lote?.plataforma === "paginas" && soOSite(corpo.links)) {
      const mapa = await chamar("importar-geral", corpo);
      if (mapa.data) return mapa.data;
    }
    return r.data;
  }
  if (!corpo.plataforma && NAO_PERCEBEU.test(r.erro)) {
    const redicom = await chamar("importar-redicom", corpo);
    if (redicom.data) return redicom.data;
    const geral = await chamar("importar-geral", corpo);
    if (geral.data) return geral.data;
    throw new Error(geral.erro || redicom.erro || r.erro || falha);
  }
  throw new Error(r.erro || falha);
};

/** As linhas (colecções ou categorias) da loja, para escolher quais trazer. */
export const verLinhas = async (link: string): Promise<{ plataforma: string; dominio: string; linhas: Linha[] }> =>
  (await doServidor({ links: link, linhas: true }, "Não foi possível ver as linhas da loja.")).loja;

export interface Pedido {
  links?: string;
  margem?: number;
  linhas?: { id: string; nome: string; total?: number | null }[];
  plataforma?: string;
  filtro?: string | null;
  continuar?: boolean;
}

export interface Leitura {
  id: string;
  nome: string;
  loja_id: string | null;
  estado: "a_ler" | "terminada" | "falhou" | "parada";
  lidos: number;
  novos: number;
  precos: number;
  desaparecidos: number;
  ignorados: number;
  total: number | null;
  nota: string | null;
  vista: boolean;
  criada_em: string;
}

const acordar = () => { supabase.functions.invoke("importar-fundo", { body: {} }).catch(() => {}); };

export const comecarLeitura = async (nome: string, pedido: Pedido, lojaId?: string) => {
  const { error } = await bd.from("importacoes").insert({ nome, pedido, loja_id: lojaId ?? null });
  if (error) throw new Error(error.code === "23505" ? "Esta loja já está a ser lida." : error.message);
  acordar(); // mesmo que falhe, o despertador apanha-a em menos de um minuto
};

export const pararLeitura = async (id: string) => {
  const { error } = await bd.from("importacoes").update({ estado: "parada", terminada_em: new Date().toISOString() }).eq("id", id).eq("estado", "a_ler");
  if (error) throw error;
};

export const darPorVista = (lojaId: string) =>
  bd.from("importacoes").update({ vista: true }).eq("loja_id", lojaId).neq("estado", "a_ler").eq("vista", false);

export const useLeituras = () =>
  useQuery<Leitura[]>({
    queryKey: ["importacoes"],
    queryFn: async () => {
      const { data, error } = await bd.from("importacoes").select("*").order("criada_em", { ascending: false }).limit(40);
      if (error) throw error;
      return data;
    },
    refetchInterval: (q) => (q.state.data?.some((l) => l.estado === "a_ler") ? 4000 : false),
  });

/** Passa a loja toda para o site, cem produtos de cada vez. */
export const publicar = async (lojaId: string, progresso: (texto: string) => void) => {
  let depois: string | null = null;
  let feitos = 0;
  do {
    progresso(feitos ? `A publicar… ${feitos}` : "A publicar…");
    const { data, error }: { data: string | null; error: any } =
      await bd.rpc("publicar_loja_importada_lote", { p_loja: lojaId, p_depois: depois, p_limite: 50 });
    if (error) throw error;
    depois = data;
    feitos += 50;
  } while (depois);
};
