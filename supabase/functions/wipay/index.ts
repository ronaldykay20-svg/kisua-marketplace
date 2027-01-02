// WiPay em MODO SIMULADO — só publicada na base de teste.
//   POST /wipay               (cliente com sessão) { order_id } → { url } da página de pagamento
//   POST /wipay/confirmacao   (WiPay) resultado assinado do pagamento
// As chaves (WIPAY_CLIENT_ID e WIPAY_CLIENT_SECRET) ficam só nos segredos do Supabase.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const API = "https://api.wipay.ao/v1";
const SITE = "https://teste.zangushopping.com";
const BASE = Deno.env.get("SUPABASE_URL")!;
const CLIENTE = Deno.env.get("WIPAY_CLIENT_ID")?.trim() ?? "";
const SEGREDO = Deno.env.get("WIPAY_CLIENT_SECRET")?.trim() ?? "";
const db = createClient(BASE, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { ...cors, "Content-Type": "application/json" } });

class Falha extends Error {
  constructor(mensagem: string, public status = 400) { super(mensagem); }
}

async function pedirToken(scope: "payment" | "signature") {
  if (!CLIENTE || !SEGREDO) throw new Falha("Faltam as chaves da WiPay no Supabase.", 503);
  const r = await fetch(`${API}/credentials/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials", client_id: CLIENTE, client_secret: SEGREDO, scope }),
  });
  if (!r.ok) {
    console.error("wipay token", scope, r.status, (await r.text()).slice(0, 300));
    throw new Falha("A WiPay não aceitou as chaves. Confirma o Client ID e o Client secret.", 502);
  }
  const j = await r.json();
  return { token: String(j.access_token), segundos: Number(j.expires_in ?? 3600) };
}

async function novaChaveAssinatura() {
  const t = await pedirToken("signature");
  await db.from("wipay_segredos").insert({ tipo: "assinatura", valor: t.token, expira_em: new Date(Date.now() + t.segundos * 1000).toISOString() });
  return t.token;
}

// Guarda uma chave de assinatura antes de cada pagamento, para a conferir na resposta
async function garantirChaveAssinatura() {
  const { data } = await db.from("wipay_segredos").select("id").eq("tipo", "assinatura")
    .gt("expira_em", new Date(Date.now() + 3_600_000).toISOString()).limit(1);
  if (!data?.length) await novaChaveAssinatura();
}

async function hmacHex(chave: string, corpo: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, corpo);
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// O valor vem sempre do pedido guardado na base, nunca do browser
async function iniciar(pedido: any) {
  if (pedido.payment_verified) throw new Falha("Este pedido já está pago.");
  if (pedido.status === "cancelled") throw new Falha("Este pedido foi cancelado.");
  if (pedido.payment_method !== "wipay") throw new Falha("Este pedido usa outra forma de pagamento.");
  const valor = Math.round(Number(pedido.total) * 100) / 100;
  if (!(valor > 0)) throw new Falha("O pedido não tem valor a pagar.");

  await garantirChaveAssinatura();
  const { token } = await pedirToken("payment");
  const referencia = `${Date.now()}${Math.floor(Math.random() * 900 + 100)}`;
  const { error } = await db.from("wipay_pagamentos").insert({ referencia, order_id: pedido.id, user_id: pedido.user_id, valor });
  if (error) { console.error("wipay insert", error.message); throw new Falha("Não foi possível registar o pagamento.", 500); }

  const telefone = String(pedido.shipping_phone ?? "").replace(/\D/g, "").slice(-9);
  const r = await fetch(`${API}/hosts/payments`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      amount: valor.toFixed(2),
      currency: "aoa",
      reference_id: referencia,
      customer: /^9\d{8}$/.test(telefone) ? telefone : String(pedido.order_number ?? referencia),
      success_url: `${SITE}/pagamento/wipay?ref=${referencia}`,
      failure_url: `${SITE}/pagamento/wipay?ref=${referencia}&falhou=1`,
      callback_url: `${BASE}/functions/v1/wipay/confirmacao`,
    }),
  });
  const destino = r.headers.get("location");
  if (r.status !== 303 || !destino?.startsWith("https://")) {
    console.error("wipay payments", r.status, (await r.text()).slice(0, 300));
    await db.from("wipay_pagamentos").update({ estado: "recusado", motivo: `erro_${r.status}`, updated_at: new Date().toISOString() }).eq("referencia", referencia);
    throw new Falha("A WiPay não abriu o pagamento. Tenta de novo daqui a pouco.", 502);
  }
  return destino;
}

const colunas = "id, user_id, seller_id, total, order_number, status, payment_method, payment_verified, shipping_phone";

async function avisar(pedido: any) {
  const numero = pedido.order_number || String(pedido.id).slice(0, 8);
  const valor = `${Number(pedido.total).toLocaleString("pt-PT")} Kz`;
  const avisos: any[] = [{ user_id: pedido.user_id, type: "order", title: "Pagamento confirmado", message: `Recebemos o pagamento do pedido ${numero} (${valor}).`, link_url: `/pedido/${pedido.id}`, is_read: false }];
  if (pedido.seller_id) {
    const { data: v } = await db.from("sellers").select("user_id").eq("id", pedido.seller_id).maybeSingle();
    if (v?.user_id) avisos.push({ user_id: v.user_id, type: "order", title: "Novo pedido pago", message: `Pedido ${numero} no valor de ${valor}, já pago.`, link_url: "/central-pedidos", is_read: false });
  }
  const { error } = await db.from("notifications").insert(avisos);
  if (error) console.error("wipay avisos", error.message);
}

async function confirmar(req: Request) {
  const corpo = new Uint8Array(await req.arrayBuffer());
  const assinatura = (req.headers.get("signature") ?? "").trim().toLowerCase();
  if (!assinatura || corpo.length > 20_000) return json({ erro: "recusado" }, 401);
  let p: any;
  try { p = JSON.parse(new TextDecoder().decode(corpo)); } catch { return json({ erro: "corpo inválido" }, 400); }

  const { data: linha } = await db.from("wipay_pagamentos").select("*").eq("referencia", String(p?.reference_id ?? "")).maybeSingle();
  if (!linha) return json({ erro: "pagamento desconhecido" }, 404);

  const { data: chaves } = await db.from("wipay_segredos").select("valor").eq("tipo", "assinatura").order("id", { ascending: false }).limit(5);
  let valida = false;
  for (const c of chaves ?? []) if (iguais(await hmacHex(c.valor, corpo), assinatura)) { valida = true; break; }
  if (!valida) valida = iguais(await hmacHex(await novaChaveAssinatura(), corpo), assinatura);
  if (!valida) { console.error("wipay assinatura inválida", linha.referencia); return json({ erro: "assinatura inválida" }, 401); }

  if (linha.estado !== "pendente") return json({ ok: true });
  const certo = Math.abs(Number(p.amount) - Number(linha.valor)) < 0.01 && String(p.currency).toLowerCase() === "aoa";
  const aceite = p.status === "accepted" && certo;
  let motivo = p.status === "accepted" && !certo ? "valor_diferente" : String(p.status_reason ?? "");

  if (aceite && linha.order_id) {
    const agora = new Date().toISOString();
    const { data: pago, error } = await db.from("orders").update({ payment_verified: true, payment_reviewed_at: agora, updated_at: agora })
      .eq("id", linha.order_id).eq("payment_verified", false).neq("status", "cancelled").select(colunas).maybeSingle();
    if (error) { console.error("wipay pedido", error.message); return json({ erro: "tentar de novo" }, 500); }
    if (pago) await avisar(pago);
    else motivo = "pedido_ja_pago_ou_cancelado";
  }
  await db.from("wipay_pagamentos").update({
    estado: aceite ? "aceite" : "recusado", motivo, processador: String(p.processor ?? ""), wipay_id: String(p.id ?? ""), updated_at: new Date().toISOString(),
  }).eq("id", linha.id).eq("estado", "pendente");
  return json({ ok: true });
}

// Teste do servidor, só com uma chave temporária criada directamente na base
async function autoteste(url: URL) {
  const { data } = await db.from("wipay_segredos").select("id").eq("tipo", "autoteste")
    .eq("valor", url.searchParams.get("autoteste")!).gt("expira_em", new Date().toISOString()).limit(1);
  if (!data?.length) return json({ erro: "não autorizado" }, 401);
  const id = url.searchParams.get("pedido");
  if (!id) {
    await pedirToken("payment");
    return json({ chaves: true });
  }
  const { data: pedido } = await db.from("orders").select(colunas).eq("id", id).maybeSingle();
  if (!pedido) return json({ erro: "pedido não encontrado" }, 404);
  return new Response(null, { status: 302, headers: { Location: await iniciar(pedido) } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  try {
    if (req.method === "POST" && url.pathname.endsWith("/confirmacao")) return await confirmar(req);
    if (req.method === "GET" && url.searchParams.has("autoteste")) return await autoteste(url);
    if (req.method !== "POST") return json({ erro: "método não permitido" }, 405);

    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await db.auth.getUser(jwt);
    if (!user) throw new Falha("Inicia sessão para pagar.", 401);
    const { order_id } = await req.json().catch(() => ({}));
    const { data: pedido } = await db.from("orders").select(colunas).eq("id", String(order_id ?? "")).maybeSingle();
    if (!pedido || pedido.user_id !== user.id) throw new Falha("Pedido não encontrado.", 404);
    return json({ url: await iniciar(pedido) });
  } catch (e) {
    if (e instanceof Falha) return json({ error: e.message }, e.status);
    console.error("wipay", e instanceof Error ? e.message : e);
    return json({ error: "Algo correu mal no pagamento." }, 500);
  }
});
