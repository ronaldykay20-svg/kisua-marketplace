import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useSiteSetting } from "@/hooks/useSiteSettings";
import { useEscolhas } from "@/lib/consentimento";
import { CHAVE_PRESENTES, lerPresentes, type ConfigPresentes } from "@/lib/presentes";

const hoje = () => new Date().toISOString().slice(0, 10);
const ler = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

const ESTILO = `
@keyframes zg-abanar { 0%,82%,100% { transform: rotate(0) } 85% { transform: rotate(-12deg) } 88% { transform: rotate(11deg) } 91% { transform: rotate(-8deg) } 94% { transform: rotate(6deg) } 97% { transform: rotate(-3deg) } }
@keyframes zg-entrar { from { opacity: 0; transform: translateY(24px) scale(.92) } to { opacity: 1; transform: none } }
@keyframes zg-cair { from { opacity: 1; transform: translateY(-20px) rotate(0) } to { opacity: 0; transform: translateY(330px) rotate(540deg) } }
@keyframes zg-tampa { to { transform: translate(14px,-30px) rotate(22deg) } }
@keyframes zg-chuva { from { transform: translate3d(0,-14vh,0) rotate(0) } to { transform: translate3d(var(--dx),112vh,0) rotate(var(--giro)) } }
@keyframes zg-saltar { 0%,100% { translate: 0 0 } 50% { translate: 0 -11px } }
@keyframes zg-onda { from { transform: scale(1); opacity: .75 } to { transform: scale(1.75); opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .zg-anima, .zg-anima * { animation: none !important } }
`;

const Caixa = ({ aberta = false, className = "" }: { aberta?: boolean; className?: string }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden>
    <rect x="18" y="56" width="84" height="54" rx="4" fill="#E8531F" />
    <rect x="52" y="56" width="16" height="54" fill="#FFD24A" />
    <g style={aberta ? { animation: "zg-tampa .45s ease-out forwards", transformOrigin: "60px 48px" } : undefined}>
      <path d="M60 40C48 14 22 20 32 34c5 7 18 7 28 6Zm0 0c12-26 38-20 28-6-5 7-18 7-28 6Z" fill="#FFD24A" stroke="#C98A00" strokeWidth="2" />
      <rect x="12" y="40" width="96" height="18" rx="4" fill="#F97316" />
      <rect x="52" y="40" width="16" height="18" fill="#FFD24A" />
    </g>
  </svg>
);

const CORES = ["#F97316", "#E62E3C", "#FFD24A", "#0053E2", "#1F9360"];

// Presentes e papelinhos a cair quando a página inicial abre. Quem tocar num
// presente abre-o. Cai uma vez por cada abertura do site.
let jaChoveu = false;
const DURA = 5200;

const Chuva = ({ onApanhar }: { onApanhar: () => void }) => {
  const decidiu = !!useEscolhas(); // nunca por cima do aviso de cookies
  const [cair, setCair] = useState(false);

  useEffect(() => {
    if (jaChoveu || !decidiu || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => { jaChoveu = true; setCair(true); }, 500);
    return () => window.clearTimeout(t);
  }, [decidiu]);

  useEffect(() => {
    if (!cair) return;
    const t = window.setTimeout(() => setCair(false), DURA);
    return () => window.clearTimeout(t);
  }, [cair]);

  if (!cair) return null;

  const queda = (i: number, atraso: number, tempo: number) => ({
    left: `${(i * 37 + 7) % 92}%`,
    animation: `zg-chuva ${tempo}s ${atraso}s cubic-bezier(.35,.1,.6,.9) both`,
    "--dx": `${((i % 5) - 2) * 22}px`,
    "--giro": `${(i % 2 ? 1 : -1) * (180 + (i % 4) * 90)}deg`,
  }) as React.CSSProperties;

  return (
    <div className="zg-anima fixed inset-0 z-[50] overflow-hidden pointer-events-none">
      <style>{ESTILO}</style>
      {Array.from({ length: 30 }, (_, i) => (
        <span key={i} aria-hidden className="absolute top-0 w-2 h-3.5 rounded-[1px]"
          style={{ ...queda(i + 3, (i % 10) * 0.14, 2.4 + (i % 4) * 0.35), background: CORES[i % CORES.length] }} />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <button key={i} type="button" onClick={onApanhar} aria-label="Apanhar o presente" className="absolute top-0 p-1 pointer-events-auto"
          style={queda(i * 3 + 1, (i % 5) * 0.28, 3 + (i % 3) * 0.4)}>
          <Caixa className={i % 3 === 0 ? "w-[52px] h-[52px]" : "w-[38px] h-[38px]"} />
        </button>
      ))}
    </div>
  );
};

