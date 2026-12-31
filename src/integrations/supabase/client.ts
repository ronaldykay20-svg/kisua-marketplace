import { createClient } from "@supabase/supabase-js";

// ============================================================
// SÓ NO RAMO "site-teste": base de dados de TESTE ("Zangu Teste").
// NUNCA juntar este ficheiro ao ramo principal (main) — o site real
// usa a conta da loja, que está comentada logo abaixo.
// ============================================================
const SUPABASE_URL = "https://yezgexdtbfbriytqujsr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_3p882QDcmQ922QftFGKc8w_Mh7mqM6V";

// CONTA DA LOJA (a real, usada no zangushopping.com)
// const SUPABASE_URL = "https://fgceqxnbktfavhijpvdl.supabase.co";
// const SUPABASE_ANON_KEY = "sb_publishable_qHQHL8vF3dEn4l3TxFzdUg_tI3cm6oC";

// ============================================================
// CONTA ANTIGA (guardar para referência)
// const SUPABASE_URL = "https://acpypesqcyjpmmsquvxj.supabase.co";
// const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFjcHlwZXNxY3lqcG1tc3F1dnhqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTU0NzksImV4cCI6MjA5MDczMTQ3OX0.20Nx9nSbOUDpNoO1eNwoPdamyv7PL-274cv-n_daItI";
// ============================================================

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  }
);
