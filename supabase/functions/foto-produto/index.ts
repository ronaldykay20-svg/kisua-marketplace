// Só no projecto de teste. Devolve a foto principal de um produto ao painel,
// para lhe tirar o fundo: há sites de fotos que não deixam o navegador lê-las.
// Só para administradores, e só o endereço que já está guardado no produto.
import { createClient } from "jsr:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAXIMO = 8 * 1024 * 1024;

const erro = (texto: string, status: number) =>
  new Response(JSON.stringify({ erro: texto }), { status, headers: { ...cors, "Content-Type": "application/json" } });

const eAdmin = async (req: Request) => {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return false;
  const { data } = await admin.auth.getUser(token);
  if (!data.user) return false;
  const { data: cargo } = await admin.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
  return !!cargo;
};

// Nada de endereços internos: só https para um domínio com nome.
const aceite = (texto: string) => {
  try {
    const u = new URL(texto);
    const h = u.hostname;
    return u.protocol === "https:" && h.includes(".") && !/^[\d.]+$/.test(h) && !h.includes(":") &&
      !/(^|\.)(localhost|local|internal)$/.test(h);
  } catch { return false; }
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return erro("Pedido não aceite.", 405);
  if (!(await eAdmin(req))) return erro("Só o administrador pode fazer isto.", 403);
  try {
    const { id } = await req.json();
    const { data: p } = await admin.from("products").select("image_url").eq("id", String(id || "")).maybeSingle();
    if (!p?.image_url || !aceite(p.image_url)) return erro("Este produto não tem uma foto que dê para ler.", 422);
    const r = await fetch(p.image_url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok || !(r.headers.get("content-type") || "").startsWith("image/")) return erro("O site da foto não a entregou.", 422);
    if (Number(r.headers.get("content-length") || 0) > MAXIMO) return erro("A foto é grande demais.", 422);
    const bytes = await r.arrayBuffer();
    if (bytes.byteLength > MAXIMO) return erro("A foto é grande demais.", 422);
    return new Response(bytes, { headers: { ...cors, "Content-Type": "application/octet-stream" } });
  } catch (e) {
    console.error(e);
    return erro("Não foi possível ler a foto.", 500);
  }
});