// A janela do presente. Também é usada no painel do administrador para ver
// como fica antes de guardar.
export const JanelaPresente = ({ c, onFechar, onIr }: { c: ConfigPresentes; onFechar: () => void; onIr: (para: string) => void }) => {
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    const t = (e: KeyboardEvent) => { if (e.key === "Escape") onFechar(); };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  }, [onFechar]);

  const copiar = () => navigator.clipboard?.writeText(c.cupao).then(() => toast.success("Código copiado"), () => toast.error("Não foi possível copiar"));

  return (
    <div role="dialog" aria-modal="true" aria-label={c.titulo} className="zg-anima fixed inset-0 z-[90] flex items-center justify-center bg-black/65 px-6" onClick={onFechar}>
      <style>{ESTILO}</style>
      <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-[340px] rounded-lg overflow-hidden bg-[#FFF6E9] text-center" style={{ animation: "zg-entrar .35s ease-out" }}>
        {aberta && Array.from({ length: 28 }, (_, i) => (
          <span key={i} aria-hidden className="absolute top-0 w-2 h-3 pointer-events-none z-10"
            style={{ left: `${(i * 37) % 100}%`, background: CORES[i % CORES.length], animation: `zg-cair ${1.1 + (i % 5) * 0.22}s ${(i % 7) * 0.06}s ease-in forwards`, opacity: 0 }} />
        ))}
        <button aria-label="Fechar" onClick={onFechar} className="absolute top-2 right-2 z-20 w-10 h-10 rounded-full bg-black/25 text-white flex items-center justify-center"><X className="w-5 h-5" /></button>
        <div className="pt-6 pb-3" style={{ background: "linear-gradient(160deg,#3D1C08,#7a3b14)" }}>
          <button onClick={() => setAberta(true)} aria-label="Abrir o presente" className="block mx-auto" style={aberta ? undefined : { animation: "zg-abanar 2.2s infinite" }}>
            <Caixa aberta={aberta} className="w-[132px] h-[132px]" />
          </button>
          <h2 className="px-4 text-white text-[22px] font-extrabold leading-tight">{c.titulo}</h2>
        </div>
        <div className="px-5 py-4">
          {aberta ? (
            <>
              <p className="text-[14.5px] leading-snug text-[#3D1C08]">{c.mensagem}</p>
              {c.cupao && (
                <button onClick={copiar} className="mt-3 w-full h-12 rounded-md border-2 border-dashed border-[#E8531F] bg-white text-[17px] font-extrabold tracking-widest text-[#E8531F]">{c.cupao}</button>
              )}
              <button onClick={() => onIr(c.ligacao)} className="mt-3 w-full h-12 rounded-md bg-[#F97316] text-white text-[15px] font-extrabold">{c.botao}</button>
            </>
          ) : (
            <button onClick={() => setAberta(true)} className="w-full h-12 rounded-md bg-[#F97316] text-white text-[15px] font-extrabold">Abrir presente</button>
          )}
        </div>
      </div>
    </div>
  );
};

const Presentes = () => {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const aqui = pathname === "/" || pathname.startsWith("/departamento/");
  const verHistoria = !!(state as any)?.historia;
  const { data: valor, isFetched } = useSiteSetting(CHAVE_PRESENTES);
  const c = lerPresentes(valor);
  const [janela, setJanela] = useState(false);
  const [escondida, setEscondida] = useState(() => ler("presente_escondido") === hoje());
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const arrasto = useRef<{ x: number; y: number; px: number; py: number; mexeu: boolean } | null>(null);

  // A janela abre sozinha uma vez por dia, e só a quem autorizou ofertas.
  // A caixa flutuante continua lá para quem quiser tocar.
  const autorizou = !!useEscolhas()?.marketing;
  useEffect(() => {
    if (!aqui || !autorizou || !isFetched || !c.janela || verHistoria || ler("presente_janela") === hoje()) return;
    let t: number;
    t = window.setTimeout(() => {
      gravar("presente_janela", hoje());
      setJanela(true);
    }, Math.max(1, Number(c.espera) || 6) * 1000);
    return () => window.clearTimeout(t);
  }, [aqui, autorizou, isFetched, c.janela, c.espera, verHistoria]);

  useEffect(() => { if (!aqui) setJanela(false); }, [aqui]);

  if (!aqui || !isFetched) return null;

  const baixar = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrasto.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, mexeu: false };
  };
  const mover = (e: React.PointerEvent) => {
    const a = arrasto.current; if (!a) return;
    const dx = e.clientX - a.x, dy = e.clientY - a.y;
    if (Math.abs(dx) + Math.abs(dy) > 8) a.mexeu = true;
    if (!a.mexeu) return;
    const limiteX = -(window.innerWidth - 90), limiteY = -(window.innerHeight - 220);
    setPos({ x: Math.min(0, Math.max(limiteX, a.px + dx)), y: Math.min(0, Math.max(limiteY, a.py + dy)) });
  };
  const largar = () => {
    const a = arrasto.current; arrasto.current = null;
    if (a && !a.mexeu) setJanela(true);
  };

  return (
    <>
      {c.caixa && !escondida && (
        <div className="zg-anima fixed right-3 bottom-[76px] md:bottom-6 z-[45]" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
          <style>{ESTILO}</style>
          <span aria-hidden className="absolute inset-0 rounded-full border-[3px] border-[#F97316] pointer-events-none" style={{ animation: "zg-onda 1.6s ease-out infinite" }} />
          <button aria-label="Abrir presente" style={{ animation: "zg-saltar 1.8s ease-in-out infinite" }} onPointerDown={baixar} onPointerMove={mover} onPointerUp={largar} onPointerCancel={() => { arrasto.current = null; }}
            onClick={(e) => { if (e.detail === 0) setJanela(true); }}
            className="relative touch-none block w-[62px] h-[62px] rounded-full bg-white shadow-[0_6px_18px_rgba(61,28,8,0.35)] border-2 border-[#F97316]">
            <span className="block" style={{ animation: "zg-abanar 3s infinite" }}><Caixa className="w-full h-full p-1.5" /></span>
          </button>
          <button aria-label="Esconder o presente" onClick={() => { gravar("presente_escondido", hoje()); setEscondida(true); }}
            className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-[#2B1A10] text-white flex items-center justify-center">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {c.chuva && pathname === "/" && !janela && !verHistoria && <Chuva onApanhar={() => setJanela(true)} />}
      {janela && <JanelaPresente c={c} onFechar={() => setJanela(false)} onIr={(para) => {
        setJanela(false);
        if (/^https?:\/\//i.test(para)) window.open(para, "_blank", "noopener"); else navigate(para);
      }} />}
    </>
  );
};

export default Presentes;
