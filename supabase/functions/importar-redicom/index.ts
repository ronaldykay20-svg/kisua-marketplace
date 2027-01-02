// Só no projecto de teste. Lê lojas feitas no sistema Redicom (ex.: Kibabo) e,
// quando um site não se consegue ler, diz porquê. Só para administradores.
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGEM = "https://teste.zangushopping.com";
const AGENTE = "ZanguImportador/1.0 (+https://zangushopping.com)";
const PAUSA = 1000; // o robots.txt da Kibabo pede um segundo entre pedidos
const POR_PEDIDO = 8; // páginas lidas em cada pedido do painel
const MAX_BYTES = 6_000_000;

const cors = {
  "Access-Control-Allow-Origin": ORIGEM,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

class Aviso extends Error {}

/** Só aceita endereços públicos com nome (nada de IPs, portas ou redes internas). */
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

const ler = async (inicio: URL): Promise<{ http: number; html: string; url: URL }> => {
  let url = inicio;
  const nada = (http: number) => ({ http, html: "", url });
  for (let salto = 0; salto < 5; salto++) {
    let r: Response;
    try {
      r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "User-Agent": AGENTE, Accept: "text/html" } });
    } catch {
      return nada(0);
    }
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
    const bytes = new Uint8Array(await new Blob(partes).arrayBuffer());
    // A Kibabo escreve em windows-1252: sem isto os acentos saem trocados.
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
  return nada(0);
};

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", ordm: "º", ordf: "ª", deg: "°", reg: "®", trade: "™" };
for (const [sufixo, marca] of [["grave", "\u0300"], ["acute", "\u0301"], ["circ", "\u0302"], ["tilde", "\u0303"], ["uml", "\u0308"], ["cedil", "\u0327"]]) {
  for (const letra of "aeiouncAEIOUNC") ENTIDADES[letra + sufixo] = (letra + marca).normalize("NFC");
}

const texto = (html: string, max = 200) =>
  html.replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (tudo, e: string) => {
      if (e[0] === "#") {
        const n = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : tudo;
      }
      return ENTIDADES[e] ?? ENTIDADES[e.toLowerCase()] ?? tudo;
    })
    .replace(/\s+/g, " ").trim().slice(0, max);

