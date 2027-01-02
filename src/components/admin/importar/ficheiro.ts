// Só no projecto de teste. Grava uma loja feita a partir do ficheiro do
// fornecedor: as fotos vão para o armazenamento e os produtos para as mesmas
// tabelas das lojas lidas do site, em rascunho.
import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { convertToWebP } from "@/lib/imageToWebp";
import { adivinharCategoria } from "@/lib/adivinharCategoria";
import { casarFotos, etiqueta, lerFolha, type Leitura, type ProdutoDeFicheiro } from "@/lib/lojaDeFicheiro";
import { bd, categoriaCurta, type Categoria, type LojaImportada } from "./comum";

export const dominioDeFicheiro = (nome: string) => `ficheiro:${etiqueta(nome)}`;

export const abrirFolha = async (ficheiro: File): Promise<Leitura> => {
  const dados = await ficheiro.arrayBuffer();
  let livro: XLSX.WorkBook;
  if (/\.(csv|txt|tsv)$/i.test(ficheiro.name)) {
    // O Excel em português grava o CSV sem UTF-8; e os preços têm de chegar como texto.
    let texto = new TextDecoder("utf-8").decode(dados);
    if (texto.includes("\uFFFD")) texto = new TextDecoder("windows-1252").decode(dados);
    livro = XLSX.read(texto.replace(/^\uFEFF/, ""), { type: "string", raw: true });
  } else {
    livro = XLSX.read(dados, { type: "array" });
  }
  const folha = livro.Sheets[livro.SheetNames[0]];
  return lerFolha(XLSX.utils.sheet_to_json(folha, { header: 1, defval: "", raw: true }) as unknown[][]);
};

export const descarregarModelo = () => {
  const produtos = XLSX.utils.aoa_to_sheet([
    ["Nome", "Referência", "Preço (Kz)", "Descrição", "Categoria", "Stock", "Cores", "Tamanhos", "Fotos", "Link"],
    ["EXEMPLO - apaga esta linha", "ABC-01", 12500, "Auriculares sem fios com caixa de carga", "Áudio", 10, "Preto; Branco", "",
      "ABC-01.jpg; ABC-01-2.jpg", ""],
  ]);
  produtos["!cols"] = [34, 16, 12, 44, 18, 8, 18, 12, 34, 24].map((wch) => ({ wch }));
  const ajuda = XLSX.utils.aoa_to_sheet([
    ["Como preencher"],
    ["Uma linha por produto. Só o Nome e o Preço são obrigatórios."],
    ["Stock: a quantidade, ou «não» quando está esgotado."],
    ["Cores e Tamanhos: separados por ponto e vírgula."],
    ["Fotos: endereços (https) ou nomes dos ficheiros enviados à parte, separados por ponto e vírgula."],
    ["As fotos também podem chamar-se como a referência: ABC-01.jpg, ABC-01-2.jpg."],
  ]);
  ajuda["!cols"] = [{ wch: 90 }];
  const livro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(livro, produtos, "Produtos");
  XLSX.utils.book_append_sheet(livro, ajuda, "Como preencher");
  XLSX.writeFile(livro, "modelo-produtos-zangu.xlsx");
};

const impressao = async (f: File) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", await f.arrayBuffer()))].slice(0, 16)
    .map((b) => b.toString(16).padStart(2, "0")).join("");

/** O nome vem do conteúdo: a mesma foto não se guarda duas vezes. */
const subir = async (lojaId: string, original: File, largura: number) => {
  const leve = await convertToWebP(original, 0.8, largura);
  // Um HEIC ou outro formato que o navegador não abre não serve para o site.
  if (!/^image\/(webp|png|jpeg|gif)$/.test(leve.type)) throw new Error("formato de foto não suportado");
  const caminho = `importadas/${lojaId}/${await impressao(leve)}.${leve.type.split("/")[1]}`;
  const { error } = await supabase.storage.from("sellers").upload(caminho, leve, { contentType: leve.type, cacheControl: "31536000" });
  if (error && !/exists|duplicate/i.test(error.message)) throw error;
  return supabase.storage.from("sellers").getPublicUrl(caminho).data.publicUrl;
};

/** As fotos de um produto: a grande de cada uma e a pequena da primeira, para os cartões. */
export const subirFotos = async (lojaId: string, ficheiros: File[]) => {
  const imagens: string[] = [];
  let miniatura: string | null = null;
  let falhadas = 0;
  for (const f of ficheiros) {
    try {
      const grande = await subir(lojaId, f, 1200);
      if (!imagens.length) miniatura = await subir(lojaId, f, 420);
      imagens.push(grande);
    } catch (e) {
      console.error(e);
      falhadas++;
    }
  }
  return { imagens: [...new Set(imagens)], miniatura, falhadas };
};

interface Guardado {
  ref_origem: string;
  descricao: string | null;
  categoria_origem: string | null;
  imagens: string[];
  miniatura: string | null;
  variantes: ProdutoDeFicheiro["variantes"];
  link_origem: string | null;
}

const guardados = async (lojaId: string) => {
  const linhas: Guardado[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await bd.from("produtos_importados")
      .select("ref_origem,descricao,categoria_origem,imagens,miniatura,variantes,link_origem")
      .eq("loja_id", lojaId).order("id").range(de, de + 999);
    if (error) throw error;
    linhas.push(...data);
    if (data.length < 1000) return linhas;
  }
};

