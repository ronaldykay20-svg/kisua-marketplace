import { supabase } from "@/integrations/supabase/client";
import { adivinharCategoria } from "@/lib/adivinharCategoria";
import { bd, type Categoria, type Linha, type LojaImportada, type Municipio } from "./comum";
import { coleccoesUteis, escolherSeccoes, seccaoDaCategoria } from "./seccoes";

// Lê a loja no servidor, página a página, e guarda o que vier.

export const MAXIMO = 5000;
const POR_PAGINA = 1000;

type Corpo = { links: string; plataforma?: string; pagina?: number; linha?: string; linhas?: boolean };

const chamar = async (funcao: string, corpo: Corpo) => {
  const { data, error } = await supabase.functions.invoke(funcao, { body: corpo });
  if (!error) return { data, erro: "" };
  const resposta = await (error as any).context?.json?.().catch(() => null);
  return { data: null, erro: String(resposta?.erro || "") };
};

/** Quando o leitor principal não percebe o site, o segundo tenta (Redicom, ex.: Kibabo) ou diz porquê. */
const NAO_PERCEBEU = /^$|Não consegui ler este site|não mostra as linhas|Não foi possível ler a loja/;

const doServidor = async (corpo: Corpo, falha: string) => {
  if (corpo.plataforma === "redicom") {
    const r = await chamar("importar-redicom", corpo);
    if (!r.data) throw new Error(r.erro || falha);
    return r.data;
  }
  const r = await chamar("importar-loja", corpo);
  if (r.data) return r.data;
  if (!corpo.plataforma && NAO_PERCEBEU.test(r.erro)) {
    const outro = await chamar("importar-redicom", corpo);
    if (outro.data) return outro.data;
    throw new Error(outro.erro || r.erro || falha);
  }
  throw new Error(r.erro || falha);
};

const pedir = async (corpo: Corpo) => (await doServidor(corpo, "Não foi possível ler a loja.")).lote;

/** As linhas (colecções ou categorias) da loja, para escolher quais trazer. */
export const verLinhas = async (link: string): Promise<{ plataforma: string; dominio: string; linhas: Linha[] }> =>
  (await doServidor({ links: link, linhas: true }, "Não foi possível ver as linhas da loja.")).loja;

/** Os separadores do site Shopify, produto a produto. */
const separadoresShopify = async (lojaId: string, link: string, progresso: (texto: string) => void) => {
  const { linhas, dominio } = await verLinhas(link);
  const uteis = coleccoesUteis(linhas);
  const membros: Record<string, string[]> = {};
  let falta = uteis.map((l) => l.id);
  // O que o site não der à primeira pede-se outra vez, depois de uma pausa.
  for (let volta = 0; volta < 3 && falta.length; volta++) {
    if (volta) await new Promise((ok) => setTimeout(ok, 8000));
    const falhadas: string[] = [];
    for (let i = 0; i < falta.length; i += 12) {
      progresso(`A arrumar em separadores… ${Object.keys(membros).length} de ${uteis.length}`);
      const { data, error } = await supabase.functions.invoke("importar-loja", { body: { links: link, membros: falta.slice(i, i + 12) } });
      if (error) falhadas.push(...falta.slice(i, i + 12));
      else { Object.assign(membros, data.membros); falhadas.push(...data.falhadas); }
    }
    falta = falhadas;
  }
  // Com muito em falta, os separadores antigos são melhores do que uns a meio.
  if (falta.length > 2) throw new Error("O site não deixou ler os separadores todos.");
  const mapa = escolherSeccoes(uteis, membros, dominio);
  if (!mapa.size) return;
  const { error } = await bd.rpc("zg_guardar_seccoes", { p_loja: lojaId, p_mapa: Object.fromEntries(mapa) });
  if (error) throw error;
};

const semAcentos = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** «sandálias, chinelos» → só o que tiver uma das palavras no nome ou no tipo. */
const filtrar = (filtro: string | null | undefined) => {
  const palavras = semAcentos(filtro ?? "").split(",").map((p) => p.trim().replace(/s$/, "")).filter(Boolean);
  return (p: { titulo: string; categoria?: string }) => !palavras.length || palavras.some((w) => semAcentos(`${p.titulo} ${p.categoria ?? ""}`).includes(w));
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
  /** O site não deixou ler os separadores. */
  semSeparadores?: boolean;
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
  /** Só estas linhas. Sem isto, fica o que a loja já tinha escolhido. */
  linhas?: Linha[];
  plataforma?: string;
  filtro?: string | null;
}

