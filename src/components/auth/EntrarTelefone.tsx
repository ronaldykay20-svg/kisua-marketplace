import { useEffect, useState } from "react";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { emailDoTelefone, soNumero } from "@/lib/telefone";

const estilo = { border: "1.5px solid #2B211A22", backgroundColor: "#FBF3E7", color: "#2B211A" };
const campo = "zango-body w-full py-3 rounded-xl text-sm outline-none transition focus:!border-[#C1652F]";
const rotulo = "zango-body text-xs font-bold mb-1.5 block text-[#2B211A]";
const icone = "absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2B211A66]";
const ligacao = "zango-body text-xs font-semibold text-[#C1652F] disabled:text-[#2B211A66]";

type Passo = "dados" | "codigo";

/** Fala com o servidor; devolve a resposta, ou null depois de mostrar o erro. */
const pedir = async (body: Record<string, string>) => {
  const { data, error } = await supabase.functions.invoke("criar-conta-telefone", { body });
  if (!error) return data as { ok: true; ensaio?: string };
  const resposta = await (error as any).context?.json?.().catch(() => null);
  toast.error(resposta?.erro ?? "Sem ligação. Tenta outra vez.");
  return null;
};

const EntrarTelefone = ({ registar }: { registar: boolean }) => {
  const [repor, setRepor] = useState(false);
  const [passo, setPasso] = useState<Passo>("dados");
  const [nome, setNome] = useState("");
  const [numero, setNumero] = useState("");
  const [senha, setSenha] = useState("");
  const [repetida, setRepetida] = useState("");
  const [codigo, setCodigo] = useState("");
  const [ensaio, setEnsaio] = useState("");
  const [espera, setEspera] = useState(0);
  const [ver, setVer] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);

  useEffect(() => {
    if (!espera) return;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const precisaDeCodigo = registar || repor;

  const mudarDeModo = (paraRepor: boolean) => {
    setRepor(paraRepor);
    setPasso("dados");
    setSenha("");
    setRepetida("");
    setCodigo("");
    setEnsaio("");
  };

  const senhasBoas = () => {
    if (senha.length < 6) return void toast.error("A palavra-passe deve ter pelo menos 6 caracteres");
    if (senha !== repetida) return void toast.error("As palavras-passe não coincidem");
    return true;
  };

  const pedirCodigo = async () => {
    const r = await pedir({ accao: "codigo", telefone: numero, finalidade: repor ? "reposicao" : "registo" });
    if (!r) return;
    setEnsaio(r.ensaio ?? "");
    setCodigo("");
    setEspera(60);
    setPasso("codigo");
    if (!r.ensaio) toast.success("Enviámos um SMS com o código");
  };

  const entrar = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email: emailDoTelefone(numero), password: senha });
    if (error) {
      toast.error(error.message === "Invalid login credentials" ? "Número ou palavra-passe incorretos" : error.message);
      return false;
    }
    return true;
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^9\d{8}$/.test(numero)) return void toast.error("Escreve os 9 dígitos do número, a começar por 9");
    // no registo a palavra-passe é escrita antes do código; na reposição, junto com ele
    if (registar && !repor && passo === "dados" && !senhasBoas()) return;
    if (repor && passo === "codigo" && !senhasBoas()) return;

    setAEnviar(true);
    if (!precisaDeCodigo) {
      if (await entrar()) toast.success("Login efetuado com sucesso!");
    } else if (passo === "dados") {
      await pedirCodigo();
    } else {
      const r = await pedir({ accao: repor ? "repor" : "registar", telefone: numero, codigo, senha, nome: nome.trim() });
      if (r && (await entrar())) {
        // quem repõe a palavra-passe sai dos outros aparelhos
        if (repor) await supabase.auth.signOut({ scope: "others" });
        toast.success(repor ? "Palavra-passe mudada!" : "Conta criada!");
      }
    }
    setAEnviar(false);
  };

  const campoSenha = (titulo: string, valor: string, mudar: (v: string) => void, nova: boolean, dica: string) => (
    <div>
      <label className={rotulo}>{titulo}</label>
      <div className="relative">
        <Lock className={icone} />
        <input type={ver ? "text" : "password"} value={valor} onChange={e => mudar(e.target.value)} required
          autoComplete={nova ? "new-password" : "current-password"} placeholder={dica}
          className={`${campo} pl-10 pr-10`} style={estilo} />
        <button type="button" onClick={() => setVer(!ver)} aria-label="Mostrar palavra-passe"
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2B211A66]">
          {ver ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  const botao = !precisaDeCodigo ? "Entrar"
    : passo === "dados" ? "Enviar código"
    : repor ? "Mudar palavra-passe" : "Confirmar e criar conta";

  return (
    <form onSubmit={enviar} className="space-y-4">
      {repor && (
        <div>
          <p className="zango-body text-sm font-bold text-[#2B211A]">Repor a palavra-passe</p>
          <p className="zango-body text-xs text-[#2B211A99]">Enviamos um código para o teu número.</p>
        </div>
      )}

      {passo === "dados" && (
        <>
          {registar && !repor && (
            <div>
              <label className={rotulo}>Nome completo</label>
              <div className="relative">
                <User className={icone} />
                <input value={nome} onChange={e => setNome(e.target.value)} placeholder="O teu nome" required minLength={2}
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

          {!repor && campoSenha("Palavra-passe", senha, setSenha, registar, registar ? "Mínimo 6 caracteres" : "••••••••")}
          {!repor && registar && campoSenha("Confirmar palavra-passe", repetida, setRepetida, true, "Repete a palavra-passe")}
        </>
      )}

      {passo === "codigo" && (
        <>
          {ensaio && (
            <p className="zango-body text-xs rounded-xl px-3 py-2.5 bg-[#E8A33D26] text-[#4A2E1C]">
              Número de ensaio, sem SMS. O código é <b className="text-base tracking-widest">{ensaio}</b>
            </p>
          )}
          <div>
            <label className={rotulo}>Código enviado para +244 {numero.replace(/(\d{3})(?=\d)/g, "$1 ")}</label>
            <input inputMode="numeric" autoComplete="one-time-code" value={codigo} required maxLength={6} pattern="\d{6}"
              onChange={e => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000"
              className={`${campo} px-4 text-center !text-2xl font-bold tracking-[0.5em]`} style={estilo} />
          </div>

          {repor && campoSenha("Nova palavra-passe", senha, setSenha, true, "Mínimo 6 caracteres")}
          {repor && campoSenha("Confirmar palavra-passe", repetida, setRepetida, true, "Repete a palavra-passe")}
        </>
      )}

      <button type="submit" disabled={aEnviar}
        className="zango-body w-full py-3.5 rounded-xl text-white text-sm font-semibold transition disabled:opacity-60"
        style={{ backgroundColor: "#C1652F", boxShadow: "0 8px 20px -6px #C1652F80" }}>
        {aEnviar ? "A processar..." : botao}
      </button>

      <div className="flex justify-between gap-3">
        {passo === "codigo" ? (
          <>
            <button type="button" onClick={() => setPasso("dados")} className={ligacao}>Mudar o número</button>
            <button type="button" disabled={!!espera || aEnviar} className={ligacao}
              onClick={async () => { setAEnviar(true); await pedirCodigo(); setAEnviar(false); }}>
              {espera ? `Reenviar em ${espera}s` : "Reenviar código"}
            </button>
          </>
        ) : !registar ? (
          <button type="button" onClick={() => mudarDeModo(!repor)} className={`${ligacao} ml-auto`}>
            {repor ? "Voltar a entrar" : "Esqueceste a palavra-passe?"}
          </button>
        ) : null}
      </div>
    </form>
  );
};

export default EntrarTelefone;
