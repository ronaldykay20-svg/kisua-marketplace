import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Bell, ChevronRight, Eraser, Globe, Loader2, MapPin, Settings, Shield, Trash2, Truck, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { soNumero } from "@/lib/telefone";
import { Conta } from "@/components/conta/Conta";

const campo = "w-full h-12 px-3 rounded-[6px] border border-[#E5DACB] bg-white text-[16px] md:text-[14px] text-[#2B1A10] focus:outline-none focus:border-[#F97316]";

const Linha = ({ Icone, nome, texto, para, onClick }: { Icone: LucideIcon; nome: string; texto: string; para?: string; onClick?: () => void }) => {
  const dentro = (
    <>
      <span className="w-10 h-10 flex-shrink-0 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-5 h-5" /></span>
      <span className="flex-1 min-w-0"><span className="block text-[14px] font-extrabold text-[#2B1A10]">{nome}</span><span className="block text-[12px] text-gray-500">{texto}</span></span>
      <ChevronRight className="w-4 h-4 text-[#0053E2]" />
    </>
  );
  const classe = "w-full flex items-center gap-3 px-3.5 min-h-[60px] text-left";
  return para ? <Link to={para} className={classe}>{dentro}</Link> : <button onClick={onClick} className={classe}>{dentro}</button>;
};

const Definicoes = () => {
  const navigate = useNavigate();
  const { user, userDisplayName } = useAuth();
  const { hasRole } = useUserRole();
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const gestao = hasRole("admin") || hasRole("moderator");

  const { data: perfil } = useQuery({
    queryKey: ["meu_perfil", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await (supabase as any).from("profiles").select("full_name,phone").eq("id", user!.id).maybeSingle();
      return data as { full_name: string | null; phone: string | null } | null;
    },
  });
  useEffect(() => {
    if (perfil === undefined) return;
    setNome(perfil?.full_name || userDisplayName);
    setTelefone(perfil?.phone || "");
  }, [perfil, userDisplayName]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nome.trim().length < 3) return void toast.error("Escreve o teu nome.");
    if (telefone && soNumero(telefone).length !== 9) return void toast.error("O telemóvel tem 9 algarismos.");
    setOcupado(true);
    const dados = { full_name: nome.trim(), phone: telefone ? soNumero(telefone) : null };
    const { data, error } = await (supabase as any).from("profiles").update(dados).eq("id", user!.id).select("id");
    const falhou = error || (!data?.length && (await (supabase as any).from("profiles").insert({ id: user!.id, ...dados })).error);
    if (!falhou) await supabase.auth.updateUser({ data: { full_name: dados.full_name } });
    setOcupado(false);
    if (falhou) { toast.error("Não deu para guardar. Tenta de novo."); return; }
    qc.invalidateQueries({ queryKey: ["meu_perfil"] });
    toast.success("Dados guardados.");
  };

  // Apaga só o que está neste aparelho: histórias vistas e a montra guardada.
  const limpar = () => {
    try { ["historias_vistas", "zangu_vitrine_1", "recent_viewed_products", "recent_search_queries", "recent_viewed_categories"].forEach((k) => localStorage.removeItem(k)); } catch { /* sem armazenamento */ }
    qc.clear();
    toast.success("Histórico deste aparelho apagado.");
    navigate("/");
  };

  return (
    <Conta titulo="Definições" subtitulo="Os teus dados e as preferências." convite={{ Icone: Settings, texto: "Entra para mudares os teus dados." }}>
      <form onSubmit={guardar} className="rounded-[6px] border border-[#EFE7DC] bg-white p-3.5 space-y-2.5">
        <p className="text-[15px] font-extrabold text-[#2B1A10]">Os meus dados</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="block"><span className="text-[12.5px] font-bold text-[#5b5047]">Nome</span>
            <input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" /></label>
          <label className="block"><span className="text-[12.5px] font-bold text-[#5b5047]">Telemóvel de contacto</span>
            <input className={campo} value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="923 000 000" inputMode="tel" autoComplete="tel" /></label>
        </div>
        <button type="submit" disabled={ocupado} className="w-full sm:w-auto h-11 px-8 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold flex items-center justify-center gap-2">
          {ocupado && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
        </button>
      </form>

      <div className="mt-3 rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD]">
        <Linha Icone={MapPin} nome="Endereços" texto="Onde entregamos" para="/enderecos" />
        <Linha Icone={Bell} nome="Notificações" texto="Os avisos dos teus pedidos" para="/notificacoes" />
        <Linha Icone={Shield} nome="Segurança" texto="Palavra-passe e sessões" para="/seguranca" />
        <Linha Icone={Eraser} nome="Apagar histórico deste aparelho" texto="Histórias vistas e vistos recentemente" onClick={limpar} />
        <div className="flex items-center gap-3 px-3.5 min-h-[60px]">
          <span className="w-10 h-10 rounded-full bg-[#F6F2EC] flex items-center justify-center text-[#8a6a4a]"><Globe className="w-5 h-5" /></span>
          <span className="flex-1"><span className="block text-[14px] font-extrabold text-[#2B1A10]">Idioma</span><span className="block text-[12px] text-gray-500">O Zangu está em português.</span></span>
        </div>
        <Linha Icone={Trash2} nome="Eliminar a minha conta" texto="Pede à equipa; confirmamos contigo antes" para="/reportar-problema?tipo=conta" />
      </div>

      {gestao && (
        <div className="mt-3 rounded-[6px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD]">
          <Linha Icone={Banknote} nome="Contas de pagamento" texto="Gestão" para="/admin/contas-pagamento" />
          <Linha Icone={Truck} nome="Pedidos completos" texto="Gestão" para="/admin/encomendas" />
          <Linha Icone={Banknote} nome="G-Pay" texto="Chaves e pagamento de teste (só Adm)" para="/admin/gpay" />
        </div>
      )}
    </Conta>
  );
};

export default Definicoes;
