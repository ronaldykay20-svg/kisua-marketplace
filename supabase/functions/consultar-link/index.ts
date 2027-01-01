// Só no projecto de teste. «Cole o link»: lê um produto de outra loja para um cliente com sessão.
// Amazon (serviço Canopy) e AliExpress (serviço Omkar): pagos por consulta, com cache e limites.
// Outras lojas: o que a própria página publica.
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGEM = "https://teste.zangushopping.com";
const cors = {
  "Access-Control-Allow-Origin": ORIGEM,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const bd = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

class Aviso extends Error {}

interface Produto {
  link: string;
  loja: string;
  titulo: string;
  imagem: string | null;
  preco_usd: number | null;
  opcoes: { nome: string; preco_usd: number; disponivel: boolean }[];
  disponivel: boolean | null;
  aviso: string | null;
  /** Envio até Angola por artigo, quando o serviço o mostra. */
  envio_usd?: number | null;
}

const vazio = (u: URL, aviso: string): Produto =>
  ({ link: u.href.slice(0, 1000), loja: u.hostname.replace(/^www\./, ""), titulo: "", imagem: null, preco_usd: null, opcoes: [], disponivel: null, aviso });

/** Só endereços públicos com nome (nada de IPs, portas ou redes internas). */
const urlSegura = (texto: string): URL => {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`);
  } catch {
    throw new Aviso("Esse link não é válido.");
  }
  u.protocol = "https:";
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h.startsWith("[") || /^[\d.]+$/.test(h) || u.port || u.username || /\.(local|localhost|internal|lan|home|arpa)$/.test(h)) {
    throw new Aviso("Esse link não é aceite.");
  }
  return u;
};

const pedir = async (url: URL, aceita: string) => {
  try {
    return await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "ZanguImportador/1.0 (+https://zangushopping.com)", Accept: aceita, "Accept-Language": "en-US,en" } });
  } catch {
    return null;
  }
};

const ler = async (inicio: URL, aceita: string): Promise<{ texto: string; url: URL } | null> => {
  let url = inicio;
  for (let salto = 0; salto < 5; salto++) {
    const r = await pedir(url, aceita);
    if (!r) return null;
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
      if (total > 3_000_000) {
        await leitor.cancel();
        break;
      }
      partes.push(value);
    }
    return { texto: await new Blob(partes).text(), url };
  }
  return null;
};

// ── Amazon ───────────────────────────────────────────────────────────────
const CURTOS = ["a.co", "amzn.to", "amzn.eu", "amzn.com", "www.amzn.com"];
const eAmazon = (h: string) => CURTOS.includes(h) || /(^|\.)amazon(\.com)?(\.[a-z]{2,3})?$/.test(h);
const asinDe = (u: URL) => u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?=\/|$)/i)?.[1]?.toUpperCase() ?? null;

/** Os links curtos das aplicações (a.co, a.aliexpress.com) só dizem o destino no cabeçalho. */
const destino = async (inicio: URL, achado: (u: URL) => unknown) => {
  let url = inicio;
  for (let salto = 0; salto < 5 && !achado(url); salto++) {
    const r = await pedir(url, "text/html");
    await r?.body?.cancel();
    const para = r?.headers.get("location");
    if (!para) break;
    url = urlSegura(new URL(para, url).href);
  }
  return url;
};

const emCache = async (chave: string, horas: number) => {
  if (!horas) return null;
  const { data } = await bd.from("importa_consultas").select("dados").eq("chave", chave).not("dados", "is", null)
    .gt("criada_em", new Date(Date.now() - horas * 3600_000).toISOString()).order("criada_em", { ascending: false }).limit(1);
  return (data?.[0]?.dados as Produto) ?? null;
};

/** Uma consulta que custa dinheiro: primeiro a guardada, depois a chave e os limites. */
const consultaPaga = async ({ chave, coluna, limpo, nome, userId, horas, pedir: chamar, ler: interpretar }: {
  chave: string; coluna: "canopy_chave" | "aliexpress_chave"; limpo: URL; nome: string; userId: string; horas: number;
  pedir: (k: string) => Promise<Response>; ler: (j: any, k: string) => Promise<Produto | null>;
}): Promise<Produto> => {
  const guardado = await emCache(chave, horas);
  if (guardado) return guardado;
  const semConsulta = (motivo: string) => ({ ...vazio(limpo, `${motivo} Escreve o nome e o preço em dólares.`), loja: limpo.hostname.replace(/^www\./, "") });

  const { data: segredo } = await bd.from("importa_segredos").select("canopy_chave, aliexpress_chave").eq("id", 1).maybeSingle();
  const k = (segredo as any)?.[coluna] as string | undefined;
  if (!k) return semConsulta(`A consulta automática ${nome === "Amazon" ? "da" : "do"} ${nome} ainda não está ligada.`);

  const reserva = await bd.rpc("zg_importa_reservar", { p_user: userId, p_chave: chave });
  if (reserva.error) {
    return semConsulta(reserva.error.message.includes("limite_dia") ? "Já fizeste várias consultas hoje." : "As consultas automáticas estão esgotadas por agora.");
  }

  let resposta: Response | null = null;
  try {
    resposta = await chamar(k);
  } catch { /* fica sem resposta */ }
  if (!resposta?.ok) {
    console.error(nome, resposta?.status);
    // Chave errada ou sem ligação: não gasta a conta do mês.
    if (!resposta || [401, 402, 403, 429].includes(resposta.status)) await bd.from("importa_consultas").delete().eq("id", reserva.data);
    await resposta?.body?.cancel();
    return semConsulta(`Não consegui consultar ${nome === "Amazon" ? "a" : "o"} ${nome} agora.`);
  }
  const produto = await interpretar(await resposta.json().catch(() => null), k);
  if (!produto) return semConsulta(`Não consegui consultar ${nome === "Amazon" ? "a" : "o"} ${nome} agora.`);
  await bd.from("importa_consultas").update({ dados: produto }).eq("id", reserva.data);
  return produto;
};

const deAmazon = async (inicio: URL, userId: string, horas: number): Promise<Produto> => {
  const u = CURTOS.includes(inicio.hostname) ? await destino(inicio, asinDe) : inicio;
  const asin = asinDe(u);
  if (!asin) return vazio(u, "Não encontrei o produto neste link da Amazon. Abre a página do produto e copia o link de lá.");
  const h = u.hostname.replace(/^(www|smile|m)\./, "");
  if (h !== "amazon.com") {
    return vazio(u, "Só consulto sozinho a amazon.com, que mostra preços em dólares. Abre o mesmo produto na amazon.com ou escreve o preço em dólares.");
  }
  const limpo = new URL(`https://www.amazon.com/dp/${asin}`);
  return consultaPaga({
    chave: `amazon:${asin}`, coluna: "canopy_chave", limpo, nome: "Amazon", userId, horas,
    pedir: (k) => fetch(`https://rest.canopyapi.co/api/amazon/product?asin=${asin}&domain=US`, { headers: { "API-KEY": k }, signal: AbortSignal.timeout(25000) }),
    ler: async (j) => {
      const p = j?.data?.amazonProduct;
      if (!p?.title) return null;
      const valor = Number(p.price?.value);
      const dolares = valor > 0 && (!p.price?.currency || p.price.currency === "USD");
      return {
        link: limpo.href,
        loja: "amazon.com",
        titulo: String(p.title).slice(0, 300),
        imagem: foto(p.mainImageUrl, limpo),
        preco_usd: dolares ? valor : null,
        opcoes: [],
        disponivel: typeof p.isInStock === "boolean" ? p.isInStock : null,
        aviso: dolares ? null : "A Amazon não mostrou o preço deste produto. Escreve o valor em dólares.",
      };
    },
  });
};

// ── AliExpress ───────────────────────────────────────────────────────────
const eAli = (h: string) => /(^|\.)aliexpress\.(com|us|ru)$/.test(h);
const idAli = (u: URL): string | null => {
  const direto = u.pathname.match(/\/(?:item|i)\/(?:[^/]+\/)?(\d{8,20})\.html/)?.[1]
    ?? u.searchParams.get("productId")?.match(/^\d{8,20}$/)?.[0]
    ?? u.searchParams.get("productIds")?.match(/^\d{8,20}/)?.[0];
  if (direto) return direto;
  // Os links de partilha levam o endereço do produto dentro de outro.
  return u.searchParams.get("redirectUrl")?.match(/\/item\/(\d{8,20})\.html/)?.[1] ?? null;
};

const dolar = (preco: any): number | null => {
  const valor = Number(preco?.sale_price ?? preco?.original_price);
  return valor > 0 && preco?.currency === "USD" ? valor : null;
};

const deAli = async (inicio: URL, userId: string, horas: number): Promise<Produto> => {
  const u = idAli(inicio) ? inicio : await destino(inicio, idAli);
  const id = idAli(u);
  if (!id) return vazio(inicio, "Não encontrei o produto neste link do AliExpress. Abre a página do produto e copia o link de lá.");
  const limpo = new URL(`https://www.aliexpress.com/item/${id}.html`);
  const chamar = (k: string, pais: string) =>
    fetch(`https://aliexpress-scraper-api.omkar.cloud/aliexpress/v2/product?product=${id}&country_code=${pais}`, { headers: { "API-Key": k }, signal: AbortSignal.timeout(40000) });
  return consultaPaga({
    chave: `ali:${id}`, coluna: "aliexpress_chave", limpo, nome: "AliExpress", userId, horas,
    pedir: (k) => chamar(k, "AO"),
    ler: async (j, k) => {
      let p = j?.title ? j : j?.data;
      if (!p?.title) return null;
      // O envio só conta se for mesmo para Angola e em dólares.
      let envio: number | null = null;
      const opcoesEnvio = ([] as any[]).concat(p.shipping?.options ?? []);
      const escolhido = opcoesEnvio.find((o) => o.is_selected) ?? opcoesEnvio[0];
      if (escolhido && (p.shipping?.ship_to ?? "AO") === "AO") {
        if (escolhido.is_free) envio = 0;
        else if (escolhido.currency === "USD" && Number(escolhido.price) >= 0) envio = Number(escolhido.price);
      }
      // Se os preços para Angola vierem noutra moeda, pede os dos Estados Unidos.
      if (dolar(p.pricing) == null) {
        const r = await chamar(k, "US").catch(() => null);
        const outro = r?.ok ? await r.json().catch(() => null) : null;
        if (outro?.title ?? outro?.data?.title) p = outro.title ? outro : outro.data;
      }
      const skus = ([] as any[]).concat(p.skus ?? []);
      const opcoes = skus.length > 1
        ? skus.slice(0, 100).flatMap((x) => {
          const valor = dolar(x.pricing);
          const nome = limpar(x.label).slice(0, 120);
          return valor && nome ? [{ nome, preco_usd: valor, disponivel: x.is_available !== false }] : [];
        })
        : [];
      // Duas opções com o mesmo nome confundiam a escolha.
      const unicas = opcoes.filter((o, i) => opcoes.findIndex((x) => x.nome === o.nome) === i);
      const valor = unicas.length ? Math.min(...unicas.map((o) => o.preco_usd)) : dolar(p.pricing);
      const avisos = [
        valor == null ? "Não vi o preço em dólares. Escreve o valor." : "",
        envio == null ? "O envio para Angola é uma estimativa nossa; confirmamos antes de pagares." : "",
      ].filter(Boolean).join(" ");
      return {
        link: limpo.href,
        loja: "aliexpress.com",
        titulo: limpar(p.title).slice(0, 300),
        imagem: foto(p.images, limpo),
        preco_usd: valor,
        opcoes: unicas,
        disponivel: null,
        envio_usd: envio,
        aviso: avisos || null,
      };
    },
  });
};

// ── Outras lojas ─────────────────────────────────────────────────────────
const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };
const limpar = (s: unknown) =>
  String(s ?? "").replace(/&(#39|amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ENTIDADES[e]).replace(/\s+/g, " ").trim();

const foto = (v: unknown, base: URL): string | null => {
  const s = Array.isArray(v) ? v[0] : v;
  const texto = typeof s === "string" ? s : (s as any)?.url;
  if (!texto) return null;
  try {
    const u = new URL(texto, base);
    u.protocol = "https:";
    return u.href.length <= 1000 ? u.href : null;
  } catch {
    return null;
  }
};

const avisoMoeda = (m: string) => `O preço nesta loja está em ${m}. Escreve o valor em dólares.`;

/** Shopify: o próprio site dá o produto com os tamanhos e o preço de cada um. */
const deShopify = async (u: URL): Promise<Produto | null> => {
  const m = u.pathname.replace(/\/collections\/[^/]+(?=\/products\/)/, "").match(/^(.*\/products\/[^/.]+)/);
  if (!m) return null;
  const r = await ler(new URL(`${m[1]}.js`, u.origin), "application/json");
  let p: any;
  try {
    p = JSON.parse(r?.texto ?? "");
  } catch {
    return null;
  }
  if (!p?.title || !Array.isArray(p.variants)) return null;
  let moeda = "";
  try {
    moeda = JSON.parse((await ler(new URL("/cart.js", u.origin), "application/json"))?.texto ?? "").currency ?? "";
  } catch { /* moeda desconhecida */ }
  const dolares = moeda === "USD";
  const precos = p.variants.map((v: any) => Number(v.price) / 100);
  const opcoes = p.variants.length > 1 && dolares
    ? p.variants.slice(0, 100).map((v: any) => ({ nome: limpar(v.title).slice(0, 120), preco_usd: Number(v.price) / 100, disponivel: v.available !== false }))
    : [];
  return {
    link: new URL(m[1], u.origin).href,
    loja: u.hostname.replace(/^www\./, ""),
    titulo: limpar(p.title).slice(0, 300),
    imagem: foto(p.featured_image ?? p.images, u),
    preco_usd: dolares ? Math.min(...precos) : null,
    opcoes,
    disponivel: p.available !== false,
    aviso: dolares ? null : avisoMoeda(moeda || "outra moeda"),
  };
};

const acharProduto = (no: any, fundo = 0): any => {
  if (!no || typeof no !== "object" || fundo > 6) return null;
  const tipos = ([] as unknown[]).concat(no["@type"] ?? []).map(String);
  if (tipos.some((t) => t === "Product" || t === "ProductGroup")) return no;
  for (const filho of Array.isArray(no) ? no : [no["@graph"], no.mainEntity]) {
    const achado = acharProduto(filho, fundo + 1);
    if (achado) return achado;
  }
  return null;
};

/** Qualquer outra página: dados estruturados (schema.org) ou as etiquetas de partilha. */
const dePagina = async (u: URL): Promise<Produto | null> => {
  const r = await ler(u, "text/html");
  if (!r) return null;
  const meta = (nome: string) => {
    const etiqueta = r.texto.match(new RegExp(`<meta[^>]+(?:property|name)=["']${nome}["'][^>]*>`, "i"))?.[0];
    return etiqueta?.match(/content=(["'])([\s\S]*?)\1/i)?.[2] ?? "";
  };
  let p: any = null;
  for (const bloco of r.texto.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      p = acharProduto(JSON.parse(bloco[1]));
    } catch { /* bloco estragado */ }
    if (p) break;
  }
  const oferta = ([] as any[]).concat(p?.offers ?? p?.hasVariant?.[0]?.offers ?? [])[0];
  const titulo = limpar(p?.name || meta("og:title"));
  const valor = Number(oferta?.price ?? oferta?.lowPrice ?? meta("product:price:amount") ?? 0);
  const moeda = String(oferta?.priceCurrency ?? meta("product:price:currency") ?? "").toUpperCase();
  if (titulo.length < 3 || (!p && !(valor > 0))) return null;
  const dolares = valor > 0 && moeda === "USD";
  return {
    link: r.url.href.slice(0, 1000),
    loja: r.url.hostname.replace(/^www\./, ""),
    titulo: titulo.slice(0, 300),
    imagem: foto(p?.image ?? meta("og:image"), r.url),
    preco_usd: dolares ? valor : null,
    opcoes: [],
    disponivel: oferta?.availability ? !/OutOfStock|SoldOut/i.test(String(oferta.availability)) : null,
    aviso: dolares ? null : valor > 0 && moeda ? avisoMoeda(moeda) : "Não vi o preço nesta página. Escreve o valor em dólares.",
  };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ erro: "Pedido não aceite." }, 405);
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  const { data: sessao } = token ? await bd.auth.getUser(token) : { data: { user: null } };
  if (!sessao.user) return responder({ erro: "Entra na tua conta para procurar." }, 401);
  try {
    const { link } = await req.json();
    // Aplicações como a da Amazon partilham «nome do produto + link»: fica só o link.
    const texto = String(link ?? "").slice(0, 2000);
    const achado = texto.match(/https?:\/\/\S+/i)?.[0] ?? texto.trim();
    if (!achado || /\s/.test(achado)) throw new Aviso("Cola o link do produto.");
    const u = urlSegura(achado);

    const { data: config } = await bd.from("importa_config").select("cache_horas").eq("id", 1).single();
    if (eAmazon(u.hostname)) return responder({ produto: await deAmazon(u, sessao.user.id, config?.cache_horas ?? 12) });
    if (eAli(u.hostname)) return responder({ produto: await deAli(u, sessao.user.id, config?.cache_horas ?? 12) });

    const chave = `pagina:${u.href.slice(0, 900)}`;
    const guardado = await emCache(chave, config?.cache_horas ?? 12);
    if (guardado) return responder({ produto: guardado });
    const { count } = await bd.from("importa_consultas").select("id", { count: "exact", head: true })
      .eq("user_id", sessao.user.id).gt("criada_em", new Date(Date.now() - 24 * 3600_000).toISOString());
    if ((count ?? 0) >= 40) throw new Aviso("Muitas procuras hoje. Tenta amanhã.");

    const produto = (await deShopify(u)) ?? (await dePagina(u));
    await bd.from("importa_consultas").insert({ user_id: sessao.user.id, chave, dados: produto });
    return responder({ produto: produto ?? vazio(u, "Este site não deixa ler o produto. Escreve o nome e o preço e junta uma captura do ecrã.") });
  } catch (e) {
    if (e instanceof Aviso) return responder({ erro: e.message }, 422);
    console.error(e);
    return responder({ erro: "Não foi possível procurar. Tenta outra vez." }, 500);
  }
});
