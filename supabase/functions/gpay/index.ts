// G-Pay Go — só publicada na base de teste. A G-Pay não tem modo de teste:
// os pagamentos são a sério, por isso, enquanto se testa, só o administrador os inicia.
//   POST /gpay          { metodo, telefone, order_id } ou { metodo, telefone, valor } (teste do Adm)
//   POST /gpay/aviso    (G-Pay) mudança de estado, com o cabeçalho webhook-secret-key
//   GET|POST /gpay/chaves  (administrador) janela do painel onde se colam as chaves
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const API = "https://paypay-gateway.gpaygo.com/api/pay";
const SITE = "https://teste.zangushopping.com";
const MAXIMO_TESTE = 1000; // Kz, no pagamento de teste sem pedido
const BASE = Deno.env.get("SUPABASE_URL")!;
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

async function lerChaves() {
  const { data } = await db.from("gpay_chaves").select("api_key, webhook_secret").eq("id", 1).maybeSingle();
  return data as { api_key: string; webhook_secret: string | null } | null;
}

async function quemAdmin(req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) throw new Falha("Inicia sessão primeiro.", 401);
  const { data: admin } = await db.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").limit(1);
  if (!admin?.length) throw new Falha("Enquanto a G-Pay está em teste, só o administrador a pode usar.", 403);
  return user;
}

function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const colunas = "id, user_id, seller_id, total, order_number, status, payment_method, payment_verified, shipping_name";
const agora = () => new Date().toISOString();

const novoId = () => {
  const acaso = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => (b % 36).toString(36)).join("");
  return `ZG${Date.now().toString(36)}${acaso}`.toUpperCase();
};

