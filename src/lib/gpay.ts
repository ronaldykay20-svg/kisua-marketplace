import { supabase } from "@/integrations/supabase/client";

// G-Pay Go: tudo passa pelo servidor. A G-Pay não tem modo de teste.
export async function pedirGpay<T = any>(caminho: "gpay" | "gpay/chaves", corpo?: Record<string, unknown>, method: "GET" | "POST" = "POST"): Promise<T> {
  const { data, error } = await supabase.functions.invoke(caminho, { method, body: corpo });
  if (error) {
    const resposta = await (error as any).context?.json?.().catch(() => null);
    throw new Error(resposta?.error || "Não foi possível falar com o servidor.");
  }
  return data as T;
}
