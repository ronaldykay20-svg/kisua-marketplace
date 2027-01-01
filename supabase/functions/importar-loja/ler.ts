// Lê o catálogo público de outra loja: WooCommerce, Shopify, VTEX ou páginas de produto
// com dados estruturados (schema.org / Open Graph). Só lê; quem grava é o painel do administrador.

// Lê aos bocados: cada pedido trata uma página e diz qual é a seguinte.
const MAX_BYTES = 6_000_000;
const AGENTE = "ZanguImportador/1.0 (+https://zangushopping.com)";

export interface Produto {
  ref: string;
  titulo: string;
  descricao: string;
  preco: number;
  imagens: string[];
  miniatura: string | null;
  link: string | null;
  disponivel: boolean;
  /** Categoria ou tipo tal como a loja o chama. */
  categoria: string;
  /** Tamanhos e cores. Vazio quando o produto não tem escolha. */
  variantes: Variante[];
}

/** Uma combinação que se pode comprar: até dois níveis (ex.: cor e, dentro dela, tamanho). */
export interface Variante {
  t1: string;
  v1: string;
  t2?: string;
  v2?: string;
  preco: number;
  disp: boolean;
  img: string | null;
}

/** Uma linha da loja (colecção ou categoria). */
export interface Linha {
  id: string;
  nome: string;
  total: number | null;
}

export type Plataforma = "woocommerce" | "shopify" | "vtex" | "paginas";

/** Dados da loja tirados da página inicial. */
export interface Dados {
  nome: string;
  descricao: string;
  telefone: string;
  email: string;
  morada: string;
  logos: string[];
  capas: string[];
}

export interface Lote {
  plataforma: Plataforma;
  dominio: string;
  site_url: string;
  /** Só vem na primeira página. */
  dados?: Dados;
  moeda?: string;
  produtos: Produto[];
  ignorados: number;
  /** Número da página seguinte, ou nulo quando acabou. */
  proximo: number | null;
  /** Falso quando o site não deixa ir até ao fim do catálogo. */
  completo: boolean;
  /** Links de produtos que já não existem (só na leitura por links). */
  removidos: string[];
}

export class Aviso extends Error {}

/** Só aceita endereços públicos com nome (nada de IPs, portas ou redes internas). */
export const urlSegura = (texto: string): URL => {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(texto.trim()) ? texto.trim() : `https://${texto.trim()}`);
  } catch {
    throw new Aviso("Esse link não é válido.");
  }
  u.protocol = "https:";
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h.startsWith("[") || /^[\d.]+$/.test(h) || u.port || u.username
    || /\.(local|localhost|internal|lan|home|arpa)$/.test(h)) {
    throw new Aviso("Esse link não é aceite.");
  }
  return u;
};

const ler = async (inicio: URL, aceita: string, estado?: { http: number }): Promise<{ texto: string; url: URL } | null> => {
  let url = inicio;
  for (let salto = 0; salto < 5; salto++) {
    let r: Response;
    try {
      r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000), headers: { "User-Agent": AGENTE, Accept: aceita } });
    } catch {
      return null;
    }
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      await r.body?.cancel();
      url = urlSegura(new URL(r.headers.get("location")!, url).href);
      continue;
    }
    if (estado) estado.http = r.status;
    if (!r.ok || !r.body) {
      await r.body?.cancel();
      return null;
    }
    const partes: Uint8Array[] = [];
    let total = 0;
    const leitor = r.body.getReader();
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) {
        await leitor.cancel();
        return null;
      }
      partes.push(value);
    }
    return { texto: await new Blob(partes).text(), url };
  }
  return null;
};

const lerJson = async (url: URL): Promise<any> => {
  const r = await ler(url, "application/json");
  if (!r) return null;
  try {
    return JSON.parse(r.texto);
  } catch {
    return null;
  }
};

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", times: "×", deg: "°", ordm: "º", ordf: "ª", euro: "€", reg: "®", trade: "™", copy: "©", bull: "•", middot: "·" };
// Letras acentuadas: &atilde; &Ccedil; …
for (const [sufixo, marca] of [["grave", "\u0300"], ["acute", "\u0301"], ["circ", "\u0302"], ["tilde", "\u0303"], ["uml", "\u0308"], ["cedil", "\u0327"]]) {
  for (const letra of "aeiouncAEIOUNC") ENTIDADES[letra + sufixo] = (letra + marca).normalize("NFC");
}