async function pagar(req: Request) {
  const user = await quemAdmin(req);
  const corpo = await req.json().catch(() => ({}));
  const metodo = String(corpo.metodo ?? "");
  if (metodo !== "multicaixa" && metodo !== "reference") throw new Falha("Escolhe Multicaixa Express ou referência.");
  const telefone = String(corpo.telefone ?? "").replace(/\D/g, "").slice(-9);
  if (!/^9\d{8}$/.test(telefone)) throw new Falha("Escreve o número de telemóvel com 9 dígitos.");

  // Com pedido, o valor vem sempre da base, nunca do browser
  let pedido: any = null;
  let valor: number;
  if (corpo.order_id) {
    const { data } = await db.from("orders").select(colunas).eq("id", String(corpo.order_id)).maybeSingle();
    pedido = data;
    if (!pedido || pedido.user_id !== user.id) throw new Falha("Pedido não encontrado.", 404);
    if (pedido.payment_verified) throw new Falha("Este pedido já está pago.");
    if (pedido.status === "cancelled") throw new Falha("Este pedido foi cancelado.");
    if (pedido.payment_method !== "gpay") throw new Falha("Este pedido usa outra forma de pagamento.");
    valor = Math.ceil(Number(pedido.total));
  } else {
    valor = Math.round(Number(corpo.valor));
    if (!(valor >= 1 && valor <= MAXIMO_TESTE)) throw new Falha(`No teste, o valor vai até ${MAXIMO_TESTE} Kz.`);
  }
  if (!(valor > 0)) throw new Falha("Não há valor a pagar.");

  const chaves = await lerChaves();
  if (!chaves) throw new Falha("Falta colar a chave da G-Pay em Gestão → G-Pay.", 503);

  // Evita cobrar duas vezes por um toque repetido
  let anterior = db.from("gpay_pagamentos").select("transaction_id").eq("user_id", user.id).eq("estado", "pendente")
    .eq("metodo", metodo).eq("valor", valor).eq("telefone", telefone)
    .gt("created_at", new Date(Date.now() - 120_000).toISOString());
  anterior = pedido ? anterior.eq("order_id", pedido.id) : anterior.is("order_id", null);
  const { data: repetido } = await anterior.limit(1);
  if (repetido?.length) return json({ ref: repetido[0].transaction_id, repetido: true });

  const transaction_id = novoId();
  const { error } = await db.from("gpay_pagamentos")
    .insert({ transaction_id, order_id: pedido?.id ?? null, user_id: user.id, metodo, telefone, valor });
  if (error) { console.error("gpay insert", error.message); throw new Falha("Não foi possível registar o pagamento.", 500); }
  const marcar = (mudar: Record<string, unknown>) =>
    db.from("gpay_pagamentos").update({ ...mudar, updated_at: agora() }).eq("transaction_id", transaction_id);

  let r: Response;
  try {
    r = await fetch(API, {
      method: "POST",
      signal: AbortSignal.timeout(90_000),
      headers: { "Content-Type": "application/json", Accept: "application/json", "gpay-x-api": `Bearer ${chaves.api_key}` },
      body: JSON.stringify({
        amount: valor,
        redirect_url: `${SITE}/pagamento/gpay?ref=${transaction_id}`,
        customer: { name: String(pedido?.shipping_name || "Teste Zangu").slice(0, 80), phone: telefone },
        description: pedido ? `Pedido ${pedido.order_number || String(pedido.id).slice(0, 8)}` : "Teste Zangu",
        payment_method: metodo,
        transaction_type: "payment",
        transaction_id,
      }),
    });
  } catch (e) {
    // Sem resposta não se sabe se chegou: fica pendente e quem decide é o aviso
    console.error("gpay sem resposta", e instanceof Error ? e.message : e);
    await marcar({ motivo: "sem_resposta" });
    return json({ ref: transaction_id });
  }

  const texto = await r.text();
  let resposta: any = null;
  try { resposta = JSON.parse(texto); } catch { /* resposta sem JSON */ }
  const estado = resposta?.data?.responseStatus;
  if (!r.ok || resposta?.success === false || estado?.successful === false) {
    console.error("gpay recusou", r.status, texto.slice(0, 500));
    const motivo = String(estado?.sourceDetails?.message && estado.sourceDetails.message !== "OK" ? estado.sourceDetails.message : estado?.message || resposta?.message || `erro ${r.status}`).slice(0, 300);
    // Num erro interno não se repete sem confirmar: fica pendente
    await marcar(r.status >= 500 ? { motivo } : { estado: "falhado", motivo });
    if (r.status === 401 || r.status === 403) throw new Falha("A G-Pay não aceitou a chave.", 502);
    return json({ ref: transaction_id });
  }

  const ref = estado?.reference;
  await marcar({
    gpay_id: String(resposta?.data?.id ?? ""),
    motivo: String(estado?.message ?? "").slice(0, 300) || null,
    entidade: ref?.entity ? String(ref.entity) : null,
    referencia: ref?.referenceNumber ? String(ref.referenceNumber) : null,
    validade: ref?.dueDate ? String(ref.dueDate) : null,
  });
  return json({ ref: transaction_id });
}

async function avisarPago(pedido: any) {
  const numero = pedido.order_number || String(pedido.id).slice(0, 8);
  const valor = `${Number(pedido.total).toLocaleString("pt-PT")} Kz`;
  const avisos: any[] = [{ user_id: pedido.user_id, type: "order", title: "Pagamento confirmado", message: `Recebemos o pagamento do pedido ${numero} (${valor}).`, link_url: `/pedido/${pedido.id}`, is_read: false }];
  if (pedido.seller_id) {
    const { data: v } = await db.from("sellers").select("user_id").eq("id", pedido.seller_id).maybeSingle();
    if (v?.user_id) avisos.push({ user_id: v.user_id, type: "order", title: "Novo pedido pago", message: `Pedido ${numero} no valor de ${valor}, já pago.`, link_url: "/central-pedidos", is_read: false });
  }
  const { error } = await db.from("notifications").insert(avisos);
  if (error) console.error("gpay avisos", error.message);
}

