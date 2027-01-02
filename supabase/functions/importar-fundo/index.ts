// Só no projecto de teste. Leitura de lojas em segundo plano (ver «servico.ts»).
// «nucleo.js» é gerado a partir de «entrada.ts».
import { createClient } from "jsr:@supabase/supabase-js@2";
import { servico } from "./nucleo.js";

const base = Deno.env.get("SUPABASE_URL")!;
const db = createClient(base, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve(servico(db, base));
