import { useRef, useState } from "react";
import { Building2, ShieldCheck, UsersRound, Camera, ImageIcon, Trash2, Star, Banknote } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import AdminConfirmDialog from "./AdminConfirmDialog";
import Acao from "./Acao";

interface Props {
  company: any;
  onMembers: () => void;
  onVerify: () => void;
  onFeature: () => void;
  onToggleCod: () => void;
  queryClient: any;
}

const AdminCompanyCard = ({ company: c, onMembers, onVerify, onFeature, onToggleCod, queryClient }: Props) => {
  const logoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const [showDelete, setShowDelete] = useState(false);

  const deleteCompany = async () => {
    const { error } = await supabase.from("companies").update({ is_active: false } as any).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    queryClient.invalidateQueries({ queryKey: ["admin_companies"] });
    toast.success("Empresa eliminada.");
  };

  const uploadPhoto = async (file: File, field: "logo_url" | "banner_url") => {
    const ext = file.name.split(".").pop();
    const path = `companies/${c.id}/${field === "logo_url" ? "logo" : "banner"}_${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("sellers").upload(path, file, { upsert: true });
    if (upErr) { toast.error(upErr.message); return; }
    const { data: { publicUrl } } = supabase.storage.from("sellers").getPublicUrl(path);
    const { error } = await supabase.from("companies").update({ [field]: publicUrl }).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    queryClient.invalidateQueries({ queryKey: ["admin_companies"] });
    toast.success(field === "logo_url" ? "Foto de perfil atualizada" : "Foto de capa atualizada");
  };

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      {/* Banner */}
      <div className="relative h-20 bg-muted overflow-hidden group cursor-pointer" onClick={() => bannerRef.current?.click()}>
        {c.banner_url ? (
          <img src={c.banner_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ImageIcon className="w-6 h-6 text-muted-foreground" />
          </div>
        )}
        <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/30 flex items-center justify-center transition">
          <Camera className="w-5 h-5 text-primary-foreground opacity-0 group-hover:opacity-100 transition" />
        </div>
        <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) uploadPhoto(f, "banner_url"); }} />
      </div>

      <div className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Logo */}
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden relative group cursor-pointer -mt-6 border-2 border-card" onClick={() => logoRef.current?.click()}>
              {c.logo_url ? (
                <img src={c.logo_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <Building2 className="w-4 h-4 text-primary" />
              )}
              <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/30 flex items-center justify-center rounded-full transition">
                <Camera className="w-3 h-3 text-primary-foreground opacity-0 group-hover:opacity-100 transition" />
              </div>
              <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) uploadPhoto(f, "logo_url"); }} />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground flex items-center gap-1">
                {c.name} {c.is_verified && <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />}
              </p>
              <p className="text-[10px] text-muted-foreground">/{c.slug}</p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2.5 border-t border-border">
          <Acao icon={UsersRound} texto="Membros" onClick={onMembers} />
          <Acao icon={ShieldCheck} texto={c.is_verified ? "Verificada" : "Verificar"} ligado={!!c.is_verified} onClick={onVerify} />
          <Acao icon={Star} texto={c.is_featured ? "Em destaque" : "Destacar"} ligado={!!c.is_featured} onClick={onFeature} />
          <Acao icon={Banknote} texto={c.cod_enabled ? "Paga na entrega" : "Sem pagar na entrega"} ligado={!!c.cod_enabled} onClick={onToggleCod} />
          <Acao icon={Trash2} texto="Eliminar" perigo onClick={() => setShowDelete(true)} />
        </div>
      </div>

      <AdminConfirmDialog
        open={showDelete}
        onOpenChange={setShowDelete}
        title="Eliminar empresa"
        description="A empresa deixa de aparecer na plataforma. Os produtos e histórico associados são mantidos, mas ficam ocultos."
        confirmText={c.name}
        confirmLabel="nome da empresa"
        actionLabel="Eliminar empresa"
        onConfirm={deleteCompany}
      />
    </div>
  );
};

export default AdminCompanyCard;
