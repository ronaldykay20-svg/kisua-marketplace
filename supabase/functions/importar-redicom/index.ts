// Só no projecto de teste. Lojas feitas no sistema Redicom (ex.: Kibabo).
// Só para administradores; a leitura está em ler.ts.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { Aviso, cors, responder, tratar } from "./ler.ts";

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
    return responder(await tratar(await req.json()));
  } catch (e) {
    if (e instanceof Aviso) return responder({ erro: e.message }, 422);
    console.error(e);
    return responder({ erro: "Não foi possível ler a loja. Tenta outra vez." }, 500);
  }
});
