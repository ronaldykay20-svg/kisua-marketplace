import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Cupao {
  id: string; code: string; title: string | null; discount_type: string; discount_value: number;
  scope: string; owner_id: string | null; min_purchase_amount: number | null; max_discount_amount: number | null; expires_at: string | null;
}

/** Os cupões que estão a valer agora. */
export const useCupoes = () =>
  useQuery({
    queryKey: ["cupoes_publicos"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("coupons")
        .select("id,code,title,discount_type,discount_value,scope,owner_id,min_purchase_amount,max_discount_amount,expires_at")
        .eq("is_active", true).order("discount_value", { ascending: false });
      if (error) throw error;
      return ((data || []) as Cupao[]).filter((c) => c.code && (!c.expires_at || new Date(c.expires_at) > new Date()));
    },
  });