/** "1.250Kz", "12 500,50" → número. */
const numero = (v: string): number => {
  let s = v.replace(/[^0-9.,]/g, "");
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

const absoluto = (v: string, base: URL) => {
  try {
    const u = new URL(v, base);
    u.protocol = "https:";
    return u.href;
  } catch {
    return "";
  }
};

const eRedicom = (html: string) => /<meta[^>]+content=["']Redicom/i.test(html);

/** As secções do menu: «bebidas_225-237» → «Bebidas», pela ordem do site. */
const seccoes = (html: string) => {
  const nomes = new Map<string, string>();
  for (const m of html.matchAll(/<a\s[^>]*href="[^"]*?\/pt\/((?:[a-z0-9-]+\/){0,3}[a-z0-9-]+_\d+-\d+)\.html(?:&c=1)?"[^>]*>([^<]*)/gi)) {
    const nome = texto(m[2], 100);
    if (nome && !/^ver tudo$/i.test(nome) && !nomes.has(m[1])) nomes.set(m[1], nome);
  }
  return nomes;
};

const linhasDaLoja = (html: string) => {
  const nomes = seccoes(html);
  const linhas: { id: string; nome: string; total: null }[] = [];
  for (const [id, nome] of nomes) {
    if (id.includes("/")) continue;
    linhas.push({ id, nome, total: null });
    const prefixo = `${id.slice(0, id.lastIndexOf("_"))}/`;
    for (const [sub, n] of nomes) {
      if (sub.startsWith(prefixo) && sub.split("/").length === 2) linhas.push({ id: sub, nome: `${nome} › ${n}`, total: null });
    }
  }
  return linhas;
};

/** O caminho da secção, tirado das migalhas da própria página. */
const migalhas = (html: string) => {
  for (const bloco of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const dados = JSON.parse(bloco[1].trim());
      if (dados?.["@type"] !== "BreadcrumbList") continue;
      return texto(dados.itemListElement.slice(1).map((x: any) => String(x.name).replace(/\s*\/\s*/g, " e ")).join(" / "));
    } catch { /* bloco mal escrito */ }
  }
  return "";
};

const produtosDaPagina = (html: string, base: URL) => {
  const categoria = migalhas(html);
  const produtos: any[] = [];
  let ignorados = 0;
  for (const parte of html.split(/<article\s/i).slice(1)) {
    const fim = parte.indexOf("</article>");
    const bloco = parte.slice(0, fim >= 0 ? fim : 8000);
    const link = bloco.match(/href="([^"]+?_p(\d+)\.html)[^"]*"/i);
    if (!link) continue;
    const titulo = texto(bloco.match(/<p class="name">([\s\S]*?)<\/p>/i)?.[1] ?? "") || texto(bloco.match(/\stitle="([^"]*)"/i)?.[1] ?? "");
    const marca = texto(bloco.match(/<p class="key1-name">([\s\S]*?)<\/p>/i)?.[1] ?? "", 60);
    const preco = numero(texto(bloco.match(/<p class="current[^"]*">([\s\S]*?)<\/p>/i)?.[1] ?? ""));
    // Só as fotos do produto (dentro de <figure>): os selos de promoção ficam de fora.
    // A Kibabo dá uma pequena (para os cartões) e uma maior (para a página do produto).
    const imagens: string[] = [];
    let miniatura: string | null = null;
    for (const figura of bloco.match(/<figure[\s\S]*?<\/figure>/gi) ?? []) {
      const img = figura.match(/<img\s[^>]*>/i)?.[0];
      if (!img) continue;
      const foto = (v: string) => (/\/temp\/[^?\s]+\.(jpe?g|png|webp)/i.test(v) ? absoluto(v, base) : "");
      const pequena = foto(atributo(img, "data-src")) || foto(atributo(img, "src"));
      const grande = foto((atributo(img, "data-srcset") || atributo(img, "srcset")).match(/(\S+)\s+1920w/)?.[1] ?? "") || pequena;
      if (!grande || imagens.includes(grande) || imagens.length >= 4) continue;
      if (!imagens.length && pequena && pequena !== grande) miniatura = pequena;
      imagens.push(grande);
    }
    if (!(preco > 0) || !imagens.length || !titulo) {
      ignorados++;
      continue;
    }
    produtos.push({
      ref: link[2],
      titulo,
      descricao: marca ? `Marca: ${marca}` : "",
      preco,
      imagens,
      miniatura,
      link: absoluto(link[1], base),
      disponivel: !/>\s*(esgotado|indispon[ií]vel|sem stock)\s*</i.test(bloco),
      categoria,
      variantes: [],
    });
  }
  const mais = /<a\s[^>]*rel="next"/i.test(html);
  return { produtos, ignorados, mais };
};

const dadosDaLoja = (html: string, base: URL) => {
  const meta = (chave: string) => {
    for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
      if ((atributo(m[0], "property") || atributo(m[0], "name")).toLowerCase() === chave) return atributo(m[0], "content");
    }
    return "";
  };
  const logos: string[] = [];
  for (const m of html.matchAll(/<img\s[^>]*>/gi)) {
    const fonte = atributo(m[0], "data-src") || atributo(m[0], "src");
    if (!/logo/i.test(m[0]) || !fonte || /\.gif|payment|multicaixa|visa/i.test(m[0])) continue;
    const u = absoluto(fonte, base);
    if (u && logos.length < 4 && !logos.includes(u)) logos.push(u);
  }
  const capa = meta("og:image");
  return {
    nome: texto(meta("og:site_name").split(/\s[-–|]\s/)[0] || base.hostname.replace(/^www\./, ""), 80),
    descricao: texto(meta("description"), 400),
    telefone: texto(html.match(/href=["']tel:([^"'?]+)/i)?.[1] ?? "", 40),
    email: texto(html.match(/href=["']mailto:([^"'?]+@[^"'?]+)/i)?.[1] ?? "", 120),
    morada: "",
    logos,
    capas: capa ? [absoluto(capa, base)] : [],
  };
};

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// «proximo» guarda a secção e a página: secção × 10000 + página.
const lerLote = async (origem: URL, inicial: { html: string; url: URL }, pagina: number, linha?: string) => {
  const caminhos = linha ? [linha] : [...seccoes(inicial.html).keys()].filter((id) => !id.includes("/"));
  if (!caminhos.length) throw new Aviso("Não encontrei as secções desta loja.");
  let i = Math.floor(pagina / 10000), p = pagina % 10000 || 1, lidas = 0, ignorados = 0;
  const produtos: any[] = [];
  while (i < caminhos.length && lidas < POR_PEDIDO) {
    await esperar(PAUSA);
    const r = await ler(new URL(`/pt/${caminhos[i]}.html${p > 1 ? `?page=${p}` : ""}`, origem));
    lidas++;
    if (r.http !== 200 && r.http !== 404) throw new Aviso(`O site deixou de responder a meio da leitura${r.http ? ` (erro ${r.http})` : ""}. Tenta outra vez.`);
    const achado = produtosDaPagina(r.html, r.url);
    produtos.push(...achado.produtos);
    ignorados += achado.ignorados;
    if (achado.mais && achado.produtos.length && p < 9999) p++;
    else { i++; p = 1; }
  }
  // Uma loja vazia não se cria: se nada foi lido, diz-se porquê.
  if (pagina === 1 && !produtos.length) throw new Aviso("A loja abriu, mas não encontrei nenhum produto com nome, preço e foto.");
  return {
    plataforma: "redicom",
    dominio: origem.hostname.replace(/^www\./, ""),
    site_url: origem.origin,
    dados: pagina === 1 ? dadosDaLoja(inicial.html, inicial.url) : undefined,
    moeda: "AOA",
    produtos,
    ignorados,
    proximo: i < caminhos.length ? i * 10000 + p : null,
    completo: true,
    removidos: [],
  };
};

/** Em palavras simples: porque é que este link não se consegue ler. */
const motivo = async (u: URL) => {
  if (/(^|\.)(facebook|instagram|tiktok|whatsapp)\.com$|(^|\.)(wa\.me|fb\.com)$/i.test(u.hostname)) {
    return "Redes sociais não deixam ler produtos automaticamente.";
  }
  const r = await ler(u);
  if (!r.http) return "O site não respondeu ao nosso servidor.";
  if ([401, 403, 429].includes(r.http)) return `O site recusou o pedido do nosso servidor (erro ${r.http}): não deixa ser lido automaticamente.`;
  if (r.http === 404) return "Essa página não existe no site (erro 404).";
  if (r.http >= 400) return `O site deu erro (${r.http}).`;
  const limpo = texto(r.html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " "), 5000);
  if (limpo.length < 600 && /<script[^>]+src=/i.test(r.html)) {
    return "A página chega quase sem texto: o site só mostra os produtos depois de correr programas no navegador, e o importador não os vê.";
  }
  const gerador = r.html.match(/<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)/i)?.[1];
  const sistema = /wixstatic\.com/i.test(r.html) ? "Wix" : /prestashop/i.test(r.html) ? "PrestaShop" : /Magento_|\/static\/version\d+\//.test(r.html) ? "Magento"
    : /woocommerce/i.test(r.html) ? "WooCommerce, mas com a lista de produtos fechada" : gerador?.split(/[;(]/)[0].trim().slice(0, 40);
  if (sistema) return `O site é feito em ${sistema}, e o importador ainda não sabe ler as listas dele.`;
  return "As páginas não trazem o nome, o preço e a foto num formato que o importador reconheça.";
};

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const eAdmin = async (req: Request) => {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return false;
  const { data } = await admin.auth.getUser(token);
  if (!data.user) return false;
  const { data: cargo } = await admin.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
  return !!cargo;
};

const tratar = async ({ links, pagina, linha, linhas }: { links?: string; pagina?: number; linha?: string; linhas?: boolean }) => {
  const primeiro = String(links ?? "").split(/[\s,]+/).filter(Boolean)[0];
  if (!primeiro) throw new Aviso("Cola o link da loja.");
  const u = urlSegura(primeiro);
  const origem = new URL(u.origin);
  const inicial = await ler(new URL("/", origem));
  if (inicial.http !== 200 || !eRedicom(inicial.html)) {
    const razao = await motivo(u);
    const tentarLinks = String(links).trim().split(/[\s,]+/).length === 1 && !/Redes sociais|recusou|não respondeu/.test(razao);
    throw new Aviso(`${razao} ${tentarLinks ? "Podes tentar colar os links de alguns produtos, um por linha, ou usar" : "Em alternativa, usa"} «Importar produtos».`);
  }
  if (linhas) return { loja: { plataforma: "redicom", dominio: origem.hostname.replace(/^www\./, ""), linhas: linhasDaLoja(inicial.html) } };
  if (!pagina && /_p\d+\.html/i.test(u.pathname)) {
    throw new Aviso("Desta loja o importador não lê produtos um a um. Cola o link da loja ou usa «Escolher linhas».");
  }
  if (linha && !/^(?:[a-z0-9-]+\/){0,3}[a-z0-9-]+_\d+-\d+$/i.test(linha)) throw new Aviso("Essa linha da loja não é aceite.");
  return { lote: await lerLote(origem, inicial, Math.max(1, Math.floor(Number(pagina) || 1)), linha) };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ erro: "Pedido não aceite." }, 405);
  if (!(await eAdmin(req))) return responder({ erro: "Só o administrador pode importar lojas." }, 403);
  try {
    return responder(await tratar(await req.json()));
  } catch (e) {
    if (e instanceof Aviso) return responder({ erro: e.message }, 422);
    console.error(e);
    return responder({ erro: "Não foi possível ler a loja. Tenta outra vez." }, 500);
  }
});
