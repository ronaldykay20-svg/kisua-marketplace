// Lê o catálogo público de outra loja: WooCommerce, Shopify, VTEX ou páginas de produto
// com dados estruturados (schema.org / Open Graph). Só lê; quem grava é o painel do administrador.

const MAX_PRODUTOS = 300;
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
}

export interface Loja {
  plataforma: "woocommerce" | "shopify" | "vtex" | "paginas";
  nome: string;
  dominio: string;
  site_url: string;
  moeda: string;
  logo_url: string | null;
  produtos: Produto[];
  ignorados: number;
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

const ler = async (inicio: URL, aceita: string): Promise<{ texto: string; url: URL } | null> => {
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

const cabecalhoDaLoja = async (origem: URL) => {
  const r = await ler(new URL("/", origem), "text/html");
  const html = r?.texto ?? "";
  const meta = html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i);
  const titulo = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.split(/\s[-–|]\s/)[0];
  const icone = html.match(/<link[^>]+rel=["']apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i)?.[1];
  return {
    nome: textoSimples(meta?.[1] ?? titulo ?? "", 80),
    logo: icone ? imagem(descodificar(icone), r!.url) : null,
  };
};

const deWooCommerce = async (origem: URL) => {
  const produtos: Produto[] = [];
  let ignorados = 0, moeda = "AOA";
  for (let pagina = 1; produtos.length < MAX_PRODUTOS && pagina <= 6; pagina++) {
    const lista = await lerJson(new URL(`/wp-json/wc/store/v1/products?per_page=100&page=${pagina}`, origem));
    if (!Array.isArray(lista)) {
      if (pagina === 1) return null;
      break;
    }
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
      });
    }
    if (lista.length < 100) break;
  }
  return { produtos: produtos.slice(0, MAX_PRODUTOS), ignorados, moeda };
};

const deShopify = async (origem: URL) => {
  const produtos: Produto[] = [];
  let ignorados = 0;
  for (let pagina = 1; produtos.length < MAX_PRODUTOS && pagina <= 3; pagina++) {
    const r = await lerJson(new URL(`/products.json?limit=250&page=${pagina}`, origem));
    if (!Array.isArray(r?.products)) {
      if (pagina === 1) return null;
      break;
    }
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
      });
    }
    if (r.products.length < 250) break;
  }
  if (!produtos.length && !ignorados) return null;
  const meta = await lerJson(new URL("/meta.json", origem));
  const carrinho = meta?.currency ? null : await lerJson(new URL("/cart.js", origem));
  return {
    produtos: produtos.slice(0, MAX_PRODUTOS),
    ignorados,
    moeda: moedaCerta(meta?.currency ?? carrinho?.currency),
    nome: textoSimples(meta?.name ?? "", 80),
  };
};

const deVtex = async (origem: URL) => {
  const produtos: Produto[] = [];
  let ignorados = 0;
  for (let de = 0; de < MAX_PRODUTOS; de += 50) {
    const lista = await lerJson(new URL(`/api/catalog_system/pub/products/search?_from=${de}&_to=${de + 49}`, origem));
    if (!Array.isArray(lista)) {
      if (de === 0) return null;
      break;
    }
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
      });
    }
    if (lista.length < 50) break;
  }
  return produtos.length ? { produtos, ignorados, moeda: "AOA" } : null;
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

const dePagina = async (url: URL): Promise<{ produto: Produto; moeda: string } | null> => {
  const r = await ler(url, "text/html");
  if (!r) return null;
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
    },
  };
};

export const lerLoja = async (links: string[]): Promise<Loja> => {
  if (!links.length) throw new Aviso("Cola o link da loja.");
  const urls = links.slice(0, 50).map(urlSegura);
  const origem = new URL(urls[0].origin);
  if (urls.some((u) => u.hostname !== origem.hostname)) throw new Aviso("Os links têm de ser todos da mesma loja.");

  const base = { dominio: origem.hostname.replace(/^www\./, ""), site_url: origem.origin };
  const umProduto = urls.length === 1 && /\/(product|produto|products|produtos|p|item)\/[^/]+|\/[^/]+\/p\/?$/i.test(urls[0].pathname);

  if (urls.length === 1 && !umProduto) {
    const woo = await deWooCommerce(origem);
    const loja = woo ? null : await deShopify(origem);
    const vtex = woo || loja ? null : await deVtex(origem);
    const achado = woo ?? loja ?? vtex;
    if (achado?.produtos.length) {
      const cab = await cabecalhoDaLoja(origem);
      return {
        ...base,
        plataforma: woo ? "woocommerce" : loja ? "shopify" : "vtex",
        nome: loja?.nome || cab.nome || base.dominio,
        logo_url: cab.logo,
        moeda: achado.moeda,
        produtos: achado.produtos,
        ignorados: achado.ignorados,
      };
    }
  }

  const produtos: Produto[] = [];
  let moeda = "AOA", ignorados = 0;
  for (const u of urls) {
    const r = await dePagina(u);
    if (!r) {
      ignorados++;
      continue;
    }
    moeda = r.moeda;
    produtos.push(r.produto);
  }
  if (!produtos.length) {
    throw new Aviso("Não consegui ler este site sozinho. Experimenta colar os links de alguns produtos, um por linha, ou envia os produtos por ficheiro em «Importar produtos».");
  }
  const cab = await cabecalhoDaLoja(origem);
  return { ...base, plataforma: "paginas", nome: cab.nome || base.dominio, logo_url: cab.logo, moeda, produtos, ignorados };
};
