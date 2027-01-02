// Leitor geral (só no projecto de teste): serve para lojas com um mapa do site (sitemap)
// e páginas de produto com os dados legíveis (schema.org, meta ou itemprop).

const AGENTE = "ZanguImportador/1.0 (+https://zangushopping.com)";
const POR_PEDIDO = 24; // produtos lidos em cada pedido do painel
const JUNTOS = 3; // páginas pedidas ao mesmo tempo
const MAX_BYTES = 12_000_000;
const PASSO = 1_000_000; // «proximo» = ficheiro do mapa × PASSO + posição + 1

export class Aviso extends Error {}

const urlSegura = (texto: string): URL => {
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

interface Pagina { http: number; html: string; url: URL }

export const ler = async (inicio: URL): Promise<Pagina> => {
  let url = inicio;
  const nada = (http: number) => ({ http, html: "", url });
  try {
    for (let salto = 0; salto < 5; salto++) {
      const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "User-Agent": AGENTE, Accept: "text/html,application/xml" } });
      const destino = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && destino) {
        await r.body?.cancel();
        url = urlSegura(new URL(destino, url).href);
        continue;
      }
      if (!r.body) return nada(r.status);
      const partes: Uint8Array[] = [];
      let total = 0;
      const leitor = r.body.getReader();
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        total += value.length;
        if (total > MAX_BYTES) {
          await leitor.cancel();
          break;
        }
        partes.push(value);
      }
      const bytes = new Uint8Array(await new Blob(partes as BlobPart[]).arrayBuffer());
      const letras = r.headers.get("content-type")?.match(/charset=([\w-]+)/i)?.[1]
        ?? new TextDecoder("latin1").decode(bytes.slice(0, 5000)).match(/charset=["']?([\w-]+)/i)?.[1] ?? "utf-8";
      let html: string;
      try {
        html = new TextDecoder(letras).decode(bytes);
      } catch {
        html = new TextDecoder().decode(bytes);
      }
      return { http: r.status, html, url };
    }
  } catch (e) {
    if (e instanceof Aviso) throw e;
  }
  return nada(0);
};

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", ordm: "º", ordf: "ª", deg: "°", reg: "®", trade: "™" };
for (const [sufixo, marca] of [["grave", "\u0300"], ["acute", "\u0301"], ["circ", "\u0302"], ["tilde", "\u0303"], ["uml", "\u0308"], ["cedil", "\u0327"]]) {
  for (const letra of "aeiouncAEIOUNC") ENTIDADES[letra + sufixo] = (letra + marca).normalize("NFC");
}

const texto = (html: unknown, max = 200) =>
  String(html ?? "").replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (tudo, e: string) => {
      if (e[0] === "#") {
        const n = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : tudo;
      }
      return ENTIDADES[e] ?? ENTIDADES[e.toLowerCase()] ?? tudo;
    })
    .replace(/\s+/g, " ").trim().slice(0, max);

/** "18500", 18500.5, "12.000 Kz", "1.250,50" → número. */
const numero = (v: unknown): number => {
  if (typeof v === "number") return v > 0 ? v : 0;
  let s = String(v ?? "").trim();
  if (/^\d+(\.\d{1,2})?$/.test(s)) return Number(s);
  s = s.replace(/[^0-9.,]/g, "");
  const ponto = s.lastIndexOf("."), virgula = s.lastIndexOf(",");
  if (ponto >= 0 && virgula >= 0) {
    const decimal = ponto > virgula ? "." : ",";
    s = s.split(decimal === "." ? "," : ".").join("").replace(decimal, ".");
  } else if (ponto >= 0 || virgula >= 0) {
    const grupos = s.split(ponto >= 0 ? "." : ",");
    s = grupos.slice(1).every((g) => g.length === 3) ? grupos.join("") : grupos.join(".");
  }
  return Number(s) || 0;
};

