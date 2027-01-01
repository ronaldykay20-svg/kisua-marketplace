import { createElement } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { linhaDoCarrinho, temOpcoes } from "@/lib/opcoes";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { ICONES } from "@/components/Carro";
import { trackEvent } from "@/lib/analytics";

export const useAddToCart = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async ({ productId, quantity, variantId }: { productId: string; quantity: number; variantId?: string }) => {
      // A sessão lida aqui, para valer também logo a seguir a confirmar o número
      const uid = user?.id ?? (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) throw new Error("Login necessário");

      // Com tamanhos ou cores, o botão rápido leva à página do produto para escolher
      if (!variantId && await temOpcoes(productId)) {
        throw Object.assign(new Error("Escolhe o tamanho ou a cor."), { escolher: productId });
      }

      const existing = await linhaDoCarrinho(uid, productId, variantId);

      if (existing) {
        const { error } = await supabase
          .from("cart_items")
          .update({ quantity: existing.quantity + quantity })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const payload: any = {
          user_id: uid,
          product_id: productId,
          quantity,
        };
        if (variantId) payload.variant_id = variantId;
        const { error } = await supabase.from("cart_items").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["cart_count"] });
      toast.success("Adicionado ao carrinho!", {
        icon: createElement("img", { src: ICONES.junto, alt: "", className: "h-6 w-auto max-w-none" }),
        classNames: { icon: "!w-7 !h-6 !mr-1" },
      });
      trackEvent("add_to_cart", { productId: variables.productId, metadata: { quantity: variables.quantity } });
    },
    onError: (err: any) => {
      if (err.escolher) {
        toast.info(err.message);
        navigate(`/produto/${err.escolher}`);
        return;
      }
      toast.error(err.message || "Erro ao adicionar ao carrinho");
    },
  });
};

export const useUpdateCartItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, quantity }: { id: string; quantity: number }) => {
      if (quantity <= 0) {
        const { error } = await supabase.from("cart_items").delete().eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("cart_items").update({ quantity }).eq("id", id);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });
};

export const useRemoveCartItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cart_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      toast.success("Removido do carrinho");
      trackEvent("remove_from_cart");
    },
  });
};

export const useClearCart = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("cart_items").delete().eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });
};
