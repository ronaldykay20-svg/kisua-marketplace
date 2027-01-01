import { supabase } from "@/integrations/supabase/client";
import { adivinharCategoria } from "@/lib/adivinharCategoria";
import { bd, type Categoria, type LojaImportada, type Municipio } from "./comum";

// Lê a loja no servidor, página a página, e guarda o que vier.

export const MAXIMO = 5000;
const POR_PAGINA = 1000;

const pedir = async (corpo: { links: string; plataforma?: string; pagina?: number }) => {
  const { data, error } = await supabase.functions.invoke("importar-loja", { body: corpo });
  if (error) {
    const resposta = await (error as any).context?.json?.().catch(() => null);
    throw new Error(resposta?.erro || "Não foi possível ler a loja.");
  }
  return data.lote;
};

const limpar = (s: string) => ` ${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ")} `;

/** Município escrito na morada do site (o nome mais comprido ganha). */
const municipioDaMorada = (morada: string, municipios: Municipio[]) => {
  const texto = limpar(morada);
  return [...municipios].sort((a, b) => b.name.length - a.name.length).find((m) => texto.includes(limpar(m.name)))?.id ?? null;
};

/** Tudo o que já está guardado desta loja, aos bocados de mil. */
const guardados = async (lojaId: string) => {
  const linhas: { ref_origem: string; preco_origem: number; removido: boolean; link_origem: string | null }[] = [];
  for (let de = 0; ; de += POR_PAGINA) {
    const { data, error } = await bd.from("produtos_importados").select("ref_origem,preco_origem,removido,link_origem")
      .eq("loja_id", lojaId).order("id").range(de, de + POR_PAGINA - 1);
    if (error) throw error;
    linhas.push(...data);
    if (data.length < POR_PAGINA) return linhas;
  }
};

export interface Resultado {
  id: string;
  lidos: number;
  novos: number;
  precos: number;
  desaparecidos: number;
  ignorados: number;
  /** Falso quando não se chegou ao fim do catálogo. */
  completo: boolean;
}

interface Opcoes {
  categorias: Categoria[];
  municipios: Municipio[];
  progresso: (texto: string) => void;
  /** Link escrito pelo administrador (loja nova) ... */
  links?: string;
  margem?: number;
  /** ... ou loja já importada, para actualizar. */
  loja?: LojaImportada;
}

