// SÓ PARA A BASE DE DADOS DE TESTE. Cria uma conta com número de telemóvel SEM código por SMS,
// ou seja, o número NÃO é confirmado. Não usar no site verdadeiro.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGEM = "https://teste.zangushopping.com";
const cors = {
  "Access-Control-Allow-Origin": ORIGEM,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  if (!url.includes("yezgexdtbfbriytqujsr")) return responder(403, { erro: "Disponível só no site de teste." });
  if (req.method !== "POST" || req.headers.get("origin") !== ORIGEM) return responder(403, { erro: "Pedido não aceite." });

  const dados = await req.json().catch(() => null);
  const telefone = String(dados?.telefone ?? "");
  const senha = String(dados?.senha ?? "");
  const nome = String(dados?.nome ?? "").trim().slice(0, 80);
  if (!/^9\d{8}$/.test(telefone)) return responder(400, { erro: "Número inválido." });
  if (senha.length < 6 || senha.length > 72) return responder(400, { erro: "A palavra-passe deve ter entre 6 e 72 caracteres." });
  if (nome.length < 2) return responder(400, { erro: "Escreve o teu nome." });

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Travão simples contra abusos: no máximo 20 contas por hora.
  const haUmaHora = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true })
    .not("phone", "is", null).gte("created_at", haUmaHora);
  if ((count ?? 0) >= 20) return responder(429, { erro: "Muitas contas seguidas. Tenta mais tarde." });

  const numero = `+244${telefone}`;
  const { data, error } = await admin.auth.admin.createUser({
    email: `244${telefone}@tel.zangushopping.com`,
    password: senha,
    email_confirm: true,
    user_metadata: { full_name: nome, phone: numero },
  });
  if (error) {
    const repetido = error.code === "email_exists" || /already/i.test(error.message);
    return responder(repetido ? 409 : 400, {
      erro: repetido ? "Este número já tem conta. Carrega em Entrar." : "Não foi possível criar a conta.",
    });
  }
  await admin.from("profiles").update({ phone: numero }).eq("id", data.user.id);
  return responder(200, { ok: true });
});
