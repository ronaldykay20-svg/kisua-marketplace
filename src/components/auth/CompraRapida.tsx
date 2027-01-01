import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { NO_TESTE, soNumero } from "@/lib/telefone";

// Comprar sem criar conta: nome, telemóvel e o código do SMS. Aparece por cima
// da página e, confirmado o número, faz logo o que a pessoa estava a fazer.

const EVENTO = "zg-comprar";

/** Quem não entrou: pede o contacto e continua; fora do site de teste, vai para a entrada. */
export const pedirContacto = (navegar: (para: string) => void, depois?: () => void) => {
  if (!NO_TESTE) return navegar("/auth");
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: depois }));
};

const chamar = async (body: Record<string, string>) => {
  const { data, error } = await supabase.functions.invoke("criar-conta-telefone", { body });
  if (!error) return data as { ok: true; ensaio?: string; chave?: string };
  const resposta = await (error as any).context?.json?.().catch(() => null);
  toast.error(resposta?.erro ?? "Sem ligação. Tenta outra vez.");
  return null;
};

const campo = "w-full h-12 rounded-[4px] border border-[#D6D3D1] bg-white px-3 text-[16px] text-[#1C1917] outline-none focus:border-[#F97316]";

const CompraRapida = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const depois = useRef<(() => void) | undefined>();
  const confirmado = useRef(false);
  const [aberto, setAberto] = useState(false);
  const [passo, setPasso] = useState<"dados" | "codigo">("dados");
  const [nome, setNome] = useState("");
  const [numero, setNumero] = useState("");
  const [codigo, setCodigo] = useState("");
  const [ensaio, setEnsaio] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  useEffect(() => {
    const abrir = (e: Event) => {
      depois.current = (e as CustomEvent).detail;
      confirmado.current = false;
      setPasso("dados");
      setCodigo("");
      setAberto(true);
    };
    window.addEventListener(EVENTO, abrir);
    return () => window.removeEventListener(EVENTO, abrir);
  }, []);

  // Só depois de a página saber que a pessoa entrou é que se continua
  useEffect(() => {
    if (!user || !confirmado.current) return;
    confirmado.current = false;
    depois.current?.();
  }, [user]);

  if (!aberto) return null;
  const fechar = () => setAberto(false);

  const pedirCodigo = async () => {
    const r = await chamar({ accao: "codigo", telefone: numero, finalidade: "compra" });
    if (!r) return;
    setEnsaio(r.ensaio ?? "");
    setCodigo("");
    setPasso("codigo");
  };

  const confirmar = async () => {
    const r = await chamar({ accao: "comprar", telefone: numero, codigo, nome: nome.trim() });
    if (!r?.chave) return;
    confirmado.current = true;
    const { error } = await supabase.auth.verifyOtp({ token_hash: r.chave, type: "magiclink" });
    if (error) { confirmado.current = false; return void toast.error("Não foi possível entrar. Pede outro código."); }
    setAberto(false);
    toast.success("Número confirmado");
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^9\d{8}$/.test(numero)) return void toast.error("Escreve os 9 dígitos do número, a começar por 9");
    setAEnviar(true);
    await (passo === "dados" ? pedirCodigo() : confirmar());
    setAEnviar(false);
  };

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-black/55" onClick={fechar}>
      <form onSubmit={enviar} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Comprar sem criar conta"
        className="w-full md:max-w-[420px] bg-white rounded-t-lg md:rounded-lg p-5 pb-[calc(20px+env(safe-area-inset-bottom))] space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-extrabold text-[#1C1917] leading-tight">
              {passo === "dados" ? "Compra sem criar conta" : "Escreve o código"}
            </h2>
            <p className="text-[13.5px] text-[#57534E] mt-0.5">
              {passo === "dados" ? "Só precisamos do teu nome e telemóvel." : `Enviado para +244 ${numero.replace(/(\d{3})(?=\d)/g, "$1 ")}`}
            </p>
          </div>
          <button type="button" onClick={fechar} aria-label="Fechar" className="w-9 h-9 -mt-1 -mr-1 flex items-center justify-center text-[#57534E]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {passo === "dados" ? (
          <>
            <input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="O teu nome" aria-label="Nome"
              autoComplete="name" required minLength={2} autoFocus />
            <div className="flex gap-2">
              <span className="h-12 px-3 flex items-center rounded-[4px] border border-[#D6D3D1] bg-[#FAFAF9] text-[14px] font-bold text-[#1C1917]">+244</span>
              <input className={campo} type="tel" inputMode="numeric" autoComplete="tel-national" value={numero} required
                onChange={(e) => setNumero(soNumero(e.target.value))} placeholder="9XX XXX XXX" aria-label="Número de telemóvel" />
            </div>
          </>
        ) : (
          <>
            {ensaio && (
              <p className="text-[13px] rounded-[4px] bg-[#FFF7ED] text-[#9A3412] px-3 py-2">
                Número de ensaio, sem SMS. O código é <b className="text-[16px] tracking-widest">{ensaio}</b>
              </p>
            )}
            <input className={`${campo} text-center !text-[24px] font-bold tracking-[0.4em]`} inputMode="numeric" autoComplete="one-time-code"
              value={codigo} maxLength={6} pattern="\d{6}" required autoFocus placeholder="000000" aria-label="Código"
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          </>
        )}

        <button type="submit" disabled={aEnviar} className="w-full h-12 rounded-[4px] bg-[#F97316] text-white text-[15px] font-extrabold disabled:opacity-60">
          {aEnviar ? "A processar…" : passo === "dados" ? "Receber código por SMS" : "Confirmar e continuar"}
        </button>
        <div className="flex justify-between text-[13px] font-bold text-[#1D4ED8]">
          {passo === "codigo"
            ? <button type="button" onClick={() => setPasso("dados")}>Mudar o número</button>
            : <span />}
          <button type="button" onClick={() => { fechar(); navigate("/auth"); }}>Já tenho conta</button>
        </div>
      </form>
    </div>,
    document.body,
  );
};

export default CompraRapida;
