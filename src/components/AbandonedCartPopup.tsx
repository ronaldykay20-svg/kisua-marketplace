import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, MapPin, PackageCheck, ShoppingBag, Truck, Wallet, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEscolhas } from "@/lib/consentimento";
import { useCart } from "@/hooks/useSupabaseData";
import { useFreeShippingThreshold } from "@/hooks/useFreight";
import { supabase } from "@/integrations/supabase/client";
import { lerCompra, limparCompra, type CompraPendente, type Passo } from "@/lib/compraPendente";

// ── Compra por terminar ──────────────────────────────────────────────────
// Primeiro aparece um cartão pequeno por cima do menu de baixo, sem tapar a
// página. Ao tocar, abre o detalhe com o percurso da compra.
const FECHADO_KEY = "zg_compra_aviso_fechado";
const PAUSA = 6 * 60 * 60 * 1000; // depois de fechado, só volta 6 h depois
const PARADO = 3 * 60 * 1000;     // carrinho cheio e a pessoa parada
const FORA = [/^\/checkout/, /^\/carrinho/, /^\/auth/, /^\/produto\//, /^\/pagamento\//, /^\/admin/, /^\/painel-/, /^\/equipa\//];

const kz = (n: number) => `${Math.round(n).toLocaleString("pt-AO").replace(/,/g, " ")} Kz`;

const ETAPAS = [
  { nome: "Carrinho", Icone: ShoppingBag },
  { nome: "Entrega", Icone: MapPin },
  { nome: "Pagamento", Icone: Wallet },
  { nome: "Receber", Icone: PackageCheck },
];
const INDICE: Record<Passo, number> = { address: 1, payment: 2, confirm: 2 };
const TITULO: Record<Passo | "carrinho", string> = {
  carrinho: "O teu carrinho está guardado",
  address: "Ficaste na entrega",
  payment: "Ficaste no pagamento",
  confirm: "Só falta confirmar",
};

interface Artigo { id: string; nome: string; preco: number; antigo?: number | null; foto?: string | null; qtd: number; opcao?: string; stock?: number | null }

const AbandonedCartPopup = () => {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const autorizou = !!useEscolhas()?.marketing;
  const { data: carrinho = [] } = useCart();
  const { threshold } = useFreeShippingThreshold();

  const [modo, setModo] = useState<"nada" | "cartao" | "detalhe">("nada");
  const anterior = useRef(pathname);

  const compra: CompraPendente | null = user ? lerCompra(user.id) : null;
  const solo = compra?.solo;

  // Só no site de teste: ?ver-aviso mostra o aviso na hora, para o poder ver.
  const demo = new URLSearchParams(search).has("ver-aviso") && /^(teste\.|localhost$|127\.)/.test(window.location.hostname);
  const { data: exemplo } = useQuery({
    queryKey: ["compra_pendente_exemplo"],
    enabled: demo,
    queryFn: async () => {
      const { data } = await supabase.from("products")
        .select("id, title, price, old_price, image_url, product_media(url, is_cover)")
        .order("created_at", { ascending: false }).limit(3);
      return (data || []).map((p: any) => ({
        id: p.id, quantity: 1,
        products: { ...p, cover_url: p.product_media?.find((m: any) => m.is_cover)?.url || p.product_media?.[0]?.url },
      }));
    },
  });

  // Quem marcou só parte do carrinho volta a ver (e a pagar) só essa parte.
  const escolhidos = compra?.itens ? (carrinho as any[]).filter((i) => compra.itens!.includes(i.id) && !i.faltaOpcao) : [];
  const doCarrinho: any[] = escolhidos.length ? escolhidos : (carrinho as any[]);

  // "Comprar agora" não passa pelo carrinho: vai buscar esse produto.
  const { data: avulso } = useQuery({
    queryKey: ["compra_pendente_avulsa", solo?.productId],
    enabled: !!solo?.productId && autorizou,
    queryFn: async () => {
      const [{ data: p }, { data: capa }] = await Promise.all([
        supabase.from("products").select("*").eq("id", solo!.productId).maybeSingle(),
        supabase.from("product_media").select("url").eq("product_id", solo!.productId).eq("is_cover", true).maybeSingle(),
      ]);
      return p ? ({ ...p, cover_url: capa?.url || (p as any).image_url } as any) : null;
    },
  });

  const artigos: Artigo[] = (solo
    ? (avulso ? [{ id: solo.productId, quantity: solo.quantity, products: avulso }] : [])
    : doCarrinho.length || !demo ? doCarrinho : exemplo || []
  ).filter((i: any) => i.products).map((i: any) => ({
    id: i.id,
    nome: i.products.title,
    preco: Number(i.products.price) || 0,
    antigo: i.products.old_price,
    foto: i.products.cover_url || i.products.image_url,
    qtd: i.quantity || 1,
    opcao: i.opcao,
    stock: i.products.stock,
  }));

  const unidades = artigos.reduce((n, a) => n + a.qtd, 0);
  const total = artigos.reduce((n, a) => n + a.preco * a.qtd, 0);
  const poupa = artigos.reduce((n, a) => n + (a.antigo && a.antigo > a.preco ? (a.antigo - a.preco) * a.qtd : 0), 0);
  const falta = threshold ? Math.max(0, threshold - total) : 0;

  const permitido = artigos.length > 0 && (demo || (autorizou && !!user && !FORA.some((r) => r.test(pathname))));

  useEffect(() => {
    if (demo && permitido) setModo("cartao");
  }, [demo, permitido]);

  const fechadoEm = () => Number(localStorage.getItem(`${FECHADO_KEY}:${user?.id}`) || 0);
  const podeMostrar = () => {
    const f = fechadoEm();
    if (compra && compra.t > f) return true; // deixou uma compra depois de fechar o aviso
    return Date.now() - f > PAUSA;
  };

  // Saiu da finalização sem terminar (ou voltou ao site com uma compra a meio)
  useEffect(() => {
    const vinhaDaCompra = anterior.current.startsWith("/checkout") && !pathname.startsWith("/checkout");
    anterior.current = pathname;
    if (pathname.startsWith("/checkout")) { setModo("nada"); return; }
    if (!permitido || !compra || modo !== "nada" || !podeMostrar()) return;
    const t = setTimeout(() => setModo("cartao"), vinhaDaCompra ? 900 : 4000);
    return () => clearTimeout(t);
  }, [pathname, permitido, compra?.t]);

  // Só carrinho: espera que a pessoa fique parada
  useEffect(() => {
    if (!permitido || compra || modo !== "nada") return;
    let t: ReturnType<typeof setTimeout>;
    const repor = () => { clearTimeout(t); t = setTimeout(() => { if (podeMostrar()) setModo("cartao"); }, PARADO); };
    const eventos = ["touchstart", "mousemove", "keydown", "scroll", "click"] as const;
    eventos.forEach((e) => window.addEventListener(e, repor, { passive: true }));
    repor();
    return () => { clearTimeout(t); eventos.forEach((e) => window.removeEventListener(e, repor)); };
  }, [permitido, !!compra, modo, pathname]);

  useEffect(() => {
    document.body.style.overflow = modo === "detalhe" && permitido ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [modo, permitido]);

  if (modo === "nada" || !permitido) return null;

  const passo: Passo | undefined = compra?.passo ?? (demo ? "address" : undefined);
  const etapa = passo ? INDICE[passo] : 0;
  const titulo = TITULO[passo ?? "carrinho"];

  const fechar = () => {
    setModo("nada");
    if (demo) navigate(pathname, { replace: true });
    else localStorage.setItem(`${FECHADO_KEY}:${user!.id}`, String(Date.now()));
  };
  const terminar = () => {
    fechar();
    if (demo || !compra) navigate("/carrinho");
    else if (compra.solo) navigate("/checkout", { state: { soloProduct: compra.solo } });
    else if (!compra.selecao) navigate("/checkout");
    else if (escolhidos.length) navigate("/checkout", { state: { selectedCartItems: escolhidos } });
    else navigate("/carrinho");
  };
  const verCarrinho = () => { fechar(); if (compra?.solo && user) limparCompra(user.id); navigate("/carrinho"); };

  const estilo = (
    <style>{`
      @keyframes zgc-subir { from { transform: translateY(110%); } to { transform: translateY(0); } }
      @keyframes zgc-anel { 0% { box-shadow: 0 0 0 0 rgba(232,83,31,.45); } 100% { box-shadow: 0 0 0 10px rgba(232,83,31,0); } }
      .zgc-subir { animation: zgc-subir .42s cubic-bezier(.16,1,.3,1) both; }
      .zgc-anel { animation: zgc-anel 1.6s ease-out infinite; }
      @media (prefers-reduced-motion: reduce) { .zgc-subir, .zgc-anel { animation: none; } }
    `}</style>
  );

  if (modo === "cartao") {
    const fotos = artigos.slice(0, 3);
    return (
      <div role="region" aria-label="Compra por terminar"
        className="zgc-subir fixed inset-x-2.5 bottom-[calc(66px+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-6 md:w-[420px] z-[60]">
        {estilo}
        <button onClick={fechar} aria-label="Fechar aviso" className="absolute -top-2.5 -right-1 z-10 w-7 h-7 rounded-full bg-white border border-[#E5DACB] shadow flex items-center justify-center text-[#2B1A10]">
          <X className="w-4 h-4" />
        </button>
        <div className="rounded-[8px] overflow-hidden text-white shadow-[0_14px_34px_rgba(27,14,6,0.42)]" style={{ background: "linear-gradient(120deg,#2B1A10,#4A2812)" }}>
          <div className="flex gap-1 pl-3 pr-9 pt-2.5" aria-hidden>
            {ETAPAS.map((e, i) => (
              <span key={e.nome} className="h-[3px] flex-1 rounded-full" style={{ background: i <= etapa ? "#F97316" : "rgba(255,255,255,0.18)" }} />
            ))}
          </div>
          <div className="flex items-center gap-2.5 p-3">
            <button onClick={() => setModo("detalhe")} className="flex-1 min-w-0 flex items-center gap-2.5 text-left">
              <span className="flex -space-x-3 flex-shrink-0">
                {fotos.map((a, i) => (
                  <span key={a.id} className="w-11 h-11 rounded-full bg-white overflow-hidden ring-2 ring-[#3a2010]" style={{ zIndex: 3 - i }}>
                    {a.foto && <img src={a.foto} alt="" className="w-full h-full object-cover" />}
                  </span>
                ))}
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-extrabold leading-tight">{titulo}</span>
                <span className="block text-[12px] text-[#E9D8C4] mt-0.5 whitespace-nowrap">{kz(total)} · {unidades} {unidades === 1 ? "artigo" : "artigos"}</span>
                <span className="block text-[11px] text-[#F9A35C] font-bold underline underline-offset-2">Ver detalhes</span>
              </span>
            </button>
            <button onClick={terminar} className="flex-shrink-0 h-11 px-4 rounded-[4px] bg-[#F97316] text-[13.5px] font-extrabold active:scale-95 transition-transform">
              Terminar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-black/55" onClick={() => setModo("cartao")}>
      {estilo}
      <div role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}
        className="zgc-subir w-full md:max-w-[480px] max-h-[88vh] overflow-y-auto scrollbar-hide bg-white rounded-t-[10px] md:rounded-[8px] pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div className="px-4 pt-4 pb-5 text-white" style={{ background: "linear-gradient(120deg,#2B1A10,#5a2f12)" }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{titulo}</h2>
              <p className="text-[12.5px] text-[#E9D8C4] mt-0.5">A tua compra está guardada. Continua quando quiseres.</p>
            </div>
            <button onClick={fechar} aria-label="Fechar" className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0"><X className="w-4 h-4" /></button>
          </div>

          <ol className="relative grid grid-cols-4 mt-5" aria-label="Percurso da compra">
            <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[17px] h-[3px] bg-white/15" />
            <span aria-hidden className="absolute left-[12.5%] top-[17px] h-[3px] bg-[#F97316]" style={{ width: `${etapa * 25}%` }} />
            {ETAPAS.map(({ nome, Icone }, i) => (
              <li key={nome} aria-current={i === etapa ? "step" : undefined} className="relative flex flex-col items-center gap-1.5">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center ${i === etapa ? "zgc-anel" : ""}`}
                  style={{ background: i <= etapa ? "#F97316" : "#4a2a16", color: i <= etapa ? "#fff" : "#bfa58c" }}>
                  {i < etapa ? <Check className="w-4 h-4" /> : <Icone className="w-4 h-4" />}
                </span>
                <span className={`text-[11px] ${i === etapa ? "font-extrabold text-white" : "text-[#cdb59c]"}`}>{nome}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex gap-2.5 overflow-x-auto scrollbar-hide px-4 scroll-px-4 py-3.5 snap-x">
          {artigos.map((a) => (
            <div key={a.id} className="snap-start flex-shrink-0 w-[112px]">
              <div className="relative w-[112px] h-[112px] rounded-[6px] bg-[#F7F2EB] overflow-hidden">
                {a.foto && <img src={a.foto} alt="" className="w-full h-full object-cover" />}
                {a.qtd > 1 && <span className="absolute top-1 right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#2B1A10] text-white text-[11px] font-bold flex items-center justify-center">{a.qtd}</span>}
              </div>
              <p className="mt-1 text-[12px] leading-tight text-[#2B1A10] line-clamp-2">{a.nome}</p>
              {a.opcao && <p className="text-[11px] text-gray-500 truncate">{a.opcao}</p>}
              <p className="text-[13px] font-extrabold text-[#2B1A10]">{kz(a.preco)}</p>
              {a.stock != null && a.stock > 0 && a.stock <= 3 && <p className="text-[11px] font-bold text-[#C2410C]">Restam {a.stock}</p>}
            </div>
          ))}
        </div>

        <div className="px-4">
          {!!threshold && threshold > 0 && !compra?.solo && (
            <div className="mb-3">
              <p className="text-[12px] font-bold flex items-center gap-1.5 text-[#2B1A10]">
                <Truck className="w-3.5 h-3.5 text-[#E8531F]" />
                {falta > 0 ? <>Faltam {kz(falta)} para a entrega grátis</> : <>Já tens entrega grátis</>}
              </p>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#F3E8DB] overflow-hidden">
                <div className="h-full rounded-full bg-[#F97316]" style={{ width: `${Math.min(100, (total / threshold) * 100)}%` }} />
              </div>
            </div>
          )}
          <div className="flex items-end justify-between border-t border-[#EFE7DC] pt-3">
            <span className="text-[13px] text-gray-600">
              {unidades} {unidades === 1 ? "artigo" : "artigos"}
              {poupa > 0 && <span className="block text-[12px] font-bold text-[#15803D]">Poupas {kz(poupa)}</span>}
            </span>
            <span className="text-[22px] font-extrabold text-[#2B1A10] leading-none">{kz(total)}</span>
          </div>
          <button onClick={terminar} className="mt-3 w-full h-12 rounded-[4px] bg-[#F97316] text-white text-[15px] font-extrabold active:scale-[0.98] transition-transform">
            Terminar a compra
          </button>
          <div className="mt-1 flex items-center justify-center gap-6">
            <button onClick={verCarrinho} className="h-10 text-[13px] font-bold text-[#0053E2]">Ver o carrinho</button>
            <button onClick={fechar} className="h-10 text-[13px] font-bold text-gray-500">Agora não</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AbandonedCartPopup;
