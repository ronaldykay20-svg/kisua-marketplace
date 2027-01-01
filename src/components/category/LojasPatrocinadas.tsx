import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// Empresas e vendedores que o administrador patrocina (tabela `ads`). Só
// aparece quando há algum activo.
const useSponsoredEntities = () =>
  useQuery({
    queryKey: ["sponsored_entities_strip"],
    queryFn: async () => {
      const { data: adsData, error: adsError } = await (supabase as any)
        .from("ads")
        .select("type, ref_id, created_at")
        .in("type", ["empresa", "vendedor"])
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (adsError) throw adsError;

      const companyIds = [...new Set((adsData || []).filter((a: any) => a.type === "empresa").map((a: any) => a.ref_id).filter(Boolean))];
      const sellerIds  = [...new Set((adsData || []).filter((a: any) => a.type === "vendedor").map((a: any) => a.ref_id).filter(Boolean))];

      let companiesData: any[] = [];
      let sellersData: any[] = [];

      if (companyIds.length > 0) {
        const { data } = await (supabase as any)
          .from("companies")
          .select("*")
          .in("id", companyIds)
          .eq("is_active", true);
        companiesData = data || [];
      }
      if (sellerIds.length > 0) {
        const { data } = await (supabase as any)
          .from("sellers")
          .select("*")
          .in("id", sellerIds)
          .eq("is_active", true);
        sellersData = data || [];
      }

      const companyById: Record<string, any> = {};
      companiesData.forEach((c) => { companyById[c.id] = c; });
      const sellerById: Record<string, any> = {};
      sellersData.forEach((s) => { sellerById[s.id] = s; });

      const pickImage = (obj: any, keys: string[]) => {
        for (const k of keys) if (obj?.[k]) return obj[k];
        return null;
      };

      const seen = new Set<string>();
      const list: any[] = [];
      (adsData || []).forEach((a: any) => {
        const key = `${a.type}:${a.ref_id}`;
        if (seen.has(key)) return;
        if (a.type === "empresa" && companyById[a.ref_id]) {
          const c = companyById[a.ref_id];
          seen.add(key);
          list.push({
            kind: "empresa",
            id: c.id,
            name: c.name,
            image: pickImage(c, ["logo_url", "cover_url", "image_url", "avatar_url", "photo_url"]),
            description: c.description || null,
            verified: !!c.is_verified,
            link: `/empresa/${c.id}`,
          });
        } else if (a.type === "vendedor" && sellerById[a.ref_id]) {
          const s = sellerById[a.ref_id];
          seen.add(key);
          list.push({
            kind: "vendedor",
            id: s.id,
            name: s.name,
            image: pickImage(s, ["avatar_url", "logo_url", "image_url", "cover_url", "photo_url"]),
            description: s.description || null,
            verified: !!s.is_verified,
            link: `/vendedor/${s.id}`,
          });
        }
      });

      return list;
    },
  });

const LojasPatrocinadas = () => {
  const navigate = useNavigate();
  const { data: entidades } = useSponsoredEntities();
  if (!entidades?.length) return null;
  return (
    <div aria-label="Patrocinados" className="mt-3 flex gap-2.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0">
      {entidades.map((e: any) => (
        <button key={`${e.kind}-${e.id}`} onClick={() => navigate(e.link)} className="flex-shrink-0 w-[190px] flex items-center gap-2.5 p-2 rounded-[12px] border border-[#EDE3D6] bg-white text-left">
          <img src={e.image || "/placeholder.svg"} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
          <span className="min-w-0">
            <span className="flex items-center gap-1 text-[12.5px] font-extrabold text-[#2B1A10]"><span className="truncate">{e.name}</span>{e.verified && <BadgeCheck className="w-3.5 h-3.5 flex-shrink-0 text-[#0053E2]" />}</span>
            <span className="block text-[10.5px] text-gray-500">Patrocinado</span>
          </span>
        </button>
      ))}
    </div>
  );
};

export default LojasPatrocinadas;
