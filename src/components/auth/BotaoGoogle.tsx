import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * Botão oficial do Google: a janela do Google mostra o domínio do nosso site
 * em vez do endereço do Supabase.
 *
 * O ID do cliente é público. Por agora só vale no site de teste: antes de o
 * usar no site verdadeiro é preciso juntá-lo ao fornecedor Google do Supabase dele.
 */
export const GOOGLE_CLIENT_ID =
  window.location.hostname === "teste.zangushopping.com"
    ? "608176616477-j1gmug88is3ckmkhbbrr7q39jve2r2t2.apps.googleusercontent.com"
    : null;

const SCRIPT = "https://accounts.google.com/gsi/client";

const carregarGoogle = () =>
  new Promise<any>((ok, falha) => {
    const w = window as any;
    if (w.google?.accounts?.id) return ok(w.google);
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = SCRIPT;
      s.async = true;
      document.head.appendChild(s);
    }
    const tag = s;
    tag.addEventListener("load", () => ok(w.google));
    tag.addEventListener("error", () => {
      tag.remove();
      falha(new Error("google"));
    });
  });

const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

// O Google recebe o resumo (SHA-256); o Supabase recebe o valor original.
const criarNonce = async () => {
  const original = hex(crypto.getRandomValues(new Uint8Array(32)));
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(original));
  return { original, resumo: hex(new Uint8Array(resumo)) };
};

const BotaoGoogle = ({ clientId, reserva }: { clientId: string; reserva: ReactNode }) => {
  const caixa = useRef<HTMLDivElement>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [google, nonce] = await Promise.all([carregarGoogle(), criarNonce()]);
        if (!vivo || !caixa.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          nonce: nonce.resumo,
          callback: async ({ credential }: { credential: string }) => {
            const { error } = await supabase.auth.signInWithIdToken({
              provider: "google",
              token: credential,
              nonce: nonce.original,
            });
            if (error) toast.error(`Não foi possível entrar com o Google: ${error.message}`);
          },
        });
        google.accounts.id.renderButton(caixa.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          locale: "pt-PT",
          width: Math.min(400, caixa.current.offsetWidth),
        });
      } catch {
        if (vivo) setFalhou(true);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [clientId]);

  if (falhou) return <>{reserva}</>;
  return <div ref={caixa} className="w-full flex justify-center min-h-[44px] mb-3" />;
};

export default BotaoGoogle;
