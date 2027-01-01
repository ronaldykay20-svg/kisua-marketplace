import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Cookie, X } from "lucide-react";
import Interruptores from "@/components/Interruptores";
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
  const botao = "flex-1 h-11 rounded-full text-[13.5px] font-extrabold active:scale-[0.97] transition-transform";

  return (
    <div role="dialog" aria-label="Cookies" className="zg-subir fixed left-0 right-0 bottom-14 md:bottom-4 md:left-4 md:right-auto md:w-[420px] z-[55]">
      <div className="bg-white rounded-t-[18px] md:rounded-[18px] border-t-[3px] border-[#F97316] shadow-[0_-8px_30px_rgba(43,26,16,0.22)] px-4 pt-3.5 pb-3 max-h-[70dvh] overflow-y-auto">
        <div className="flex items-center gap-2">
          <span className="flex-shrink-0 w-9 h-9 rounded-full bg-[#FFF1E6] text-[#E8531F] flex items-center justify-center"><Cookie className="w-5 h-5" /></span>
          <h2 className="flex-1 text-[17px] font-extrabold text-[#2B1A10]">{detalhe ? "As tuas escolhas" : "Cookies no Zangu"}</h2>
          {aberto && (
            <button onClick={() => { setAberto(false); setDetalhe(false); }} aria-label="Fechar" className="w-9 h-9 flex items-center justify-center text-[#8a6a50]"><X className="w-5 h-5" /></button>
          )}
        </div>

        {detalhe ? (
          <div className="mt-1">
            <Interruptores valor={rascunho} mudar={(id, sim) => setRascunho((r) => ({ ...r, [id]: sim }))} />
          </div>
        ) : (
          <p className="mt-2 text-[13px] leading-snug text-[#5b5047]">
            Guardamos o necessário para o site funcionar. Só com a tua autorização lembramos o que viste, contamos visitas e abrimos ofertas.{" "}
            <Link to="/cookies" className="font-bold text-[#0053E2]">Ler a política</Link>
          </p>
        )}

        <div className="mt-3 flex gap-2">
          <button onClick={() => decidir(SO_NECESSARIO)} className={`${botao} border-2 border-[#2B1A10] text-[#2B1A10]`}>Só o necessário</button>
          <button onClick={() => decidir(TUDO)} className={`${botao} bg-[#F97316] text-white`}>Aceitar tudo</button>
        </div>
        <button onClick={() => (detalhe ? decidir(rascunho) : (setRascunho(guardadas || SO_NECESSARIO), setDetalhe(true)))}
          className="mt-1 w-full h-9 text-[13px] font-extrabold text-[#0053E2]">
          {detalhe ? "Guardar as minhas escolhas" : "Escolher uma a uma"}
        </button>
      </div>
    </div>
  );
};

export default CookieConsentBanner;