const atributo = (etiqueta: string, nome: string) =>
  etiqueta.match(new RegExp(`\\s${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find((v) => v !== undefined) ?? "";

const absoluto = (v: unknown, base: URL) => {
  if (typeof v !== "string" || !v.trim() || v.startsWith("data:")) return "";
  try {
    const u = new URL(v.replace(/&amp;/g, "&").trim(), base);
    u.protocol = "https:";
    return u.href;
  } catch {
    return "";
  }
};

const semWww = (h: string) => h.toLowerCase().replace(/^www\./, "");
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// ---------- robots.txt e mapa do site ----------

interface Regras { mapas: string[]; pausa: number; pode: (u: URL) => boolean }

export const regrasDoSite = async (origem: URL): Promise<Regras> => {
  const r = await ler(new URL("/robots.txt", origem));
  const mapas: string[] = [];
  const lista: { permite: boolean; padrao: RegExp; tamanho: number }[] = [];
  let agentes: string[] = [], emRegras = false, pausa = 0;
  for (const linha of r.http === 200 && !/<html/i.test(r.html) ? r.html.split(/\r?\n/) : []) {
    const m = linha.replace(/#.*/, "").match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const chave = m[1].toLowerCase(), valor = m[2];
    if (chave === "sitemap") mapas.push(valor);
    else if (chave === "user-agent") {
      if (emRegras) { agentes = []; emRegras = false; }
      agentes.push(valor.toLowerCase());
    } else {
      emRegras = true;
      if (!agentes.includes("*")) continue;
      if (chave === "crawl-delay") pausa = Math.min(5, Number(valor) || 0);
      if ((chave === "allow" || chave === "disallow") && valor) {
        const fim = valor.endsWith("$");
        const corpo = (fim ? valor.slice(0, -1) : valor).split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
        lista.push({ permite: chave === "allow", padrao: new RegExp(`^${corpo}${fim ? "$" : ""}`), tamanho: valor.length });
      }
    }
  }
  // Ganha a regra mais comprida; em empate, a que permite.
  const pode = (u: URL) => {
    const caminho = u.pathname + u.search;
    let melhor = { permite: true, tamanho: -1 };
    for (const x of lista) {
      if (x.padrao.test(caminho) && (x.tamanho > melhor.tamanho || (x.tamanho === melhor.tamanho && x.permite))) melhor = x;
    }
    return melhor.permite;
  };
  return { mapas, pausa, pode };
};

const locs = (xml: string) =>
  [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));

/** Os ficheiros do mapa que interessam (os de produtos, quando o site os separa). */
export const ficheirosDoMapa = async (origem: URL, regras: Regras) => {
  const meus = (l: string) => { try { return semWww(new URL(l).hostname) === semWww(origem.hostname); } catch { return false; } };
  const candidatos = [...regras.mapas.filter(meus), ...["/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"].map((p) => new URL(p, origem).href)];
  for (const candidato of candidatos) {
    const r = await ler(urlSegura(candidato));
    if (r.http !== 200) continue;
    if (/<urlset/i.test(r.html)) return [candidato];
    if (!/<sitemapindex/i.test(r.html)) continue;
    const filhos = locs(r.html).filter(meus);
    // Tira-se a palavra «sitemap» antes de procurar, porque ela tem «item» lá dentro.
    const nome = (f: string) => (new URL(f).pathname + new URL(f).search).replace(/site-?map/gi, "");
    const deProdutos = filhos.filter((f) => /produ[ct]|item|artigo/i.test(nome(f)));
    if (deProdutos.length) return deProdutos;
    const outros = filhos.filter((f) => !/categor|collection|colec|tag|blog|post|page|static|author|brand|marca/i.test(nome(f)));
    return outros.length ? outros : filhos;
  }
  return [];
};

const NAO_PRODUTO = /\/(categor(y|ia|ias)|product-category|categoria-produto|collections?|colecoes|tags?|blog|noticias|news|about|sobre|contacts?|contactos?|terms|termos|privacy|privacidade|ajuda|help|faq|login|signup|cart|carrinho|checkout|account|conta|search|pesquisa|marcas?|brands?)(\/|\?|$)/i;
const PARECE_PRODUTO = /\/(products?|produtos?|p|item|artigo|dp)\/[^/]|[_-]p\d+(\.html)?$|\/p$/i;

export const paginasDeProduto = async (ficheiro: string, origem: URL, regras: Regras) => {
  const r = await ler(urlSegura(ficheiro));
  if (r.http !== 200) throw new Aviso("O site não deixou ler o mapa dos produtos. Tenta outra vez.");
  const todas = locs(r.html).filter((l) => {
    try {
      const u = new URL(l);
      return semWww(u.hostname) === semWww(origem.hostname) && u.pathname !== "/" && !/\.(xml|jpe?g|png|webp|gif|pdf)$/i.test(u.pathname)
        && !NAO_PRODUTO.test(u.pathname);
    } catch {
      return false;
    }
  });
  const permitidas = todas.filter((l) => regras.pode(new URL(l)));
  if (todas.length && !permitidas.length) throw new Aviso("O ficheiro de regras deste site (robots.txt) não deixa ler as páginas dos produtos.");
  const claras = permitidas.filter((l) => PARECE_PRODUTO.test(new URL(l).pathname));
  return claras.length >= permitidas.length * 0.3 ? claras : permitidas;
};

// ---------- categorias: escolher antes de ler ----------

const E_CATEGORIA = /\/(categor(y|ia|ias|ies)|product-category|categoria-produto)\/[^/?]+|[?&](cat|category|categoria)=[\w-]+/i;
const E_COLECCAO = /\/(collections?|colecoes|departamentos?)\/[^/?]+/i;

const mesmoSite = (u: URL, origem: URL) => semWww(u.hostname) === semWww(origem.hostname);

/** «/lista?cat=X&catSelected=Y&page=2» → «/lista?cat=X» */
const idDaLinha = (u: URL) => {
  const limpo = new URL(u.pathname, u);
  for (const nome of ["cat", "category", "categoria"]) {
    const v = u.searchParams.get(nome);
    if (v) limpo.searchParams.set(nome, v);
  }
  return limpo.pathname + limpo.search;
};

const candidatasACategoria = async (origem: URL, regras: Regras) => {
  const achadas = new Map<string, string>(); // id → nome do link (quando há)
  const juntar = (bruto: string, nome: string) => {
    try {
      const u = new URL(bruto.replace(/&amp;/g, "&"), origem);
      if (!mesmoSite(u, origem) || !regras.pode(u) || !(E_CATEGORIA.test(u.pathname + u.search) || E_COLECCAO.test(u.pathname))) return;
      const id = idDaLinha(u);
      if (!achadas.get(id)) achadas.set(id, nome);
    } catch { /* link mal escrito */ }
  };

  const candidatos = [...regras.mapas, ...["/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"].map((x) => new URL(x, origem).href)];
  for (const candidato of candidatos) {
    let u: URL;
    try { u = urlSegura(candidato); } catch { continue; }
    if (!mesmoSite(u, origem)) continue;
    const r = await ler(u);
    if (r.http !== 200 || !/<(urlset|sitemapindex)/i.test(r.html)) continue;
    let textos = [r.html];
    if (/<sitemapindex/i.test(r.html)) {
      const filhos = locs(r.html)
        .filter((f) => { try { return mesmoSite(new URL(f), origem); } catch { return false; } })
        .filter((f) => !/produ[ct](?![-_]?(cat|tag))|post|blog|image|video/i.test(f.replace(/site-?map/gi, "")))
        .slice(0, 8);
      textos = (await Promise.all(filhos.map((f) => ler(urlSegura(f))))).map((x) => (x.http === 200 ? x.html : ""));
    }
    for (const t of textos) for (const l of locs(t)) juntar(l, "");
    break;
  }

  if (!achadas.size) {
    const casa = await ler(new URL("/", origem));
    for (const m of casa.html.matchAll(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]{0,400}?)<\/a>/gi)) juntar(m[1], texto(m[2], 60));
  }

  // Categorias primeiro; as colecções só contam quando não há categorias.
  const todas = [...achadas];
  const categorias = todas.filter(([id]) => E_CATEGORIA.test(id));
  return (categorias.length ? categorias : todas).slice(0, 60);
};

const produtosDaListagem = (html: string, base: URL, origem: URL, regras: Regras) => {
  const achados = new Set<string>();
  for (const m of html.matchAll(/(?:href=["']|"(?:productUrl|permalink|url)"\s*:\s*")([^"'<> ]+)["']/gi)) {
    try {
      const u = new URL(m[1].replace(/&amp;/g, "&").replace(/\\\//g, "/"), base);
      u.hash = "";
      if (mesmoSite(u, origem) && PARECE_PRODUTO.test(u.pathname) && !NAO_PRODUTO.test(u.pathname)
        && !E_CATEGORIA.test(u.pathname + u.search) && !/[\/-](list|search)[\/-]|\.(jpe?g|png|webp|gif|svg|css|js)$/i.test(u.pathname)
        && regras.pode(u)) achados.add(u.href);
    } catch { /* link mal escrito */ }
  }
  return [...achados].slice(0, 60);
};

const nomeDaListagem = (html: string) =>
  texto(html.match(/"categoryName"\s*:\s*"([^"]{2,80})"/)?.[1]
    ?? html.match(/<h1[^>]*>([\s\S]{0,300}?)<\/h1>/i)?.[1]
    ?? html.match(/<title[^>]*>([^<|–—]+)/i)?.[1], 80);

const linhasDoSite = async (origem: URL, regras: Regras) => {
  const candidatas = await candidatasACategoria(origem, regras);
  const linhas: { id: string; nome: string; total: number | null }[] = [];
  for (let i = 0; i < candidatas.length; i += 6) {
    const lidas = await Promise.all(candidatas.slice(i, i + 6).map(async ([id, doLink]) => {
      const r = await ler(urlSegura(new URL(id, origem).href));
      if (r.http !== 200 || !produtosDaListagem(r.html, r.url, origem, regras).length) return null;
      const total = r.html.match(/"(?:totalDocuments|totalProducts|total_products)"\s*:\s*(\d+)/)?.[1];
      return { id, nome: nomeDaListagem(r.html) || doLink || id, total: total ? Number(total) : null };
    }));
    for (const l of lidas) if (l) linhas.push(l);
    if (regras.pausa) await esperar(regras.pausa * 1000);
  }
  return linhas.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
};

/** O endereço da página n de uma listagem, se o site a tiver. */
const paginaDaListagem = (html: string, base: URL, n: number): string | null => {
  const marca = new RegExp(`[?&](page|pagina|paged)=${n}(?!\\d)|/(page|pagina)/${n}(?!\\d)`, "i");
  for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const href = m[1].replace(/&amp;/g, "&");
    if (marca.test(href)) {
      try { return new URL(href, base).href; } catch { /* segue */ }
    }
  }
  return null;
};

/** O endereço da página n, a partir da primeira página da categoria. */
const enderecoDaPagina = (primeira: Pagina, n: number): string | null => {
  const segunda = paginaDaListagem(primeira.html, primeira.url, 2);
  if (!segunda) return null;
  return segunda.replace(/([?&](?:page|pagina|paged)=)2(?!\d)|(\/(?:page|pagina)\/)2(?!\d)/i, (_t, a, b) => `${a ?? b}${n}`);
};

// ---------- a página de um produto ----------

const dadosEstruturados = (html: string) => {
  const todos: any[] = [];
  for (const bloco of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      // Há sites que deixam quebras de linha dentro do texto, e assim o JSON não abre.
      const fila = [JSON.parse(bloco[1].replace(/[\u0000-\u001f]+/g, " ").trim())].flat();
      while (fila.length && todos.length < 60) {
        const x: any = fila.shift();
        if (!x || typeof x !== "object") continue;
        todos.push(x);
        fila.push(...[x["@graph"] ?? [], x.mainEntity ?? []].flat());
      }
    } catch { /* bloco mal escrito */ }
  }
  return todos;
};

const eDo = (x: any, tipo: string) => [x?.["@type"]].flat().some((v) => String(v).replace(/^.*[/:]/, "") === tipo);

const metas = (html: string) => {
  const m = new Map<string, string>();
  for (const etiqueta of html.matchAll(/<meta\s[^>]*>/gi)) {
    const chave = (atributo(etiqueta[0], "property") || atributo(etiqueta[0], "name") || atributo(etiqueta[0], "itemprop")).toLowerCase();
    if (chave && !m.has(chave)) m.set(chave, atributo(etiqueta[0], "content"));
  }
  return m;
};

export const produtoDaPagina = (html: string, url: URL) => {
  const dados = dadosEstruturados(html);
  const p = dados.find((x) => eDo(x, "Product")) ?? dados.find((x) => eDo(x, "ProductGroup"));
  const meta = metas(html);
  const ofertas = [p?.offers ?? p?.hasVariant?.[0]?.offers ?? []].flat().filter(Boolean);
  const precos = ofertas.map((o: any) => numero(o.price ?? o.lowPrice ?? o.priceSpecification?.price ?? [o.priceSpecification].flat()[0]?.price)).filter((n) => n > 0);
  const preco = precos.length ? Math.min(...precos)
    : numero(meta.get("product:price:amount") ?? meta.get("og:price:amount") ?? meta.get("price")
      ?? html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)/i)?.[1]);
  const titulo = texto(p?.name ?? meta.get("og:title") ?? html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const doProduto = [p?.image ?? []].flat().map((i: any) => absoluto(typeof i === "string" ? i : i?.url ?? i?.contentUrl, url));
  const imagens = [...new Set((doProduto.some(Boolean) ? doProduto : [absoluto(meta.get("og:image"), url)]).filter(Boolean))].slice(0, 4);
  if (!(preco > 0) || !titulo || !imagens.length) return null;

  const migalhas = dados.find((x) => eDo(x, "BreadcrumbList"))?.itemListElement ?? [];
  const caminho = [migalhas].flat().slice(1).map((x: any) => texto(x?.name ?? x?.item?.name, 80)).filter((n) => n && n !== titulo);
  const marca = texto(typeof p?.brand === "string" ? p.brand : [p?.brand ?? []].flat()[0]?.name, 60);
  const descricao = texto(p?.description ?? meta.get("og:description"), 2000);
  const estado = String(ofertas[0]?.availability ?? meta.get("product:availability") ?? meta.get("og:availability") ?? "");
  return {
    moeda: String(ofertas[0]?.priceCurrency ?? meta.get("product:price:currency") ?? meta.get("og:price:currency") ?? "").toUpperCase(),
    produto: {
      ref: (url.pathname + url.search).slice(-200),
      titulo,
      descricao: descricao || (marca ? `Marca: ${marca}` : ""),
      preco,
      imagens,
      miniatura: null,
      link: url.href,
      disponivel: !/outofstock|out of stock|soldout|discontinued|oos/i.test(estado),
      categoria: caminho.length ? caminho.map((n) => n.replace(/\s*\/\s*/g, " e ")).join(" / ") : texto([p?.category ?? ""].flat()[0], 80),
      variantes: [],
    },
  };
};

const dadosDaLoja = (html: string, base: URL) => {
  const meta = metas(html);
  const logos: string[] = [];
  for (const m of html.matchAll(/<img\s[^>]*>/gi)) {
    const u = absoluto(atributo(m[0], "data-src") || atributo(m[0], "src"), base);
    if (u && /logo/i.test(m[0]) && !/\.gif|payment|multicaixa|visa/i.test(m[0]) && logos.length < 4 && !logos.includes(u)) logos.push(u);
  }
  const titulo = meta.get("og:site_name") || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || semWww(base.hostname);
  const capa = absoluto(meta.get("og:image"), base);
  return {
    nome: texto(titulo.split(/\s[-–—|]\s/)[0], 80),
    descricao: texto(meta.get("description"), 400),
    telefone: texto(html.match(/href=["']tel:([^"'?]+)/i)?.[1], 40),
    email: texto(html.match(/href=["']mailto:([^"'?]+@[^"'?]+)/i)?.[1], 120),
    morada: "",
    logos,
    capas: capa ? [capa] : [],
  };
};

// ---------- um pedido do painel ----------

const lerProdutos = async (fatia: string[], regras: Regras) => {
  const produtos: any[] = [];
  let ignorados = 0, recusadas = 0, moeda = "";
  const juntos = regras.pausa ? 1 : JUNTOS;
  for (let i = 0; i < fatia.length; i += juntos) {
    if (regras.pausa) await esperar(regras.pausa * 1000);
    const lidas = await Promise.all(fatia.slice(i, i + juntos).map((l) => ler(urlSegura(l))));
    for (const r of lidas) {
      if (r.http === 403 || r.http === 429) recusadas++;
      const achado = r.http === 200 ? produtoDaPagina(r.html, r.url) : null;
      if (!achado) { ignorados++; continue; }
      moeda ||= achado.moeda;
      produtos.push(achado.produto);
    }
    if (recusadas >= 6) throw new Aviso("O site começou a recusar os pedidos do nosso servidor. Espera um pouco e continua.");
  }
  return { produtos, ignorados, moeda };
};

const daCasa = async (origem: URL) => {
  const casa = await ler(new URL("/", origem));
  return casa.http === 200 ? dadosDaLoja(casa.html, casa.url) : undefined;
};

export const tratar = async ({ links, pagina, linha, linhas }: { links?: string; pagina?: number; linha?: string; linhas?: boolean }) => {
  const primeiro = String(links ?? "").split(/[\s,]+/).filter(Boolean)[0];
  if (!primeiro) throw new Aviso("Cola o link da loja.");
  const origem = new URL(urlSegura(primeiro).origin);
  const regras = await regrasDoSite(origem);
  const base = { plataforma: "mapa", dominio: semWww(origem.hostname) };
  const n = Math.max(1, Math.floor(Number(pagina) || 1));
  const semCategorias = "Este site não mostra as categorias antes de ler. Toca em «Ler tudo» e depois escolhes o que vendes.";

  if (linhas) {
    const achadas = await linhasDoSite(origem, regras);
    if (!achadas.length) throw new Aviso((await ficheirosDoMapa(origem, regras)).length ? semCategorias : "");
    return { loja: { ...base, linhas: achadas } };
  }

  const lote = { ...base, site_url: origem.origin, completo: true, removidos: [] as string[] };

  if (linha) {
    const u = urlSegura(new URL(String(linha), origem).href);
    if (!mesmoSite(u, origem) || !(E_CATEGORIA.test(u.pathname + u.search) || E_COLECCAO.test(u.pathname)) || !regras.pode(u)) {
      throw new Aviso("Essa categoria não é aceite.");
    }
    const primeira = await ler(u);
    if (primeira.http !== 200) throw new Aviso("O site não deixou abrir essa categoria. Tenta outra vez.");
    let atual = primeira;
    if (n > 1) {
      const endereco = enderecoDaPagina(primeira, n);
      if (!endereco) return { ...lote, produtos: [], ignorados: 0, proximo: null };
      atual = await ler(urlSegura(endereco));
      if (atual.http !== 200) throw new Aviso("O site deixou de responder a meio da leitura. Continua daqui a pouco.");
    }
    const fatia = produtosDaListagem(atual.html, atual.url, origem, regras);
    const lidos = await lerProdutos(fatia, regras);
    const nome = nomeDaListagem(primeira.html);
    for (const p of lidos.produtos) p.categoria ||= nome;
    return {
      ...lote,
      ...lidos,
      moeda: lidos.moeda || undefined,
      dados: n === 1 ? await daCasa(origem) : undefined,
      proximo: fatia.length && paginaDaListagem(atual.html, atual.url, n + 1) ? n + 1 : null,
    };
  }

  const ficheiros = await ficheirosDoMapa(origem, regras);
  if (!ficheiros.length) throw new Aviso(""); // sem mapa: o painel mostra o motivo do outro leitor

  const inicio = n - 1;
  let f = Math.floor(inicio / PASSO), posicao = inicio % PASSO;
  let lista: string[] = [];
  for (; f < ficheiros.length; f++, posicao = 0) {
    lista = await paginasDeProduto(ficheiros[f], origem, regras);
    if (posicao < lista.length) break;
  }

  const fatia = lista.slice(posicao, posicao + (regras.pausa ? 10 : POR_PEDIDO));
  const lidos = await lerProdutos(fatia, regras);
  posicao += fatia.length;
  if (posicao >= lista.length) { f++; posicao = 0; }

  let dados, total: number | null = null;
  if (inicio === 0) {
    if (!lidos.produtos.length) {
      throw new Aviso("Este site tem mapa de produtos, mas as páginas não trazem o nome, o preço e a foto num formato que o importador leia. Experimenta «Importar produtos».");
    }
    dados = await daCasa(origem);
    if (ficheiros.length <= 12) {
      total = 0;
      for (const ficheiro of ficheiros) total += (await paginasDeProduto(ficheiro, origem, regras)).length;
    }
  }

  return {
    ...lote,
    ...lidos,
    moeda: lidos.moeda || undefined,
    dados,
    total,
    proximo: f < ficheiros.length ? f * PASSO + posicao + 1 : null,
  };
};