// A G-Pay avisa aqui. Só vale com a secret key do webhook registado no painel deles.
async function aviso(req: Request) {
  const chaves = await lerChaves();
  const recebida = req.headers.get("webhook-secret-key") ?? "";
  if (!chaves?.webhook_secret || !recebida || !iguais(recebida, chaves.webhook_secret)) return json({ erro: "não autorizado" }, 401);
  const p = await req.json().catch(() => null);
  if (p?.event !== "transaction.updated") return json({ ok: true });

  const d = p.data ?? {};
  const { data: linha } = await db.from("gpay_pagamentos").select("*").eq("transaction_id", String(d.transaction_id ?? "")).maybeSingle();
  if (!linha) return json({ ok: true, aviso: "pagamento desconhecido" });
  if (linha.estado === "pago") return json({ ok: true });

  const situacao = String(d.status ?? "").toLowerCase();
  const pagoKz = Number(d.gross_amount ?? d.original_amount ?? 0);
  if (situacao === "failed") {
    await db.from("gpay_pagamentos").update({ estado: "falhado", motivo: "Pagamento não concluído.", updated_at: agora() }).eq("id", linha.id);
    return json({ ok: true });
  }
  if (situacao !== "success") return json({ ok: true });
  if (!(pagoKz >= Number(linha.valor) - 0.01)) {
    await db.from("gpay_pagamentos").update({ motivo: "valor_diferente", updated_at: agora() }).eq("id", linha.id);
    return json({ ok: true });
  }

  let motivo: string | null = null;
  if (linha.order_id) {
    const { data: pago, error } = await db.from("orders").update({ payment_verified: true, payment_reviewed_at: agora(), updated_at: agora() })
      .eq("id", linha.order_id).eq("payment_verified", false).neq("status", "cancelled").select(colunas).maybeSingle();
    if (error) { console.error("gpay pedido", error.message); return json({ erro: "tentar de novo" }, 500); }
    if (pago) await avisarPago(pago);
    else motivo = "pedido_ja_pago_ou_cancelado";
  }
  await db.from("gpay_pagamentos").update({ estado: "pago", motivo, taxa: Number(d.fee_amount ?? 0), updated_at: agora() }).eq("id", linha.id);
  return json({ ok: true });
}

// Janela do painel: só o administrador guarda as chaves, e nunca são devolvidas
async function chaves(req: Request) {
  await quemAdmin(req);
  const actuais = await lerChaves();
  if (req.method === "GET") return json({ chave: !!actuais, aviso: !!actuais?.webhook_secret });
  if (req.method !== "POST") throw new Falha("Método não permitido.", 405);

  const corpo = await req.json().catch(() => ({}));
  const apiKey = String(corpo.api_key ?? "").trim().replace(/^Bearer\s+/i, "");
  const secreta = String(corpo.webhook_secret ?? "").trim();
  if (apiKey && !/^[A-Za-z0-9._-]{20,3000}$/.test(apiKey)) throw new Falha("Copia a chave da API outra vez, inteira e sem espaços.");
  if (secreta && !/^\S{6,500}$/.test(secreta)) throw new Falha("Copia a secret key do webhook outra vez, sem espaços.");
  if (!apiKey && !secreta) throw new Falha("Cola pelo menos uma das chaves.");
  if (!apiKey && !actuais) throw new Falha("Guarda primeiro a chave da API.");

  if (apiKey) {
    // Pedido vazio: não cria pagamento nenhum, só mostra se a chave é recusada
    const r = await fetch(API, {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
      headers: { "Content-Type": "application/json", "gpay-x-api": `Bearer ${apiKey}` },
      body: "{}",
    }).catch(() => null);
    if (r && (r.status === 401 || r.status === 403)) throw new Falha("A G-Pay não aceitou esta chave.");
  }
  const { error } = await db.from("gpay_chaves").upsert({
    id: 1, api_key: apiKey || actuais!.api_key, webhook_secret: secreta || actuais?.webhook_secret || null, updated_at: agora(),
  });
  if (error) { console.error("gpay chaves", error.message); throw new Falha("Não foi possível guardar.", 500); }
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  try {
    if (url.pathname.endsWith("/chaves")) return await chaves(req);
    if (req.method !== "POST") return json({ erro: "método não permitido" }, 405);
    if (url.pathname.endsWith("/aviso")) return await aviso(req);
    return await pagar(req);
  } catch (e) {
    if (e instanceof Falha) return json({ error: e.message }, e.status);
    console.error("gpay", e instanceof Error ? e.message : e);
    return json({ error: "Algo correu mal no pagamento." }, 500);
  }
});
