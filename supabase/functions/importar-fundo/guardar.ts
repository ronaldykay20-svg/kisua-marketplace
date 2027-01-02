// Só no projecto de teste. Lê uma loja, página a página, e guarda o que vier.
// Corre no servidor, uma fatia de cada vez.
import { adivinharCategoria } from "../../../src/lib/adivinharCategoria.ts";
import { coleccoesUteis, escolherSeccoes, seccaoDaCategoria } from "../../../src/components/admin/importar/seccoes.ts";
import { lerLinhas, lerLoja, lerMembros } from "../importar-loja/ler.ts";
import { tratar as redicom } from "../importar-redicom/ler.ts";
import { tratar as geral } from "../importar-geral/leitor.ts";

// deno-lint-ignore no-explicit-any
export type Bd = any;
export interface Categoria { id: string; slug: string }
export interface Municipio { id: string; name: string }
export interface Linha { id: string; nome: string; total?: number | null }
interface Retoma { caminho: number; pagina: number; inicio: string; total?: number | null; incompleto?: boolean }
export interface LojaImportada {
  id: string; dominio: string; site_url: string; plataforma: string;
  linhas: Linha[] | null; filtro: string | null; retoma: Retoma | null;
}

/** «Alimentação / Frutas / Banana» → «Alimentação / Frutas» (igual à base de dados). */
const categoriaCurta = (categoria: string | null | undefined) =>
  (categoria ?? "").split("/").map((p) => p.trim()).filter(Boolean).slice(0, 2).join(" / ");

const POR_PAGINA = 1000;

type Corpo = { links: string; plataforma?: string; pagina?: number; linha?: string; linhas?: boolean };

/** Um pedido a um dos três leitores. Só as mensagens dos leitores chegam ao administrador. */
const chamar = async (leitor: "loja" | "redicom" | "geral", corpo: Corpo) => {
  try {
    if (leitor === "redicom") return { data: await redicom(corpo) as any, erro: "" };
    if (leitor === "geral") {
      // Este leitor devolve a fatia solta (é o «index.ts» dele que a embrulha em «lote»).
      const r: any = await geral(corpo);
      return { data: "loja" in r ? r : { lote: r }, erro: "" };
    }
    const lista = corpo.links.split(/[\s,]+/).filter(Boolean);
    const data: any = corpo.linhas ? { loja: await lerLinhas(lista[0] ?? "") } : { lote: await lerLoja(lista, corpo) };
    return { data, erro: "" };
  } catch (e) {
    if ((e as Error)?.constructor?.name === "Aviso") return { data: null, erro: (e as Error).message };
    console.error(e);
    return { data: null, erro: "" };
  }
};

/** Quando o leitor principal não percebe o site, tentam-se os outros dois. */
const NAO_PERCEBEU = /^$|Não consegui ler este site|não mostra as linhas|Não foi possível ler a loja/;
const LEITORES: Record<string, "redicom" | "geral"> = { redicom: "redicom", mapa: "geral" };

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
  const r = await chamar("loja", corpo);
  if (r.data) {
    // Na página inicial de um site pode haver um só produto em destaque: o mapa do site diz mais.
    if (!corpo.plataforma && r.data.lote?.plataforma === "paginas" && soOSite(corpo.links)) {
      const mapa = await chamar("geral", corpo);
      if (mapa.data) return mapa.data;
    }
    return r.data;
  }
  if (!corpo.plataforma && NAO_PERCEBEU.test(r.erro)) {
    const redicom = await chamar("redicom", corpo);
    if (redicom.data) return redicom.data;
    const geral = await chamar("geral", corpo);
    if (geral.data) return geral.data;
    throw new Error(geral.erro || redicom.erro || r.erro || falha);
  }
  throw new Error(r.erro || falha);
};

const pedir = async (corpo: Corpo) => (await doServidor(corpo, "Não foi possível ler a loja.")).lote;
const verLinhas = async (link: string): Promise<{ plataforma: string; dominio: string; linhas: Linha[] }> =>
  (await doServidor({ links: link, linhas: true }, "Não foi possível ver as linhas da loja.")).loja;