const descodificar = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (tudo, e: string) => {
    if (e[0] === "#") {
      const n = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : tudo;
    }
    return ENTIDADES[e] ?? ENTIDADES[e.toLowerCase()] ?? tudo;
  });

/** HTML para texto simples, a manter as linhas. */
export const textoSimples = (html: unknown, max = 4000) =>
  descodificar(
    String(html ?? "")
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<(br|\/p|\/li|\/div|\/h[1-6]|\/tr)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);

const imagem = (v: unknown, base: URL): string | null => {
  const s = typeof v === "string" ? v : (v as any)?.url ?? (v as any)?.src ?? (v as any)?.contentUrl;
  if (!s || typeof s !== "string") return null;
  try {
    const u = new URL(s, base);
    u.protocol = "https:";
    return u.href;
  } catch {
    return null;
  }
};

const moedaCerta = (m: unknown) => {
  const s = String(m ?? "").trim().toUpperCase();
  return !s || s === "KZ" || s === "AKZ" ? "AOA" : s;
};

/** "15.000", "15 000,50", "1,234.56" → número. */
export const numero = (v: unknown): number => {
  if (typeof v === "number") return v;
  let s = String(v ?? "").replace(/[^0-9.,]/g, "");
  const ponto = s.lastIndexOf("."), virgula = s.lastIndexOf(",");
  if (ponto >= 0 && virgula >= 0) {
    const decimal = ponto > virgula ? "." : ",";
    s = s.split(decimal === "." ? "," : ".").join("").replace(decimal, ".");
  } else if (ponto >= 0 || virgula >= 0) {
    const sep = ponto >= 0 ? "." : ",";
    const grupos = s.split(sep);
    s = grupos.slice(1).every((g) => g.length === 3) ? grupos.join("") : grupos.join(".");
  }
  return Number(s) || 0;
};

