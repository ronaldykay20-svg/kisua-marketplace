import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Cookie, X } from "lucide-react";
import { BotoesCookies, Interruptores } from "@/components/Interruptores";
import { ABRIR_COOKIES, SO_NECESSARIO, TUDO, guardarEscolhas, lerEscolhas, useEscolhas, type Escolhas } from "@/lib/consentimento";

const CookieConsentBanner = () => {
  const guardadas = useEscolhas();
  const { pathname } = useLocation();
  const [detalhe, setDetalhe] = useState(false);
  const [aberto, setAberto] = useState(false); // reaberto depois de já ter escolhido
  const [rascunho, setRascunho] = useState<Escolhas>(SO_NECESSARIO);

  useEffect(() => {
    const abrir = () => { setRascunho(lerEscolhas() || SO_NECESSARIO); setDetalhe(true); setAberto(true); };
    window.addEventListener(ABRIR_COOKIES, abrir);
    return () => window.removeEventListener(ABRIR_COOKIES, abrir);
  }, []);

  // Na própria página de cookies as escolhas já estão à vista
  if (!aberto && (guardadas || pathname === "/cookies")) return null;

  const decidir = (e: Escolhas) => { guardarEscolhas(e); setAberto(false); setDetalhe(false); };

  return (
    <div role="dialog" aria-label="Cookies" className="zg-subir fixed left-0 right-0 bottom-14 md:bottom-4 md:left-4 md:right-auto md:w-[430px] z-[55]">
      <div className="bg-white rounded-t-[8px] md:rounded-[6px] overflow-hidden shadow-[0_-10px_34px_rgba(43,26,16,0.28)] border border-[#EFE7DC]">
        <div className="flex items-center gap-2.5 px-4 py-3 bg-[#2B1A10] text-white">
          <span className="flex-shrink-0 w-9 h-9 rounded-[4px] bg-[#F97316] flex items-center justify-center"><Cookie className="w-5 h-5" /></span>
          <div className="flex-1 min-w-0">
            <h2 className="text-[16px] font-extrabold leading-tight">{detalhe ? "As tuas escolhas" : "A tua privacidade"}</h2>
            <p className="text-[11.5px] leading-tight text-[#d9bfa5]">Cookies no Zangu</p>
          </div>
          {aberto && (
            <button onClick={() => { setAberto(false); setDetalhe(false); }} aria-label="Fechar" className="w-9 h-9 flex items-center justify-center text-[#d9bfa5]"><X className="w-5 h-5" /></button>
          )}
        </div>

        <div className="px-4 pt-3 pb-2.5 max-h-[60dvh] overflow-y-auto">
          {detalhe ? (
            <div className="-mt-2 mb-1">
              <Interruptores valor={rascunho} mudar={(id, sim) => setRascunho((r) => ({ ...r, [id]: sim }))} />
            </div>
          ) : (
            <p className="mb-3 text-[13px] leading-snug text-[#4a3d32]">
              Guardamos o necessário para o site funcionar. Só com a tua autorização lembramos o que viste, contamos visitas e abrimos ofertas.{" "}
              <Link to="/cookies" className="font-bold text-[#0053E2]">Ler a política</Link>
            </p>
          )}

          <BotoesCookies recusar={() => decidir(SO_NECESSARIO)} aceitar={() => decidir(TUDO)} />
          <button onClick={() => (detalhe ? decidir(rascunho) : (setRascunho(guardadas || SO_NECESSARIO), setDetalhe(true)))}
            className="mt-1.5 w-full h-9 flex items-center justify-center gap-1.5 text-[13px] font-extrabold text-[#2B1A10] underline underline-offset-4 decoration-[#F97316] decoration-2">
            {detalhe ? "Guardar as minhas escolhas" : "Escolher uma a uma"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CookieConsentBanner;