/** Os separadores do site Shopify, produto a produto. */
const separadoresShopify = async (bd: Bd, lojaId: string, link: string) => {
  const { linhas, dominio } = await verLinhas(link);
  const uteis = coleccoesUteis(linhas);
  const membros: Record<string, string[]> = {};
  let falta = uteis.map((l) => l.id);
  // O que o site não der à primeira pede-se outra vez, depois de uma pausa.
  for (let volta = 0; volta < 3 && falta.length; volta++) {
    if (volta) await new Promise((ok) => setTimeout(ok, 8000));
    const falhadas: string[] = [];
    for (let i = 0; i < falta.length; i += 12) {
      try {
        const data = await lerMembros(link, falta.slice(i, i + 12));
        Object.assign(membros, data.membros);
        falhadas.push(...data.falhadas);
      } catch {
        falhadas.push(...falta.slice(i, i + 12));
      }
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

/** As falhas do nosso código não se mostram ao administrador em inglês. */
export const mensagem = (e: unknown, alternativa: string) =>
  e instanceof TypeError || e instanceof ReferenceError ? "Houve uma falha no nosso sistema." : (e as Error)?.message || alternativa;

const limpar = (s: string) => ` ${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ")} `;

/** Município escrito na morada do site (o nome mais comprido ganha). */
const municipioDaMorada = (morada: string, municipios: Municipio[]) => {
  const texto = limpar(morada);
  return [...municipios].sort((a, b) => b.name.length - a.name.length).find((m) => texto.includes(limpar(m.name)))?.id ?? null;
};

/** Tudo o que já está guardado desta loja, aos bocados de mil. */
const guardados = async (bd: Bd, lojaId: string) => {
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
  /** Ficou por ler: há o botão «Continuar». */
  porContinuar?: boolean;
  /** Porque parou a meio, quando não foi por chegar ao fim da fatia. */
  erro?: string;
  /** Quantos não apareceram e ficaram à mostra por serem muitos. */
  emDuvida?: number;
  total?: number | null;
  /** No fim da leitura: quantos produtos diferentes foram vistos. */
  unicos?: number;
}

interface Opcoes {
  categorias: Categoria[];
  municipios: Municipio[];
  /** Chamado antes de cada novo pedido à loja: verdadeiro termina a fatia. */
  parar: () => boolean | Promise<boolean>;
  /** Quantos produtos já foram lidos nesta fatia. */
  progresso: (lidos: number) => void | Promise<void>;
  /** A loja já existe na base de dados. */
  naLoja?: (id: string) => Promise<void>;
  /** Link escrito pelo administrador (loja nova) ... */
  links?: string;
  margem?: number;
  /** ... ou loja já importada, para actualizar. */
  loja?: LojaImportada;
  /** Só estas linhas. Sem isto, fica o que a loja já tinha escolhido. */
  linhas?: Linha[];
  plataforma?: string;
  filtro?: string | null;
  /** Pegar onde a última leitura parou. */
  continuar?: boolean;
}

export const lerEGuardar = async (bd: Bd, { links, margem = 20, loja, linhas, plataforma, filtro, continuar, categorias, municipios, parar, progresso, naLoja }: Opcoes): Promise<Resultado> => {
  const escolhidas = linhas ?? loja?.linhas ?? [];
  const palavras = filtro !== undefined ? filtro : loja?.filtro;
  const interessa = filtrar(palavras);
  const retomar: Retoma | null = continuar ? loja?.retoma ?? null : null;
  if (continuar && !retomar) throw new Error("Não há nada por continuar nesta loja.");
  // O «inicio» é o do catálogo inteiro, mesmo quando é lido em várias partes.
  const inicio = retomar?.inicio ?? new Date().toISOString();
  const idDe = new Map(categorias.map((c) => [c.slug, c.id]));

  // Uma loja lida por links só se actualiza voltando a abrir cada produto.
  const antesDaLoja = loja ? await guardados(bd, loja.id) : [];
  const porLinks = loja?.plataforma === "paginas";
  const meusLinks = porLinks ? antesDaLoja.map((p) => p.link_origem).filter(Boolean) as string[] : [];
  if (porLinks && !meusLinks.length) throw new Error("Esta loja não tem links para voltar a ler.");

  const endereco = loja?.site_url ?? links!;
  const porLinha = !porLinks && escolhidas.length > 0;
  // Sem linhas escolhidas há um só «caminho»: a loja toda.
  const caminhos = porLinha ? escolhidas.map((l) => l.id) : [undefined];
  const deCaminho = retomar ? Math.min(retomar.caminho, caminhos.length - 1) : 0;
  const dePagina = retomar?.pagina ?? 1;
  // Por links, a «página» da retoma é a posição na lista.
  const deLink = porLinks && retomar ? retomar.pagina : 0;
  const primeiro = porLinks
    ? await pedir({ links: meusLinks.slice(deLink, deLink + 10).join("\n"), plataforma: "paginas" })
    : porLinha
      ? await pedir({ links: endereco, plataforma: plataforma ?? loja!.plataforma, pagina: dePagina, linha: caminhos[deCaminho] })
      : await pedir(loja ? { links: endereco, plataforma: loja.plataforma, pagina: dePagina } : { links: endereco });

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
  const antes = jaExistia ? (loja ? antesDaLoja : await guardados(bd, antiga.id)) : [];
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
  await naLoja?.(id);
  // Com categorias escolhidas, o que for novo e de outra categoria fica de fora.
  const vende = antiga.categorias ? new Set<string>(antiga.categorias) : null;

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
    // Só os novos levam «escolhido»: o que já existe fica como o administrador deixou.
    const todas = [...linhas.values()];
    const grupos = vende
      ? [todas.filter((p) => precoAntes.has(p.ref_origem)),
        todas.filter((p) => !precoAntes.has(p.ref_origem)).map((p) => ({ ...p, escolhido: vende.has(categoriaCurta(p.categoria_origem)) }))]
      : [todas];
    for (const grupo of grupos) {
      for (let i = 0; i < grupo.length; i += 100) {
        const { error } = await bd.from("produtos_importados").upsert(grupo.slice(i, i + 100), { onConflict: "loja_id,ref_origem" });
        if (error) throw error;
      }
    }
    await progresso(vistos.size);
  };

  // Uma parte anterior incompleta continua a contar até ao fim do catálogo.
  let completo = !retomar?.incompleto;
  let retoma: Retoma | null = null;
  let erro = "";
  // Quantos produtos o site diz que há (das categorias escolhidas, ou do catálogo todo).
  const somaLinhas = porLinha ? escolhidas.reduce((n, l) => n + (l.total ?? 0), 0) : 0;
  const total: number | null = retomar?.total ?? primeiro.total ?? (somaLinhas || null);
  await guardar(primeiro);
  if (porLinks) {
    for (let i = deLink + 10; i < meusLinks.length; i += 10) {
      if (await parar()) {
        retoma = { caminho: 0, pagina: i, inicio, total: meusLinks.length };
        completo = false;
        break;
      }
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
    // «aqui» é o próximo pedido: se algo falhar, é daí que se continua.
    let aqui = { caminho: deCaminho, pagina: dePagina };
    try {
      let lote = primeiro;
      for (let c = deCaminho; c < caminhos.length; c++) {
        if (c > deCaminho) {
          aqui = { caminho: c, pagina: 1 };
          if (await parar()) break;
          lote = await pedir({ links: antiga.site_url, plataforma: primeiro.plataforma, pagina: 1, linha: caminhos[c] });
          await guardar(lote);
        }
        while (lote.proximo) {
          aqui = { caminho: c, pagina: lote.proximo };
          if (await parar()) break;
          lote = await pedir({ links: antiga.site_url, plataforma: lote.plataforma, pagina: lote.proximo, linha: caminhos[c] });
          await guardar(lote);
        }
        if (!lote.completo) completo = false;
        if (lote.proximo) break;
        aqui = { caminho: c + 1, pagina: 1 };
      }
    } catch (e: any) {
      console.error(e);
      erro = mensagem(e, "A leitura parou a meio.");
    }
    if (aqui.caminho < caminhos.length) {
      retoma = { ...aqui, inicio, total, incompleto: !completo };
      completo = false;
    }
  }

  // Só se dá um produto como desaparecido quando o catálogo foi lido até ao fim.
  let desaparecidos = removidos.length;
  let emDuvida = 0;
  if (completo && primeiro.plataforma !== "paginas") {
    // Conta-se na base de dados, porque o catálogo pode ter sido lido em várias partes.
    const velhos = `visto_em.is.null,visto_em.lt.${inicio}`;
    const { count, error: e3 } = await bd.from("produtos_importados").select("id", { count: "exact", head: true })
      .eq("loja_id", id).eq("removido", false).or(velhos);
    if (e3) throw e3;
    const emFaltaNoSite = count ?? 0;
    const muitos = emFaltaNoSite > 10 && emFaltaNoSite > antes.length / 2;
    // No servidor não há quem confirmar: com muitos em falta, não se esconde nada.
    if (!muitos) {
      const { error } = await bd.from("produtos_importados").update({ removido: true, disponivel: false })
        .eq("loja_id", id).or(velhos);
      if (error) throw error;
      desaparecidos = emFaltaNoSite;
    } else {
      completo = false;
      emDuvida = emFaltaNoSite;
    }
  }
  const { error } = await bd.from("lojas_importadas").update({ lida_em: new Date().toISOString(), retoma }).eq("id", id);
  if (error) throw error;

  // Sem separadores a loja funciona na mesma: uma falha aqui não estraga a leitura.
  let semSeparadores = false;
  if (primeiro.plataforma === "shopify" && !retoma) {
    try { await separadoresShopify(bd, id, antiga.site_url); } catch (e) { console.error(e); semSeparadores = true; }
  }

  let unicos: number | undefined;
  if (!retoma) {
    const { count } = await bd.from("produtos_importados").select("id", { count: "exact", head: true }).eq("loja_id", id).eq("visto_em", inicio);
    unicos = count ?? undefined;
  }

  return { unicos, id, lidos: vistos.size, novos: jaExistia ? novos : vistos.size, precos, desaparecidos, ignorados, completo, semSeparadores, porContinuar: !!retoma, erro, emDuvida, total };
};
