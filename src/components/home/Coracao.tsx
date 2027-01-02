import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// Coração dos cartões. Usa uma só consulta partilhada, por mais cartões que
// haja no ecrã.
const Coracao = ({ id, titulo, className = "", creme = false }: { id: string; titulo: string; className?: string; creme?: boolean }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const chave = ["favoritos_ids", user?.id];
  const { data: ids = [] } = useQuery({
    queryKey: chave,
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("favorites").select("product_id").eq("user_id", user!.id);
      return (data || []).map((f: any) => f.product_id as string);
    },
  });
  const sim = ids.includes(id);
  const [toquei, setToquei] = useState(false); // só anima depois de um toque

  const alternar = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) { navigate("/auth"); return; }
    setToquei(true);
    qc.setQueryData<string[]>(chave, (v = []) => (sim ? v.filter((x) => x !== id) : [...v, id]));
    const { error } = sim
      ? await supabase.from("favorites").delete().eq("user_id", user.id).eq("product_id", id)
      : await supabase.from("favorites").insert({ user_id: user.id, product_id: id });
    if (error) qc.invalidateQueries({ queryKey: chave });
  };

  return (
    <button onClick={alternar} aria-pressed={sim} aria-label={`${sim ? "Tirar" : "Guardar"} ${titulo} ${sim ? "dos" : "nos"} favoritos`}
      className={`absolute rounded-full flex items-center justify-center active:scale-90 transition-transform ${creme ? "w-9 h-9" : "w-8 h-8 bg-white shadow-md"} ${creme && sim ? "bg-[#fbf1e6] shadow-md" : ""} ${className}`}>
      {/* Nas ofertas usa o botão creme desenhado; guardado fica com o coração cheio. */}
      {creme && !sim
        ? <img src="/promo/coracao.webp" alt="" draggable={false} className="w-full h-full object-contain" />
        : <Heart key={String(sim)} className={`w-[17px] h-[17px] ${toquei && sim ? "zg-pop" : ""}`} style={sim ? { fill: "#E62E3C", color: "#E62E3C" } : { color: "#1a1a1a" }} />}
    </button>
  );
};

export default Coracao;
