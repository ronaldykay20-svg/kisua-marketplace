import { useState } from "react";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { emailDoTelefone, soNumero } from "@/lib/telefone";

const estilo = { border: "1.5px solid #2B211A22", backgroundColor: "#FBF3E7", color: "#2B211A" };
const campo = "zango-body w-full py-3 rounded-xl text-sm outline-none transition focus:!border-[#C1652F]";
const rotulo = "zango-body text-xs font-bold mb-1.5 block text-[#2B211A]";
const icone = "absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2B211A66]";

const EntrarTelefone = ({ registar }: { registar: boolean }) => {
  const [nome, setNome] = useState("");
  const [numero, setNumero] = useState("");
  const [senha, setSenha] = useState("");
  const [repetida, setRepetida] = useState("");
  const [ver, setVer] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);

  const criarConta = async () => {
    const { error } = await supabase.functions.invoke("criar-conta-telefone", {
      body: { telefone: numero, senha, nome: nome.trim() },
    });
    if (!error) return true;
    const resposta = await (error as any).context?.json?.().catch(() => null);
    toast.error(resposta?.erro ?? "Não foi possível criar a conta. Tenta outra vez.");
    return false;
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^9\d{8}$/.test(numero)) return void toast.error("Escreve os 9 dígitos do número, a começar por 9");
    if (registar && senha.length < 6) return void toast.error("A palavra-passe deve ter pelo menos 6 caracteres");
    if (registar && senha !== repetida) return void toast.error("As palavras-passe não coincidem");

    setAEnviar(true);
    if (registar && !(await criarConta())) return setAEnviar(false);
    const { error } = await supabase.auth.signInWithPassword({ email: emailDoTelefone(numero), password: senha });
    setAEnviar(false);
    if (error) {
      toast.error(error.message === "Invalid login credentials" ? "Número ou palavra-passe incorretos" : error.message);
    } else {
      toast.success(registar ? "Conta criada!" : "Login efetuado com sucesso!");
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      {registar && (
        <div>
          <label className={rotulo}>Nome completo</label>
          <div className="relative">
            <User className={icone} />
            <input value={nome} onChange={e => setNome(e.target.value)} placeholder="O teu nome" required
              autoComplete="name" className={`${campo} pl-10 pr-4`} style={estilo} />
          </div>
        </div>
      )}

      <div>
        <label className={rotulo}>Número de telemóvel</label>
        <div className="flex gap-2">
          <span className="zango-body flex items-center px-3 rounded-xl text-sm font-bold" style={estilo}>🇦🇴 +244</span>
          <input type="tel" inputMode="numeric" autoComplete="tel-national" value={numero} required
            onChange={e => setNumero(soNumero(e.target.value))} placeholder="9XX XXX XXX"
            className={`${campo} px-4 min-w-0 flex-1`} style={estilo} />
        </div>
      </div>

      <div>
        <label className={rotulo}>Palavra-passe</label>
        <div className="relative">
          <Lock className={icone} />
          <input type={ver ? "text" : "password"} value={senha} onChange={e => setSenha(e.target.value)} required
            autoComplete={registar ? "new-password" : "current-password"}
            placeholder={registar ? "Mínimo 6 caracteres" : "••••••••"} className={`${campo} pl-10 pr-10`} style={estilo} />
          <button type="button" onClick={() => setVer(!ver)} aria-label="Mostrar palavra-passe"
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2B211A66]">
            {ver ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {registar && (
        <div>
          <label className={rotulo}>Confirmar palavra-passe</label>
          <div className="relative">
            <Lock className={icone} />
            <input type={ver ? "text" : "password"} value={repetida} onChange={e => setRepetida(e.target.value)} required
              autoComplete="new-password" placeholder="Repete a palavra-passe" className={`${campo} pl-10 pr-4`} style={estilo} />
          </div>
        </div>
      )}

      <button type="submit" disabled={aEnviar}
        className="zango-body w-full py-3.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-60"
        style={{ backgroundColor: "#C1652F", boxShadow: "0 8px 20px -6px #C1652F80" }}>
        {aEnviar ? "A processar..." : registar ? "Criar Conta" : "Entrar"}
      </button>
    </form>
  );
};

export default EntrarTelefone;