export interface Pedido {
  nome: string;
  produtos: ProdutoDeFicheiro[];
  fotos: File[];
  margem: number;
  moeda: string;
  cambio: number;
  /** O ficheiro traz tudo: o que não vier deixa de estar à venda. */
  completo: boolean;
  /** Loja a actualizar; sem isto é nova. */
  loja?: LojaImportada;
  categorias: Categoria[];
  progresso: (texto: string) => void;
}

export interface Feito { novos: number; actualizados: number; escondidos: number; semFoto: number; falhadas: number }

export const guardarDeFicheiro = async ({ nome, produtos, fotos, margem, moeda, cambio, completo, loja, categorias, progresso }: Pedido): Promise<Feito> => {
  if (!produtos.length) throw new Error("O ficheiro não tem produtos para guardar.");
  progresso("A preparar a loja…");
  let alvo = loja;
  if (!alvo) {
    const dominio = dominioDeFicheiro(nome);
    if (dominio === "ficheiro:") throw new Error("Escreve o nome da loja.");
    const { data: ja, error: e0 } = await bd.from("lojas_importadas").select("*").eq("dominio", dominio).maybeSingle();
    if (e0) throw e0;
    if (ja) throw new Error(`Já tens a loja «${ja.nome}». Actualiza-a no cartão dela, em baixo.`);
    const { data, error } = await bd.from("lojas_importadas")
      .insert({ nome: nome.trim(), dominio, site_url: "", plataforma: "ficheiro", moeda, cambio, margem }).select("*").single();
    if (error) throw error;
    alvo = data as LojaImportada;
  }
  const lojaId = alvo.id;
  const inicio = new Date().toISOString();
  const idDe = new Map(categorias.map((c) => [c.slug, c.id]));
  const vende = alvo.categorias ? new Set(alvo.categorias) : null;
  const antes = new Map((await guardados(lojaId)).map((p) => [p.ref_origem, p]));
  const { deCada } = casarFotos(produtos, fotos.map((f) => f.name));

  // As fotos primeiro, quatro produtos de cada vez.
  const subidas = new Map<string, Awaited<ReturnType<typeof subirFotos>>>();
  const comFotos = produtos.filter((p) => deCada.has(p.ref));
  let feitas = 0, falhadas = 0;
  for (let i = 0; i < comFotos.length; i += 4) {
    await Promise.all(comFotos.slice(i, i + 4).map(async (p) => {
      const r = await subirFotos(lojaId, deCada.get(p.ref)!.map((n) => fotos[n]));
      falhadas += r.falhadas;
      subidas.set(p.ref, r);
      progresso(`A carregar fotos… ${++feitas} de ${comFotos.length}`);
    }));
  }

  // Quem já existe não perde o «incluir» que o administrador escolheu.
  const semEscolha: Record<string, unknown>[] = [];
  const comEscolha: Record<string, unknown>[] = [];
  let novos = 0, semFoto = 0;
  for (const p of produtos) {
    const velho = antes.get(p.ref);
    const subida = subidas.get(p.ref);
    const daPasta = subida?.imagens ?? [];
    const dasFotos = [...new Set([...daPasta, ...p.links])].slice(0, 8);
    // Um ficheiro só com preços não apaga as fotos, o texto nem as cores que já cá estão.
    const imagens = dasFotos.length ? dasFotos : velho?.imagens ?? [];
    const categoria = p.categoria || velho?.categoria_origem || "";
    const slug = adivinharCategoria(p.titulo, categoria);
    const linha = {
      loja_id: lojaId,
      ref_origem: p.ref,
      titulo: p.titulo,
      descricao: p.descricao || velho?.descricao || "",
      preco_origem: p.preco,
      imagens,
      miniatura: dasFotos.length ? (daPasta.length ? subida!.miniatura : null) : velho?.miniatura ?? null,
      link_origem: p.link ?? velho?.link_origem ?? null,
      disponivel: p.disponivel,
      categoria_origem: categoria || null,
      categoria_auto: (slug && idDe.get(slug)) || null,
      seccao: categoria || null,
      variantes: p.variantes.length ? p.variantes : (velho?.variantes ?? []).map((v) => ({ ...v, preco: p.preco })),
      removido: false,
      visto_em: inicio,
    };
    if (!imagens.length) semFoto++;
    if (!velho) {
      novos++;
      // Sem foto não vai para o site: apareceria um ponto de interrogação.
      comEscolha.push({ ...linha, escolhido: imagens.length > 0 && (!vende || vende.has(categoriaCurta(categoria))) });
    } else if (!velho.imagens.length && imagens.length) {
      comEscolha.push({ ...linha, escolhido: !vende || vende.has(categoriaCurta(categoria)) });
    } else {
      semEscolha.push(linha);
    }
  }

  let gravados = 0;
  for (const grupo of [semEscolha, comEscolha]) {
    for (let i = 0; i < grupo.length; i += 100) {
      const { error } = await bd.from("produtos_importados").upsert(grupo.slice(i, i + 100), { onConflict: "loja_id,ref_origem" });
      if (error) throw error;
      gravados += Math.min(100, grupo.length - i);
      progresso(`A guardar… ${gravados} de ${produtos.length}`);
    }
  }

  let escondidos = 0;
  if (completo && antes.size) {
    const { data, error } = await bd.from("produtos_importados").update({ removido: true, disponivel: false })
      .eq("loja_id", lojaId).eq("removido", false).or(`visto_em.is.null,visto_em.lt.${inicio}`).select("id");
    if (error) throw error;
    escondidos = data.length;
  }
  const { error } = await bd.from("lojas_importadas").update({ lida_em: new Date().toISOString() }).eq("id", lojaId);
  if (error) throw error;
  return { novos, actualizados: produtos.length - novos, escondidos, semFoto, falhadas };
};