const atributo = (etiqueta: string, nome: string) =>
  descodificar(etiqueta.match(new RegExp(`\\s${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find((v) => v !== undefined) ?? "");

/** Objectos schema.org que descrevem a própria loja. */
const acharLojas = (no: any, achados: any[] = [], fundo = 0): any[] => {
  if (!no || typeof no !== "object" || fundo > 6) return achados;
  if (Array.isArray(no)) {
    for (const x of no) acharLojas(x, achados, fundo + 1);
    return achados;
  }
  const tipos = ([] as string[]).concat(no["@type"] ?? []).join(" ");
  if (/Organization|Store|LocalBusiness|Corporation|Shop/i.test(tipos)) achados.push(no);
  for (const chave of ["@graph", "publisher", "mainEntity"]) acharLojas(no[chave], achados, fundo + 1);
  return achados;
};

/** A maior imagem de um <img>: srcset, carregamento adiado ou src. */
const fonteDaImagem = (etiqueta: string) => {
  const conjunto = atributo(etiqueta, "data-srcset") || atributo(etiqueta, "srcset");
  let melhor = "", largura = 0;
  for (const parte of conjunto.split(/,\s+/)) {
    const [u, w] = parte.trim().split(/\s+/);
    if (u && (parseFloat(w) || 1) >= largura) {
      melhor = u;
      largura = parseFloat(w) || 1;
    }
  }
  const s = melhor || atributo(etiqueta, "data-src") || atributo(etiqueta, "src");
  return s.startsWith("data:") ? "" : s.replace(/\{width\}/g, "1600");
};

export const dadosDaPagina = (html: string, base: URL): Dados => {
  const meta: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const chave = (atributo(m[0], "property") || atributo(m[0], "name")).toLowerCase();
    const valor = atributo(m[0], "content");
    if (chave && valor && !(chave in meta)) meta[chave] = valor;
  }
  const lojas: any[] = [];
  for (const bloco of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      acharLojas(JSON.parse(bloco[1].trim()), lojas);
    } catch { /* bloco mal escrito */ }
  }
  const campo = (nome: string): any => lojas.map((l) => l?.[nome]).find(Boolean);

  const logos: string[] = [], capas: string[] = [];
  const juntar = (lista: string[], v: unknown) => {
    let u = v ? imagem(v, base) : null;
    // Lojas que pedem a largura no link (muitas vezes 1 ou 3000): fica a medida certa.
    if (u && /[?&]width=\d+/.test(u)) u = u.replace(/([?&]width=)\d+/, `$1${lista === logos ? 400 : 1600}`);
    if (u && u.length < 600 && !lista.includes(u)) lista.push(u);
  };

  juntar(logos, ([] as any[]).concat(campo("logo") ?? [])[0]);
  juntar(capas, meta["og:image"]);
  juntar(capas, meta["twitter:image"]);
  juntar(capas, ([] as any[]).concat(campo("image") ?? [])[0]);

  for (const m of html.matchAll(/<img\s[^>]*>/gi)) {
    const marcas = `${atributo(m[0], "class")} ${atributo(m[0], "id")} ${atributo(m[0], "alt")} ${atributo(m[0], "src")} ${atributo(m[0], "data-src")}`;
    const fonte = fonteDaImagem(m[0]);
    if (!fonte || /payment|visa|mastercard|multicaixa|flag|sprite|placeholder|loading|\.gif/i.test(marcas)) continue;
    if (/logo/i.test(marcas)) {
      if (logos.length < 5) juntar(logos, fonte);
    } else if (/banner|hero|slide|slider|carousel|capa|cover|destaque/i.test(marcas) && capas.length < 8) {
      juntar(capas, fonte);
    }
  }
  // Banners postos como fundo.
  for (const m of html.matchAll(/background(?:-image)?\s*:\s*url\(\s*(?:&quot;|["'])?([^"')]+?\.(?:jpe?g|png|webp))/gi)) {
    if (capas.length < 8 && !/logo|icon|sprite/i.test(m[1])) juntar(capas, m[1]);
  }
  for (const m of html.matchAll(/<link\s[^>]*>/gi)) {
    const rel = atributo(m[0], "rel").toLowerCase();
    if (rel.includes("apple-touch-icon") || (rel.includes("icon") && parseInt(atributo(m[0], "sizes"), 10) >= 96)) juntar(logos, atributo(m[0], "href"));
  }

  const ligacao = (re: RegExp) => {
    const v = html.match(re)?.[1] ?? "";
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  const morada = campo("address");
  const a = ([] as any[]).concat(morada ?? [])[0];
  const titulo = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.split(/\s[-–|]\s/)[0];

  return {
    nome: textoSimples(meta["og:site_name"] ?? campo("name") ?? titulo ?? "", 80),
    descricao: textoSimples(meta["description"] ?? meta["og:description"] ?? campo("description") ?? "", 400),
    telefone: textoSimples(campo("telephone") ?? (ligacao(/href=["']tel:([^"'?]+)/i)
      || ligacao(/(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=)\+?(\d{9,15})/i)), 40),
    email: textoSimples(campo("email") ?? ligacao(/href=["']mailto:([^"'?]+@[^"'?]+)/i), 120).replace(/^mailto:/i, ""),
    morada: textoSimples(typeof a === "string" ? a
      : [a?.streetAddress, a?.addressLocality, a?.addressRegion].filter((x) => typeof x === "string" && x).join(", "), 200),
    logos: logos.slice(0, 6),
    capas: capas.filter((c) => !logos.includes(c)).slice(0, 8),
  };
};

const paginaInicial = async (origem: URL): Promise<Dados> => {
  const r = await ler(new URL("/", origem), "text/html");
  return dadosDaPagina(r?.texto ?? "", r?.url ?? origem);
};

interface Pagina {
  produtos: Produto[];
  ignorados: number;
  moeda: string;
  proximo: number | null;
  completo: boolean;
}

interface Opcao {
  opcoes: [string, string][];
  preco: number;
  disp: boolean;
  img: string | null;
}

const tipoDeOpcao = (nome: string) => {
  const n = nome.trim();
  if (/^(cor|cores|color|colour|colou?rs)$/i.test(n)) return "color";
  if (/tamanho|size|n[uú]mero|talla|calçado/i.test(n)) return "size";
  return n || "Opção";
};

/** Junta o que vier das lojas em dois níveis: a cor por fora, o resto (tamanho…) por dentro. */
export const arrumarVariantes = (brutas: Opcao[]): Variante[] => {
  const validas = brutas.slice(0, 120).map((b) => ({
    ...b,
    opcoes: b.opcoes
      .map(([n, v]) => [tipoDeOpcao(textoSimples(n, 40)), textoSimples(v, 60)] as [string, string])
      .filter(([, v]) => v && !/^default( title)?$/i.test(v)),
  })).filter((b) => b.opcoes.length && b.preco > 0);
  const vistas = new Set<string>();
  const saida: Variante[] = [];
  for (const b of validas) {
    const cor = b.opcoes.findIndex(([t]) => t === "color");
    const ordem = cor > 0 ? [b.opcoes[cor], ...b.opcoes.filter((_, i) => i !== cor)] : b.opcoes;
    const [[t1, v1], ...resto] = ordem;
    const t2 = resto.length ? (resto.find(([t]) => t === "size")?.[0] ?? resto[0][0]) : undefined;
    const v2 = resto.length ? resto.map(([, v]) => v).join(" / ") : undefined;
    const chave = `${v1}|${v2 ?? ""}`.toLowerCase();
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    saida.push({ t1, v1, ...(v2 ? { t2, v2 } : {}), preco: b.preco, disp: b.disp, img: b.img });
  }
  return saida;
};

/** No WooCommerce o preço e o stock de cada combinação vêm à parte, cem de cada vez. */
const variacoesWoo = async (origem: URL, ids: number[]) => {
  const porId = new Map<number, any>();
  for (let i = 0; i < ids.length && i < 2000; i += 100) {
    const lista = await lerJson(new URL(`/wp-json/wc/store/v1/products?type=variation&per_page=100&include=${ids.slice(i, i + 100).join(",")}`, origem));
    if (!Array.isArray(lista)) break;
    for (const v of lista) porId.set(v.id, v);
  }
  return porId;
};

const deWooCommerce = async (origem: URL, pagina: number, linha?: string): Promise<Pagina | null> => {
  const filtro = linha ? `&category=${encodeURIComponent(linha)}` : "";
  const lista = await lerJson(new URL(`/wp-json/wc/store/v1/products?per_page=100&page=${pagina}${filtro}`, origem));
  if (!Array.isArray(lista)) return null;
  const idsVariacoes = lista.flatMap((p: any) => (p?.variations ?? []).map((v: any) => v?.id)).filter(Boolean);
  const porId = idsVariacoes.length ? await variacoesWoo(origem, idsVariacoes) : new Map<number, any>();
  const produtos: Produto[] = [];
  let ignorados = 0, moeda = "AOA";
  for (const p of lista) {
    const casas = Number(p?.prices?.currency_minor_unit ?? 2);
    const preco = Number(p?.prices?.price ?? 0) / 10 ** casas;
    const imagens = (p?.images ?? []).map((i: any) => imagem(i?.src, origem)).filter(Boolean).slice(0, 8) as string[];
    if (!(preco > 0) || !imagens.length || !p?.name) {
      ignorados++;
      continue;
    }
    moeda = moedaCerta(p.prices.currency_code);
    produtos.push({
      ref: String(p.id),
      titulo: textoSimples(p.name, 200),
      descricao: textoSimples(p.description || p.short_description),
      preco,
      imagens,
      miniatura: imagem(p.images?.[0]?.thumbnail, origem),
      link: p.permalink ?? null,
      disponivel: p.is_in_stock !== false,
      categoria: textoSimples((p.categories ?? []).map((c: any) => c?.name).join(" / "), 200),
      variantes: arrumarVariantes((p.variations ?? []).map((v: any) => {
        const dela = porId.get(v.id);
        const casasDela = Number(dela?.prices?.currency_minor_unit ?? casas);
        return {
          // O valor vem como abreviatura ("azul-escuro"): troca-se pelo nome que a loja mostra.
          opcoes: (v.attributes ?? []).map((a: any) => {
            const atributo = (p.attributes ?? []).find((x: any) => x?.name === a?.name);
            const termo = (atributo?.terms ?? []).find((t: any) => t?.slug === a?.value);
            return [String(a?.name ?? ""), String(termo?.name ?? a?.value ?? "")] as [string, string];
          }),
          preco: dela ? Number(dela.prices?.price ?? 0) / 10 ** casasDela || preco : preco,
          disp: dela ? dela.is_in_stock !== false : p.is_in_stock !== false,
          img: imagem(dela?.images?.[0]?.src, origem),
        };
      })),
    });
  }
  return { produtos, ignorados, moeda, proximo: lista.length === 100 ? pagina + 1 : null, completo: true };
};

const deShopify = async (origem: URL, pagina: number, linha?: string): Promise<Pagina | null> => {
  const base = linha ? `/collections/${encodeURIComponent(linha)}` : "";
  const r = await lerJson(new URL(`${base}/products.json?limit=250&page=${pagina}`, origem));
  if (!Array.isArray(r?.products)) return null;
  const produtos: Produto[] = [];
  let ignorados = 0;
  for (const p of r.products) {
    const variantes = p.variants ?? [];
    const disponiveis = variantes.filter((v: any) => v.available !== false);
    const precos = (disponiveis.length ? disponiveis : variantes).map((v: any) => numero(v.price)).filter((n: number) => n > 0);
    const imagens = (p.images ?? []).map((i: any) => imagem(i?.src, origem)).filter(Boolean).slice(0, 8) as string[];
    if (!precos.length || !imagens.length || !p.title) {
      ignorados++;
      continue;
    }
    const miniatura = new URL(imagens[0]);
    miniatura.searchParams.set("width", "480");
    produtos.push({
      ref: String(p.id),
      titulo: textoSimples(p.title, 200),
      descricao: textoSimples(p.body_html),
      preco: Math.min(...precos),
      imagens,
      miniatura: miniatura.href,
      link: new URL(`/products/${p.handle}`, origem).href,
      disponivel: disponiveis.length > 0,
      categoria: textoSimples([p.product_type, ...([] as string[]).concat(p.tags ?? []).slice(0, 6)].filter(Boolean).join(" / "), 200),
      variantes: arrumarVariantes(variantes.map((v: any) => ({
        opcoes: (p.options ?? []).map((o: any, i: number) => [String(o?.name ?? ""), String(v[`option${i + 1}`] ?? "")] as [string, string]),
        preco: numero(v.price),
        disp: v.available !== false,
        img: imagem(v.featured_image?.src, origem),
      }))),
    });
  }
  // A moeda só é precisa uma vez.
  let moeda = "AOA";
  if (pagina === 1 && (produtos.length || ignorados)) {
    const meta = await lerJson(new URL("/meta.json", origem));
    const carrinho = meta?.currency ? null : await lerJson(new URL("/cart.js", origem));
    moeda = moedaCerta(meta?.currency ?? carrinho?.currency);
  }
  return { produtos, ignorados, moeda, proximo: r.products.length === 250 ? pagina + 1 : null, completo: true };
};

// A VTEX dá 50 de cada vez e não passa dos 2500.
const deVtex = async (origem: URL, pagina: number, linha?: string): Promise<Pagina | null> => {
  const produtos: Produto[] = [];
  let ignorados = 0, fim = false;
  const inicio = (pagina - 1) * 200;
  for (let de = inicio; de < inicio + 200 && de < 2500 && !fim; de += 50) {
    const filtro = linha ? `&fq=C:/${linha}/` : "";
    const lista = await lerJson(new URL(`/api/catalog_system/pub/products/search?_from=${de}&_to=${de + 49}${filtro}`, origem));
    if (!Array.isArray(lista)) return null;
    for (const p of lista) {
      const itens = p?.items ?? [];
      const ofertas = itens.flatMap((i: any) => (i.sellers ?? []).map((s: any) => s.commertialOffer)).filter(Boolean);
      const comStock = ofertas.filter((o: any) => o.AvailableQuantity > 0);
      const precos = (comStock.length ? comStock : ofertas).map((o: any) => Number(o.Price)).filter((n: number) => n > 0);
      const imagens = (itens[0]?.images ?? []).map((i: any) => imagem(i?.imageUrl, origem)).filter(Boolean).slice(0, 8) as string[];
      if (!precos.length || !imagens.length || !p.productName) {
        ignorados++;
        continue;
      }
      produtos.push({
        ref: String(p.productId),
        titulo: textoSimples(p.productName, 200),
        descricao: textoSimples(p.description),
        preco: Math.min(...precos),
        imagens,
        miniatura: imagens[0].replace(/\/ids\/(\d+)(-\d+-\d+)?\//, "/ids/$1-480-480/"),
        link: p.link ?? new URL(`/${p.linkText}/p`, origem).href,
        disponivel: comStock.length > 0,
        categoria: textoSimples(([] as string[]).concat(p.categories ?? [])[0] ?? "", 200),
        // Em cada artigo da VTEX, os nomes das escolhas vêm em «variations».
        variantes: arrumarVariantes(itens.map((i: any) => {
          const oferta = (i.sellers ?? [])[0]?.commertialOffer;
          return {
            opcoes: ([] as string[]).concat(i.variations ?? []).slice(0, 3).map((n) => [n, String(([] as unknown[]).concat(i[n] ?? "")[0] ?? "")] as [string, string]),
            preco: Number(oferta?.Price ?? 0) || Math.min(...precos),
            disp: Number(oferta?.AvailableQuantity ?? 0) > 0,
            img: imagem(i.images?.[0]?.imageUrl, origem),
          };
        })),
      });
    }
    fim = lista.length < 50;
  }
  const limite = !fim && inicio + 200 >= 2500;
  return { produtos, ignorados, moeda: "AOA", proximo: fim || limite ? null : pagina + 1, completo: !limite };
};

const acharProduto = (no: any): any => {
  if (!no || typeof no !== "object") return null;
  if (Array.isArray(no)) {
    for (const x of no) {
      const p = acharProduto(x);
      if (p) return p;
    }
    return null;
  }
  const tipos = ([] as string[]).concat(no["@type"] ?? []);
  if (tipos.includes("Product") || tipos.includes("ProductGroup")) return no;
  return acharProduto(no["@graph"] ?? no.mainEntity);
};

const dePagina = async (url: URL): Promise<{ produto: Produto; moeda: string } | "removido" | null> => {
  const estado = { http: 0 };
  const r = await ler(url, "text/html", estado);
  if (!r) return estado.http === 404 || estado.http === 410 ? "removido" : null;
  for (const bloco of r.texto.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let dados: unknown;
    try {
      dados = JSON.parse(bloco[1].trim());
    } catch {
      continue;
    }
    const p = acharProduto(dados);
    if (!p) continue;
    const ofertas = ([] as any[]).concat(p.offers ?? p.hasVariant?.[0]?.offers ?? []);
    const o = ofertas[0] ?? {};
    const preco = numero(o.price ?? o.lowPrice ?? o.priceSpecification?.price ?? o.priceSpecification?.[0]?.price);
    const imagens = ([] as unknown[]).concat(p.image ?? []).map((i) => imagem(i, r.url)).filter(Boolean).slice(0, 8) as string[];
    if (!(preco > 0) || !imagens.length || !p.name) continue;
    return {
      moeda: moedaCerta(o.priceCurrency ?? o.priceSpecification?.priceCurrency),
      produto: {
        ref: String(p.sku ?? p.productID ?? r.url.pathname),
        titulo: textoSimples(p.name, 200),
        descricao: textoSimples(p.description),
        preco,
        imagens,
        miniatura: null,
        link: r.url.href,
        disponivel: !/OutOfStock|SoldOut/i.test(String(o.availability ?? "")),
        categoria: textoSimples(([] as any[]).concat(p.category ?? []).map((c) => c?.name ?? c).join(" / "), 200),
        variantes: arrumarVariantes(([] as any[]).concat(p.hasVariant ?? []).map((v) => {
          const of = ([] as any[]).concat(v?.offers ?? [])[0] ?? {};
          return {
            opcoes: ([["color", v?.color], ["size", v?.size]] as [string, unknown][]).filter(([, x]) => typeof x === "string" && x) as [string, string][],
            preco: numero(of.price) || preco,
            disp: !/OutOfStock|SoldOut/i.test(String(of.availability ?? "")),
            img: imagem(([] as unknown[]).concat(v?.image ?? [])[0], r.url),
          };
        })),
      },
    };
  }
  return deEtiquetas(r.texto, r.url);
};

// Sem schema.org: as etiquetas que as lojas põem para o Facebook mostrar o produto.
const deEtiquetas = (html: string, url: URL): { produto: Produto; moeda: string } | null => {
  const etiquetas: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const nome = m[0].match(/(?:property|name)=["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const valor = m[0].match(/content=["']([^"']*)["']/i)?.[1];
    if (nome && valor && !(nome in etiquetas)) etiquetas[nome] = descodificar(valor);
  }
  const preco = numero(etiquetas["product:price:amount"] ?? etiquetas["og:price:amount"]);
  const foto = imagem(etiquetas["og:image"], url);
  const titulo = textoSimples(etiquetas["og:title"] ?? "", 200);
  if (!(preco > 0) || !foto || !titulo) return null;
  return {
    moeda: moedaCerta(etiquetas["product:price:currency"] ?? etiquetas["og:price:currency"]),
    produto: {
      ref: url.pathname + url.search,
      titulo,
      descricao: textoSimples(etiquetas["og:description"] ?? ""),
      preco,
      imagens: [foto],
      miniatura: null,
      link: url.href,
      disponivel: !/out ?of ?stock|oos/i.test(etiquetas["product:availability"] ?? ""),
      categoria: textoSimples(etiquetas["product:category"] ?? "", 200),
      variantes: [],
    },
  };
};

const LEITORES = { woocommerce: deWooCommerce, shopify: deShopify, vtex: deVtex };

const LINHA_VALIDA = { woocommerce: /^\d{1,10}$/, shopify: /^[\p{L}\p{N}_-]{1,200}$/u, vtex: /^\d{1,8}(\/\d{1,8}){0,3}$/ };

/** As linhas (colecções ou categorias) em que a loja arruma os produtos. */
export const lerLinhas = async (link: string): Promise<{ plataforma: Plataforma; dominio: string; linhas: Linha[] }> => {
  const origem = new URL(urlSegura(link).origin);
  const dominio = origem.hostname.replace(/^www\./, "");

  const woo: Linha[] = [];
  for (let pagina = 1; pagina <= 5; pagina++) {
    const lista = await lerJson(new URL(`/wp-json/wc/store/v1/products/categories?per_page=100&page=${pagina}`, origem));
    if (!Array.isArray(lista)) break;
    for (const c of lista) if (c?.id && c.name && c.count !== 0) woo.push({ id: String(c.id), nome: textoSimples(c.name, 100), total: c.count ?? null });
    if (lista.length < 100) break;
  }
  // O WordPress devolve o mesmo quando ignora a página: tiram-se os repetidos.
  if (woo.length) return { plataforma: "woocommerce", dominio, linhas: [...new Map(woo.map((l) => [l.id, l])).values()] };

  const shopify: Linha[] = [];
  for (let pagina = 1; pagina <= 4; pagina++) {
    const r = await lerJson(new URL(`/collections.json?limit=250&page=${pagina}`, origem));
    if (!Array.isArray(r?.collections)) break;
    for (const c of r.collections) if (c?.handle && c.products_count !== 0) shopify.push({ id: String(c.handle), nome: textoSimples(c.title, 100), total: c.products_count ?? null });
    if (r.collections.length < 250) break;
  }
  if (shopify.length) return { plataforma: "shopify", dominio, linhas: shopify };

  const arvore = await lerJson(new URL("/api/catalog_system/pub/category/tree/3", origem));
  if (Array.isArray(arvore)) {
    const vtex: Linha[] = [];
    const descer = (lista: any[], caminho: string, nome: string) => {
      for (const c of lista) {
        const id = caminho ? `${caminho}/${c.id}` : String(c.id);
        const n = nome ? `${nome} › ${c.name}` : String(c.name);
        vtex.push({ id, nome: textoSimples(n, 120), total: null });
        descer(c.children ?? [], id, n);
      }
    };
    descer(arvore, "", "");
    if (vtex.length) return { plataforma: "vtex", dominio, linhas: vtex.slice(0, 1000) };
  }
  throw new Aviso("Este site não mostra as linhas dele. Usa «Só nomes com» para escolher, ou cola os links dos produtos.");
};

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// Uma loja trava quem lhe pede muito depressa: espera-se um pouco e insiste-se.
// Devolve «falhou» quando o site não respondeu; uma página que não existe vem vazia.
const lerPaginaDeColeccao = async (url: URL): Promise<any[] | "falhou"> => {
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const estado = { http: 0 };
    const r = await ler(url, "application/json", estado);
    if (r) {
      try {
        const lista = JSON.parse(r.texto)?.products;
        return Array.isArray(lista) ? lista : [];
      } catch {
        return [];
      }
    }
    if (estado.http >= 400 && estado.http < 500 && estado.http !== 429 && estado.http !== 430) return [];
    await esperar(1200 * 2 ** tentativa);
  }
  return "falhou";
};

/** Os produtos que estão em cada colecção de uma loja Shopify, para fazer os separadores. */
export const lerMembros = async (link: string, linhas: string[]): Promise<{ membros: Record<string, string[]>; falhadas: string[] }> => {
  const origem = new URL(urlSegura(link).origin);
  const pedidas = linhas.filter((l) => LINHA_VALIDA.shopify.test(l)).slice(0, 12);
  const membros: Record<string, string[]> = {};
  const falhadas: string[] = [];
  const limite = Date.now() + 90000;
  let i = 0;
  const um = async () => {
    while (i < pedidas.length) {
      const linha = pedidas[i++];
      const ids: string[] = [];
      let bem = true;
      for (let pagina = 1; pagina <= 8; pagina++) {
        if (Date.now() > limite) { bem = false; break; }
        const lista = await lerPaginaDeColeccao(new URL(`/collections/${encodeURIComponent(linha)}/products.json?limit=250&page=${pagina}`, origem));
        if (lista === "falhou") { bem = false; break; }
        for (const p of lista) ids.push(String(p.id));
        await esperar(150);
        if (lista.length < 250) break;
      }
      if (bem) membros[linha] = ids;
      else falhadas.push(linha);
    }
  };
  await Promise.all([um(), um()]);
  return { membros, falhadas };
};

export const lerLoja = async (links: string[], pedida?: { plataforma?: string; pagina?: number; linha?: string }): Promise<Lote> => {
  if (!links.length) throw new Aviso("Cola o link da loja.");
  const urls = links.slice(0, 50).map(urlSegura);
  const origem = new URL(urls[0].origin);
  const semWww = (h: string) => h.replace(/^www\./, "");
  if (urls.some((u) => semWww(u.hostname) !== semWww(origem.hostname))) throw new Aviso("Os links têm de ser todos da mesma loja.");

  const base = { dominio: semWww(origem.hostname), site_url: origem.origin, removidos: [] as string[] };
  const umProduto = urls.length === 1 && /\/(product|produto|products|produtos|p|item)\/[^/]+|\/[^/]+\/p\/?$/i.test(urls[0].pathname);
  const plataforma = pedida?.plataforma;

  // Páginas seguintes do catálogo, ou actualização de uma loja já conhecida.
  if (plataforma === "woocommerce" || plataforma === "shopify" || plataforma === "vtex") {
    const pagina = Math.max(1, Math.floor(Number(pedida?.pagina) || 1));
    const linha = pedida?.linha ? String(pedida.linha) : undefined;
    if (linha && !LINHA_VALIDA[plataforma].test(linha)) throw new Aviso("Essa linha da loja não é aceite.");
    const r = await LEITORES[plataforma](origem, pagina, linha);
    if (!r) throw new Aviso("O site deixou de responder a meio da leitura. Tenta outra vez.");
    return { ...base, plataforma, ...r, dados: pagina === 1 ? await paginaInicial(origem) : undefined };
  }

  if (!plataforma && urls.length === 1 && !umProduto) {
    for (const nome of ["woocommerce", "shopify", "vtex"] as const) {
      const r = await LEITORES[nome](origem, 1);
      if (r?.produtos.length) return { ...base, plataforma: nome, ...r, dados: await paginaInicial(origem) };
    }
  }

  const produtos: Produto[] = [];
  let moeda = "AOA", ignorados = 0;
  for (const u of urls) {
    const r = await dePagina(u);
    if (r === "removido") {
      base.removidos.push(u.href);
      continue;
    }
    if (!r) {
      ignorados++;
      continue;
    }
    moeda = r.moeda;
    produtos.push(r.produto);
  }
  if (!produtos.length && !plataforma) {
    throw new Aviso("Não consegui ler este site sozinho. Experimenta colar os links de alguns produtos, um por linha, ou envia os produtos por ficheiro em «Importar produtos».");
  }
  return { ...base, plataforma: "paginas", moeda, produtos, ignorados, proximo: null, completo: true, dados: await paginaInicial(origem) };
};
