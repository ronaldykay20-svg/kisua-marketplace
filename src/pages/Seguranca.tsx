import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, ChevronRight, Eye, EyeOff, Flag, KeyRound, Loader2, LogOut, Mail, Phone, Shield } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { contacto, eContaTelefone } from "@/lib/telefone";
import { Conta } from "@/components/conta/Conta";

const campo = "w-full h-12 px-3 rounded-[12px] border border-[#E5DACB] bg-white text-[16px] md:text-[14px] text-[#2B1A10] focus:outline-none focus:border-[#F97316]";

const Seguranca = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [aberta, setAberta] = useState(false);
  const [nova, setNova] = useState("");
  const [outra, setOutra] = useState("");
  const [ver, setVer] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const telefone = eContaTelefone(user?.email);

  const regras = [
    { ok: nova.length >= 8, texto: "Pelo menos 8 caracteres" },
    { ok: /[a-zA-Z]/.test(nova) && /\d/.test(nova), texto: "Letras e números" },
    { ok: !!nova && nova === outra, texto: "As duas iguais" },
  ];

  const mudar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regras.some((r) => !r.ok)) return;
    setOcupado(true);
    const { error } = await supabase.auth.updateUser({ password: nova });
    setOcupado(false);
    if (error) { toast.error(/different/i.test(error.message) ? "A nova tem de ser diferente da actual." : "Não deu para mudar. Volta a entrar e tenta de novo."); return; }
    toast.success("Palavra-passe mudada.");
    setAberta(false); setNova(""); setOutra("");
  };

  const sairDeTodos = async () => {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) { toast.error("Não deu para terminar as sessões."); return; }
    toast.success("Sessões terminadas em todos os aparelhos.");
    navigate("/auth");
  };

  const linha = "w-full flex items-center gap-3 px-3.5 min-h-[60px] text-left";
  const Marca = ({ children }: { children: React.ReactNode }) => <span className="w-10 h-10 flex-shrink-0 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]">{children}</span>;

  return (
    <Conta titulo="Segurança" subtitulo="A tua conta e quem entra nela." convite={{ Icone: Shield, texto: "Entra para gerires a segurança da conta." }}>
      <div className="rounded-[14px] border border-[#EFE7DC] bg-white divide-y divide-[#F0E8DD]">
        <div className={linha}>
          <Marca>{telefone ? <Phone className="w-5 h-5" /> : <Mail className="w-5 h-5" />}</Marca>
          <span className="flex-1 min-w-0">
            <span className="block text-[12px] text-gray-500">Entras com {telefone ? "o telemóvel" : "o email"}</span>
            <span className="block text-[14px] font-extrabold text-[#2B1A10] truncate">{contacto(user?.email)}</span>
          </span>
          <CheckCircle2 className="w-5 h-5 text-[#158A4A]" />
        </div>
        <button onClick={() => setAberta(!aberta)} aria-expanded={aberta} className={linha}>
          <Marca><KeyRound className="w-5 h-5" /></Marca>
          <span className="flex-1 text-[14px] font-extrabold text-[#2B1A10]">Mudar palavra-passe</span>
          <ChevronRight className={`w-4 h-4 text-[#0053E2] transition-transform ${aberta ? "rotate-90" : ""}`} />
        </button>
        {aberta && (
          <form onSubmit={mudar} className="p-3.5 space-y-2.5">
            <div className="relative">
              <input type={ver ? "text" : "password"} value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nova palavra-passe" aria-label="Nova palavra-passe" autoComplete="new-password" className={`${campo} pr-12`} />
              <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder" : "Mostrar"} className="absolute right-0 top-0 w-12 h-12 flex items-center justify-center text-[#8a6a4a]">
                {ver ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <input type={ver ? "text" : "password"} value={outra} onChange={(e) => setOutra(e.target.value)} placeholder="Repete a nova" aria-label="Repete a nova palavra-passe" autoComplete="new-password" className={campo} />
            <ul className="space-y-1">
              {regras.map((r) => <li key={r.texto} className={`flex items-center gap-1.5 text-[12.5px] ${r.ok ? "text-[#0F5C34] font-bold" : "text-gray-500"}`}><CheckCircle2 className={`w-3.5 h-3.5 ${r.ok ? "" : "opacity-30"}`} />{r.texto}</li>)}
            </ul>
            <button type="submit" disabled={ocupado || regras.some((r) => !r.ok)} className="w-full h-11 rounded-full bg-[#F97316] text-white text-[14px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-50">
              {ocupado && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
            </button>
          </form>
        )}
        <button onClick={sairDeTodos} className={linha}>
          <Marca><LogOut className="w-5 h-5" /></Marca>
          <span className="flex-1"><span className="block text-[14px] font-extrabold text-[#2B1A10]">Sair de todos os aparelhos</span><span className="block text-[12px] text-gray-500">Se perdeste o telemóvel ou entraste num computador alheio.</span></span>
        </button>
        <Link to="/reportar-problema?tipo=conta" className={linha}>
          <Marca><Flag className="w-5 h-5" /></Marca>
          <span className="flex-1"><span className="block text-[14px] font-extrabold text-[#2B1A10]">Algo estranho na conta?</span><span className="block text-[12px] text-gray-500">Avisa a equipa.</span></span>
          <ChevronRight className="w-4 h-4 text-[#0053E2]" />
        </Link>
      </div>
      <p className="mt-3 text-[12.5px] text-gray-500">O Zangu nunca te pede a palavra-passe por telefone ou WhatsApp.</p>
    </Conta>
  );
};

export default Seguranca;
