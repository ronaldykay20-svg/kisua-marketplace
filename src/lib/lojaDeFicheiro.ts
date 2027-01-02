// Loja criada a partir de um ficheiro (Excel ou CSV) que o fornecedor envia,
// em vez de ser lida do site dele. Aqui só se lê e arruma: não grava nada.

export interface VarianteFicheiro { t1: string; v1: string; t2?: string; v2?: string; preco: number; disp: boolean; img: null }

export interface ProdutoDeFicheiro {
  /** Identifica o produto entre um ficheiro e o seguinte. */
  ref: string;
  /** Referência escrita no ficheiro, se houver. */
  sku: string;
  titulo: string;
  descricao: string;
  preco: number;
  categoria: string;
  disponivel: boolean;
  /** Endereços https das fotos. */
  links: string[];
  /** Nomes de ficheiros de fotos escritos na folha. */
  nomes: string[];
  link: string | null;
  variantes: VarianteFicheiro[];
}

export interface Leitura {
  produtos: ProdutoDeFicheiro[];
  /** Linhas que ficaram de fora, com o motivo. */
  erros: string[];
  /** Colunas do ficheiro que não foram reconhecidas. */
  ignoradas: string[];
}

export const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const etiqueta = (s: string) => simples(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Por ordem de preferência: se houver duas colunas de preço, ganha a primeira desta lista.
const COLUNAS = {
  titulo: ["nome", "nome do produto", "produto", "titulo", "designacao", "artigo", "name", "product name", "product", "title"],
  sku: ["referencia", "ref", "sku", "codigo", "modelo", "model", "code"],
  preco: ["preco", "preco kz", "preco (kz)", "preco aoa", "preco de revenda", "preco revenda", "preco venda", "preco unitario", "valor", "price", "unit price"],
  descricao: ["descricao", "detalhes", "caracteristicas", "description"],
  categoria: ["categoria", "familia", "category"],
  stock: ["stock", "estoque", "quantidade", "qtd", "disponivel", "disponibilidade", "quantity", "available"],
  cores: ["cores", "cor", "colors", "color", "colour"],
  tamanhos: ["tamanhos", "tamanho", "sizes", "size"],
  link: ["link", "url", "pagina"],
} as const;

type Campo = keyof typeof COLUNAS;

const E_FOTO = /^(fotos?|imagens?|images?|photos?|pictures?)( (do produto|\(.*\)|link|url))?( ?\d+)?$|^(link|url) (da|das|de) (fotos?|imagens?)( ?\d+)?$|^(image|photo) (url|link)s?( ?\d+)?$/;

const cabecalho = (celula: unknown) => simples(String(celula ?? "")).replace(/[*:]+$/g, "").replace(/\s+/g, " ").trim();

const mapear = (linha: unknown[]) => {
  const nomes = linha.map(cabecalho);
  const mapa: Partial<Record<Campo, number>> = {};
  for (const [campo, aliases] of Object.entries(COLUNAS) as [Campo, readonly string[]][]) {
    for (const alias of aliases) {
      const i = nomes.indexOf(alias);
      if (i >= 0) { mapa[campo] = i; break; }
    }
  }
  const fotos = nomes.flatMap((n, i) => (E_FOTO.test(n) ? [i] : []));
  return { mapa, fotos, nomes };
};

/** «12 500», «12.500,00», «12,500.00», «AOA 12.500 Kz» → 12500. */
export const lerPreco = (valor: unknown): number | null => {
  if (typeof valor === "number") return Number.isFinite(valor) && valor > 0 ? valor : null;
  const texto = String(valor ?? "").replace(/(aoa|akz|kz|usd|us\$|\$|kwanzas?)/gi, "").replace(/[\s\u00a0']/g, "").replace(/^[.,]+|[.,]+$/g, "");
  if (!/^\d[\d.,]*$/.test(texto)) return null;
  const ponto = texto.lastIndexOf("."), virgula = texto.lastIndexOf(",");
  let limpo: string;
  if (ponto >= 0 && virgula >= 0) {
    // O último dos dois separa os cêntimos.
    const decimal = ponto > virgula ? "." : ",";
    limpo = texto.split(decimal === "." ? "," : ".").join("").replace(decimal, ".");
  } else {
    // Um só tipo de separador seguido de três algarismos é de milhares.
    limpo = /^\d{1,3}([.,]\d{3})+$/.test(texto) ? texto.replace(/[.,]/g, "") : texto.replace(",", ".");
  }
  const n = Number(limpo);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const disponivel = (valor: unknown) => {
  const t = simples(String(valor ?? ""));
  if (!t) return true;
  if (/^(0+([.,]0+)?|nao|no|n|false|esgotado|indisponivel|sem stock|out of stock|sold out)$/.test(t)) return false;
  return true;
};

const lista = (valor: unknown) => [...new Set(String(valor ?? "").split(/[;,|\n]+/).map((v) => v.trim()).filter(Boolean))].slice(0, 20);

/** Os links de partilha do Google Drive são páginas: troca-se pelo endereço da foto. */
const fotoDireta = (url: string) => {
  const id = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/)?.[1];
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w1600` : url.replace(/^http:\/\//i, "https://");
};

const separarFotos = (valor: unknown) => {
  const links: string[] = [], nomes: string[] = [];
  const texto = String(valor ?? "").trim();
  if (!texto) return { links, nomes };
  // Um endereço pode ter vírgulas: só se separa antes de outro «http».
  for (const parte of texto.split(/[;|\n]+|,\s*(?=https?:\/\/)|\s+(?=https?:\/\/)/)) {
    const p = parte.trim().replace(/[,;]+$/, "");
    if (!p) continue;
    if (/^https?:\/\//i.test(p)) links.push(fotoDireta(p));
    else nomes.push(...p.split(",").map((n) => n.trim()).filter(Boolean));
  }
  return { links, nomes };
};

const juntar = (a: string[], b: string[], max = 8) => [...new Set([...a, ...b])].slice(0, max);

const opcoes = (cores: string[], tamanhos: string[], preco: number, disp: boolean): VarianteFicheiro[] => {
  if (cores.length && tamanhos.length) {
    return cores.flatMap((c) => tamanhos.map((t) => ({ t1: "color", v1: c, t2: "size", v2: t, preco, disp, img: null })));
  }
  const [tipo, valores] = cores.length ? ["color", cores] : ["size", tamanhos];
  return valores.map((v) => ({ t1: tipo, v1: v, preco, disp, img: null }));
};

export const lerFolha = (linhas: unknown[][]): Leitura => {
  // O cabeçalho pode vir depois de um título: procura-se nas primeiras linhas.
  let inicio = -1;
  let colunas = mapear([]);
  for (let i = 0; i < Math.min(linhas.length, 12); i++) {
    const c = mapear(linhas[i] ?? []);
    if (c.mapa.titulo !== undefined && c.mapa.preco !== undefined) { inicio = i; colunas = c; break; }
  }
  if (inicio < 0) {
    return { produtos: [], ignoradas: [], erros: ["Não encontrei as colunas «Nome» e «Preço». Usa o modelo, ou põe esses títulos na primeira linha."] };
  }
  const { mapa, fotos, nomes } = colunas;
  const usadas = new Set([...Object.values(mapa), ...fotos]);
  const ignoradas = nomes.filter((n, i) => n && !usadas.has(i));

  const porRef = new Map<string, ProdutoDeFicheiro>();
  const erros: string[] = [];
  for (let i = inicio + 1; i < linhas.length; i++) {
    const linha = linhas[i] ?? [];
    if (linha.every((c) => String(c ?? "").trim() === "")) continue;
    const dar = (campo: Campo) => (mapa[campo] === undefined ? "" : linha[mapa[campo]!]);
    const texto = (campo: Campo, max: number) => String(dar(campo) ?? "").trim().slice(0, max);
    const titulo = texto("titulo", 200);
    if (simples(titulo).startsWith("exemplo")) continue;
    if (!titulo) { erros.push(`Linha ${i + 1}: falta o nome.`); continue; }
    const preco = lerPreco(dar("preco"));
    if (preco === null) { erros.push(`Linha ${i + 1}: «${titulo}» não tem um preço válido.`); continue; }

    const sku = texto("sku", 60);
    const ref = etiqueta(sku || titulo).slice(0, 120);
    if (!ref) { erros.push(`Linha ${i + 1}: o nome não tem letras nem números.`); continue; }
    const disp = disponivel(dar("stock"));
    const links: string[] = [], ficheiros: string[] = [];
    for (const c of fotos) {
      const f = separarFotos(linha[c]);
      links.push(...f.links);
      ficheiros.push(...f.nomes.filter((n) => n.length > 2));
    }
    const variantes = opcoes(lista(dar("cores")), lista(dar("tamanhos")), preco, disp);
    const link = texto("link", 500);

    const antes = porRef.get(ref);
    if (!antes) {
      porRef.set(ref, {
        ref, sku, titulo, preco, disponivel: disp, variantes,
        descricao: texto("descricao", 4000),
        categoria: texto("categoria", 200),
        links: juntar([], links), nomes: juntar([], ficheiros),
        link: /^https?:\/\//i.test(link) ? link : null,
      });
      continue;
    }
    // O mesmo produto em várias linhas (uma por cor ou tamanho) fica um só.
    if (!variantes.length && !antes.variantes.length) {
      erros.push(`Linha ${i + 1}: «${titulo}» está repetido; ficou a primeira linha.`);
      continue;
    }
    const chaves = new Set(antes.variantes.map((v) => `${v.v1}|${v.v2 ?? ""}`.toLowerCase()));
    antes.variantes.push(...variantes.filter((v) => !chaves.has(`${v.v1}|${v.v2 ?? ""}`.toLowerCase())));
    antes.preco = Math.min(antes.preco, preco);
    antes.disponivel = antes.disponivel || disp;
    antes.links = juntar(antes.links, links);
    antes.nomes = juntar(antes.nomes, ficheiros);
  }
  return { produtos: [...porRef.values()], erros, ignoradas };
};

const semExtensao = (nome: string) => nome.replace(/\.[a-z0-9]{2,5}$/i, "");

/**
 * Que fotos escolhidas no telemóvel são de cada produto. Vale o nome escrito na
 * folha, ou o ficheiro chamar-se como a referência ou o produto («OEB-E02D-2.jpg»).
 */
export const casarFotos = (produtos: ProdutoDeFicheiro[], ficheiros: string[]) => {
  const porNome = new Map<string, number[]>();
  ficheiros.forEach((f, i) => {
    const chave = etiqueta(semExtensao(f));
    porNome.set(chave, [...(porNome.get(chave) ?? []), i]);
  });
  const usados = new Set<number>();
  const deCada = new Map<string, number[]>();
  const dar = (ref: string, i: number) => {
    const ja = deCada.get(ref) ?? [];
    if (ja.length < 8 && !usados.has(i)) {
      deCada.set(ref, [...ja, i]);
      usados.add(i);
    }
  };
  // Primeiro o que a folha diz, pela ordem em que diz.
  for (const p of produtos) {
    for (const nome of p.nomes) for (const i of porNome.get(etiqueta(semExtensao(nome))) ?? []) dar(p.ref, i);
  }
  // Depois pelo nome do ficheiro; a referência mais comprida ganha («a-10» antes de «a-1»).
  const chaves = produtos
    .flatMap((p) => [...new Set([etiqueta(p.sku), etiqueta(p.titulo)])].filter(Boolean).map((chave) => ({ chave, ref: p.ref })))
    .sort((a, b) => b.chave.length - a.chave.length);
  // Sem a extensão, para «X» vir antes de «X-2».
  const ordem = ficheiros.map((_, i) => i).sort((a, b) => semExtensao(ficheiros[a]).localeCompare(semExtensao(ficheiros[b]), "pt", { numeric: true }));
  for (const { chave, ref } of chaves) {
    for (const i of ordem) {
      const nome = etiqueta(semExtensao(ficheiros[i]));
      // A seguir ao nome só pode vir o número da foto.
      if (nome === chave || (nome.startsWith(`${chave}-`) && /^\d{1,2}$/.test(nome.slice(chave.length + 1)))) dar(ref, i);
    }
  }
  return { deCada, semDono: ficheiros.filter((_, i) => !usados.has(i)) };
};
