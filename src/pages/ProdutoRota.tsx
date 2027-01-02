import { Loader2 } from "lucide-react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { paginaLazy } from "@/lib/paginaLazy";
import { supabase } from "@/integrations/supabase/client";

const ProductDetail = paginaLazy(() => import("./ProductDetail"));
const EbookDetalhe = paginaLazy(() => import("./EbookDetalhe"));

const espera = <div className="flex min-h-[70vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

// Um e-book tem a sua própria página; o resto abre a página de produto normal.
const ProdutoRota = () => {
  const { id = "" } = useParams();
  const digital = useQuery({
    queryKey: ["e_digital", id],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const r = await (supabase as any).from("products").select("is_digital").eq("id", id).maybeSingle();
      return !!r.data?.is_digital;
    },
  });
  if (digital.isLoading) return espera;
  return <Suspense fallback={espera}>{digital.data ? <EbookDetalhe /> : <ProductDetail />}</Suspense>;
};

export default ProdutoRota;