export const lerEGuardar = async ({ links, margem = 20, loja, categorias, municipios, progresso }: Opcoes): Promise<Resultado> => {
  const inicio = new Date().toISOString();
  const idDe = new Map(categorias.map((c) => [c.slug, c.id]));
  progresso("A ler a loja…");

  // Uma loja lida por links só se actualiza voltando a abrir cada produto.
  const antesDaLoja = loja ? await guardados(loja.id) : [];
  const porLinks = loja?.plataforma === "paginas";
  const meusLinks = porLinks ? antesDaLoja.map((p) => p.link_origem).filter(Boolean) as string[] : [];
  if (porLinks && !meusLinks.length) throw new Error("Esta loja não tem links para voltar a ler.");

  const primeiro = porLinks
    ? await pedir({ links: meusLinks.slice(0, 10).join("\n"), plataforma: "paginas" })
    : await pedir(loja ? { links: loja.site_url, plataforma: loja.plataforma, pagina: 1 } : { links: links! });

  const dados = primeiro.dados;
  let { data: antiga, error: e1 } = await bd.from("lojas_importadas").select("*").eq("dominio", loja?.dominio ?? primeiro.dominio).maybeSingle();
  if (e1) throw e1;
  const doSite = dados ? {
    fotos_site: { logos: dados.logos, capas: dados.capas },
    telefone: dados.telefone || antiga?.telefone || null,
    email_loja: dados.email || antiga?.email_loja || null,
    morada: dados.morada || antiga?.morada || null,
  } : {};
  // Só preenche o que ainda está vazio: o que o administrador escolheu fica.
  const emFalta = dados ? {
    ...(!antiga?.logo_url && dados.logos[0] ? { logo_url: dados.logos[0] } : {}),
    ...(!antiga?.capa_url && dados.capas[0] ? { capa_url: dados.capas[0] } : {}),
    ...(!antiga?.descricao && dados.descricao ? { descricao: dados.descricao } : {}),
    ...(!antiga?.municipality_id && dados.morada ? { municipality_id: municipioDaMorada(dados.morada, municipios) } : {}),
  } : {};

  const jaExistia = !!antiga;
  const antes = jaExistia ? (loja ? antesDaLoja : await guardados(antiga.id)) : [];
  const moeda = primeiro.moeda ?? antiga?.moeda ?? "AOA";
  if (jaExistia) {
    const plataforma = antiga.plataforma !== "paginas" && primeiro.plataforma === "paginas" ? antiga.plataforma : primeiro.plataforma;
    const { error } = await bd.from("lojas_importadas")
      .update({ ...doSite, ...emFalta, plataforma, ...(primeiro.produtos.length ? { moeda } : {}) }).eq("id", antiga.id);
    if (error) throw error;
  } else {
    const { data, error } = await bd.from("lojas_importadas")
      .insert({ ...doSite, ...emFalta, dominio: primeiro.dominio, site_url: primeiro.site_url, plataforma: primeiro.plataforma, moeda, nome: dados?.nome || primeiro.dominio, margem })
      .select("*").single();
    if (error) throw error;
    antiga = data;
  }
  const id: string = antiga.id;

  const precoAntes = new Map(antes.map((p) => [p.ref_origem, Number(p.preco_origem)]));
  const vistos = new Set<string>();
  let novos = 0, precos = 0, ignorados = 0;
  const removidos: string[] = [];

  const guardar = async (lote: any) => {
    ignorados += lote.ignorados;
    removidos.push(...lote.removidos);
    const linhas = new Map<string, any>();
    for (const p of lote.produtos) {
      if (!vistos.has(p.ref)) {
        const velho = precoAntes.get(p.ref);
        if (velho === undefined) novos++;
        else if (velho !== p.preco) precos++;
      }
      vistos.add(p.ref);
      const slug = adivinharCategoria(p.titulo, p.categoria);
      linhas.set(p.ref, {
        loja_id: id,
        ref_origem: p.ref,
        titulo: p.titulo,
        descricao: p.descricao,
        preco_origem: p.preco,
        imagens: p.imagens,
        // No WooCommerce a miniatura é pequena demais para os cartões.
        miniatura: lote.plataforma === "woocommerce" ? null : p.miniatura,
        link_origem: p.link,
        disponivel: p.disponivel,
        categoria_origem: p.categoria || null,
        categoria_auto: (slug && idDe.get(slug)) || null,
        removido: false,
        visto_em: inicio,
      });
    }
    const unicas = [...linhas.values()];
    for (let i = 0; i < unicas.length; i += 100) {
      const { error } = await bd.from("produtos_importados").upsert(unicas.slice(i, i + 100), { onConflict: "loja_id,ref_origem" });
      if (error) throw error;
    }
    progresso(`Lidos ${vistos.size} produtos…`);
  };

  let completo = true;
  await guardar(primeiro);
  if (porLinks) {
    for (let i = 10; i < meusLinks.length; i += 10) {
      await guardar(await pedir({ links: meusLinks.slice(i, i + 10).join("\n"), plataforma: "paginas" }));
    }
    if (removidos.length) {
      for (let i = 0; i < removidos.length; i += 50) {
        const { error } = await bd.from("produtos_importados").update({ removido: true, disponivel: false })
          .eq("loja_id", id).in("link_origem", removidos.slice(i, i + 50));
        if (error) throw error;
      }
    }
  } else {
    let lote = primeiro;
    while (lote.proximo && vistos.size < MAXIMO) {
      lote = await pedir({ links: antiga.site_url, plataforma: lote.plataforma, pagina: lote.proximo });
      await guardar(lote);
    }
    completo = !lote.proximo && lote.completo;
  }

  // Só se dá um produto como desaparecido quando o catálogo foi lido até ao fim.
  let desaparecidos = removidos.length;
  if (completo && primeiro.plataforma !== "paginas") {
    const emFaltaNoSite = antes.filter((p) => !p.removido && !vistos.has(p.ref_origem)).length;
    const muitos = emFaltaNoSite > 10 && emFaltaNoSite > antes.length / 2;
    if (!muitos || window.confirm(`O site só mostrou ${vistos.size} produtos e antes havia ${antes.length}. Esconder os ${emFaltaNoSite} que faltam?`)) {
      const { error } = await bd.from("produtos_importados").update({ removido: true, disponivel: false })
        .eq("loja_id", id).or(`visto_em.is.null,visto_em.lt.${inicio}`);
      if (error) throw error;
      desaparecidos = emFaltaNoSite;
    } else {
      completo = false;
    }
  }
  const { error } = await bd.from("lojas_importadas").update({ lida_em: new Date().toISOString() }).eq("id", id);
  if (error) throw error;

  return { id, lidos: vistos.size, novos: jaExistia ? novos : vistos.size, precos, desaparecidos, ignorados, completo };
};

/** Passa a loja toda para o site, cem produtos de cada vez. */
export const publicar = async (lojaId: string, progresso: (texto: string) => void) => {
  let depois: string | null = null;
  let feitos = 0;
  do {
    progresso(feitos ? `A publicar… ${feitos}` : "A publicar…");
    const { data, error }: { data: string | null; error: any } =
      await bd.rpc("publicar_loja_importada_lote", { p_loja: lojaId, p_depois: depois, p_limite: 100 });
    if (error) throw error;
    depois = data;
    feitos += 100;
  } while (depois);
};
