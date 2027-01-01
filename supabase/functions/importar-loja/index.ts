// Só no projecto de teste. Devolve os produtos de outra loja a um administrador.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { Aviso, lerLinhas, lerLoja, lerMembros } from "./ler.ts";

const ORIGEM = "https://teste.zangushopping.com";
const cors = {
  "Access-Control-Allow-Origin": ORIGEM,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const eAdmin = async (req: Request) => {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return false;
  const { data } = await admin.auth.getUser(token);
  if (!data.user) return false;
  const { data: cargo } = await admin.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
  return !!cargo;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ erro: "Pedido não aceite." }, 405);
  if (!(await eAdmin(req))) return responder({ erro: "Só o administrador pode importar lojas." }, 403);
  try {
    const { links, plataforma, pagina, linha, linhas, membros } = await req.json();
    const lista = String(links ?? "").split(/[\s,]+/).filter(Boolean);
    if (Array.isArray(membros)) return responder(await lerMembros(lista[0] ?? "", membros.map(String)));
    if (linhas) return responder({ loja: await lerLinhas(lista[0] ?? "") });
    return responder({ lote: await lerLoja(lista, { plataforma, pagina, linha }) });
  } catch (e) {
    if (e instanceof Aviso) return responder({ erro: e.message }, 422);
    console.error(e);
    return responder({ erro: "Não foi possível ler a loja. Tenta outra vez." }, 500);
  }
});