export const lerEGuardar = async ({ links, margem = 20, loja, linhas, plataforma, filtro, categorias, municipios, progresso }: Opcoes): Promise<Resultado> => {
  const escolhidas = linhas ?? loja?.linhas ?? [];
  const palavras = filtro !== undefined ? filtro : loja?.filtro;
  const interessa = filtrar(palavras);
  const inicio = new Date().toISOString();
  const idDe = new Map(categorias.map((c) => [c.slug, c.id]));
  progresso("A ler a loja…");

  // Uma loja lida por links só se actualiza voltando a abrir cada produto.
  const antesDaLoja = loja ? await guardados(loja.id) : [];
  const porLinks = loja?.plataforma === "paginas";
  const meusLinks = porLinks ? antesDaLoja.map((p) => p.link_origem).filter(Boolean) as string[] : [];
  if (porLinks && !meusLinks.length) throw new Error("Esta loja não tem links para voltar a ler.");

  const endereco = loja?.site_url ?? links!;
  const porLinha = !porLinks && escolhidas.length > 0;
  const primeiro = porLinks
    ? await pedir({ links: meusLinks.slice(0, 10).join("\n"), plataforma: "paginas" })
    : porLinha
      ? await pedir({ links: endereco, plataforma: plataforma ?? loja!.plataforma, pagina: 1, linha: escolhidas[0].id })
      : await pedir(loja ? { links: endereco, plataforma: loja.plataforma, pagina: 1 } : { links: endereco });

  const dados = primeiro.dados;
  let { data: antiga, error: e1 } = await bd.from("lojas_importadas").select("*").eq("dominio", loja?.dominio ?? primeiro.dominio).maybeSingle();
  if (e1) throw e1;
  const escolha = { linhas: escolhidas.map(({ id, nome }) => ({ id, nome })), filtro: palavras?.trim() || null };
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
    const so_links = primeiro.plataforma === "paginas" && antiga.plataforma !== "paginas";
    const { error } = await bd.from("lojas_importadas")
      .update({ ...doSite, ...emFalta, ...(so_links ? {} : { plataforma: primeiro.plataforma, ...escolha }), ...(primeiro.produtos.length ? { moeda } : {}) }).eq("id", antiga.id);
    if (error) throw error;
  } else {
    const { data, error } = await bd.from("lojas_importadas")
      .insert({ ...doSite, ...emFalta, ...escolha, dominio: primeiro.dominio, site_url: primeiro.site_url, plataforma: primeiro.plataforma, moeda, nome: dados?.nome || primeiro.dominio, margem })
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
    for (const p of lote.produtos.filter(interessa)) {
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
        // No Shopify os separadores vêm das colecções, lidas no fim.
        ...(lote.plataforma === "shopify" ? {} : { seccao: seccaoDaCategoria(p.categoria || "", primeiro.dominio) || null }),
        variantes: p.variantes ?? [],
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
    // Sem linhas escolhidas há um só «caminho»: a loja toda.
    const caminhos = porLinha ? escolhidas.map((l) => l.id) : [undefined];
    for (const [i, linha] of caminhos.entries()) {
      let lote = i === 0 ? primeiro : await pedir({ links: antiga.site_url, plataforma: primeiro.plataforma, pagina: 1, linha });
      if (i > 0) await guardar(lote);
      while (lote.proximo && vistos.size < MAXIMO) {
        lote = await pedir({ links: antiga.site_url, plataforma: lote.plataforma, pagina: lote.proximo, linha });
        await guardar(lote);
      }
      if (lote.proximo || !lote.completo) completo = false;
    }
  }

  // Só se dá um produto como desaparecido quando o catálogo foi lido até ao fim.
  let desaparecidos = removidos.length;
  if (completo && primeiro.plataforma !== "paginas") {
    const emFaltaNoSite = antes.filter((p) => !p.removido && !vistos.has(p.ref_origem)).length;
    const muitos = emFaltaNoSite > 10 && emFaltaNoSite > antes.length / 2;
    if (!muitos || window.confirm(`Agora vieram ${vistos.size} produtos e a loja tinha ${antes.length}. Esconder os ${emFaltaNoSite} que ficaram de fora?`)) {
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

  // Sem separadores a loja funciona na mesma: uma falha aqui não estraga a leitura.
  let semSeparadores = false;
  if (primeiro.plataforma === "shopify") {
    try { await separadoresShopify(id, antiga.site_url, progresso); } catch (e) { console.error(e); semSeparadores = true; }
  }

  return { id, lidos: vistos.size, novos: jaExistia ? novos : vistos.size, precos, desaparecidos, ignorados, completo, semSeparadores };
};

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
