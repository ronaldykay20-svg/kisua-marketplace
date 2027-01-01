import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, Check, Play, ShoppingCart, Volume2, VolumeX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { kz, semExemplo } from "@/components/home/dados";
import { useComprar } from "@/components/home/Cartao";

// ─────────────────────────────────────────────────────────────────────────
// História em vídeo de um vendedor, em grande, numa moldura, com o produto
// que aparece no vídeo logo por baixo. O vídeo só é descarregado quando a
// secção está perto do ecrã e só corre enquanto está à vista.
// ─────────────────────────────────────────────────────────────────────────

const eVideo = (u: string) => /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(u) || u.includes("/videos/");

interface Historia {
  id: string; image_url: string; thumbnail_url: string | null;
  sellers: { id: string; name: string; logo_url: string | null; is_verified: boolean | null } | null;
  products: { id: string; title: string; price: number; old_price: number | null; image_url: string | null } | null;
}

const useVideoDeVendedor = () =>
  useQuery({
    queryKey: ["home_video_vendedor"],
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const desde = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
      const { data, error } = await (supabase as any)
        .from("seller_stories")
        .select("id,image_url,thumbnail_url,sellers(id,name,logo_url,is_verified),products(id,title,price,old_price,image_url)")
        .eq("is_active", true).not("product_id", "is", null).gte("created_at", desde)
        .order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return ((data || []) as Historia[]).find((h) => h.image_url && eVideo(h.image_url) && h.sellers && h.products) || null;
    },
  });

// Cantoneiras da moldura
const Canto = ({ className }: { className: string }) => (
  <span aria-hidden className={`pointer-events-none absolute w-6 h-6 border-[#FFE9C7] z-10 ${className}`} />
);

const Bloco = ({ h }: { h: Historia }) => {
  const navigate = useNavigate();
  const loja = h.sellers!;
  const p = h.products!;
  const { comprar, ocupado, feito } = useComprar(p.id);
  const caixa = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const barra = useRef<HTMLSpanElement>(null);
  const parouComToque = useRef(false);
  const [perto, setPerto] = useState(false);
  const [aVista, setAVista] = useState(false);
  const [aCorrer, setACorrer] = useState(false);
  const [mudo, setMudo] = useState(true);

  // Sem arranque automático se o telemóvel pede para poupar dados ou menos
  // movimento, ou se o vídeo vem do Supabase (aí só gasta quando se toca).
  const [auto] = useState(() =>
    !(navigator as any).connection?.saveData &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !h.image_url.includes(".supabase."));

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const o1 = new IntersectionObserver((e) => { if (e[0].isIntersecting) setPerto(true); }, { rootMargin: "500px 0px" });
    const o2 = new IntersectionObserver((e) => setAVista(e[0].intersectionRatio >= 0.45), { threshold: [0, 0.45, 0.8] });
    o1.observe(el); o2.observe(el);
    return () => { o1.disconnect(); o2.disconnect(); };
  }, []);

  const tocar = () => {
    const v = video.current;
    if (!v) return;
    v.muted = mudo;
    v.play().catch(() => {});
  };

  useEffect(() => {
    if (!aVista) { video.current?.pause(); parouComToque.current = false; return; }
    if (auto && !parouComToque.current) tocar();
  }, [aVista, auto]); // eslint-disable-line react-hooks/exhaustive-deps

  const alternar = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) { parouComToque.current = false; tocar(); }
    else { parouComToque.current = true; v.pause(); }
  };
  const som = (e: React.MouseEvent) => {
    e.stopPropagation();
    const v = video.current;
    if (!v) return;
    const novo = !mudo;
    setMudo(novo);
    v.muted = novo;
    if (!novo && v.paused) { parouComToque.current = false; v.play().catch(() => {}); }
  };

  const verProduto = () => navigate(`/produto/${p.id}`);
  const verLoja = () => navigate(`/vendedor/${loja.id}`);

  return (
    <div className="md:grid md:grid-cols-[420px_1fr] md:gap-8 md:items-center">
      {/* Moldura */}
      <div className="rounded-[8px] p-[7px] shadow-[0_18px_40px_-14px_rgba(74,40,18,0.55)]"
        style={{ background: "linear-gradient(145deg,#F97316 0%,#4a2812 38%,#2b1a10 66%,#C8912E 100%)" }}>
        <div className="rounded-[4px] p-[2px] bg-[#FFE9C7]">
          <div ref={caixa} className="relative w-full aspect-[9/16] rounded-[3px] overflow-hidden bg-[#1a100a]">
            <video ref={video} loop playsInline muted preload="none"
              src={perto ? h.image_url : undefined} poster={perto ? h.thumbnail_url || undefined : undefined}
              onPlaying={() => setACorrer(true)} onPause={() => setACorrer(false)}
              onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration && barra.current) barra.current.style.width = `${(v.currentTime / v.duration) * 100}%`; }}
              className="absolute inset-0 w-full h-full object-cover" />
            <button onClick={alternar} aria-label={aCorrer ? "Parar o vídeo" : "Ver o vídeo"} className="absolute inset-0 flex items-center justify-center">
              {!aCorrer && <span className="w-[72px] h-[72px] rounded-full bg-black/55 border-2 border-white/80 flex items-center justify-center"><Play className="w-8 h-8 text-white fill-white ml-1" /></span>}
            </button>

            <div className="absolute inset-x-0 top-0 px-3 pt-3 pb-9 bg-gradient-to-b from-black/65 to-transparent pointer-events-none">
              <span className="block h-[3px] rounded-full bg-white/35 overflow-hidden"><span ref={barra} className="block h-full bg-white" style={{ width: 0 }} /></span>
              <div className="mt-2.5 flex items-center gap-2.5">
                <button onClick={verLoja} aria-label={`Ver a loja ${semExemplo(loja.name)}`} className="pointer-events-auto flex-shrink-0 w-11 h-11 rounded-full p-[2.5px]" style={{ background: "conic-gradient(from 210deg,#F97316,#E62E3C,#FFB020,#F97316)" }}>
                  <img src={loja.logo_url || "/placeholder.svg"} alt="" loading="lazy" className="w-full h-full rounded-full object-cover border-2 border-white bg-white" />
                </button>
                <span className="min-w-0 flex-1 leading-tight text-white">
                  <span className="flex items-center gap-1 text-[14.5px] font-extrabold">
                    <span className="truncate">{semExemplo(loja.name)}</span>
                    {loja.is_verified && <BadgeCheck className="w-4 h-4 flex-shrink-0" aria-label="Loja verificada" />}
                  </span>
                  <span className="block text-[12px] text-white/80">Vídeo do vendedor</span>
                </span>
                <button onClick={som} aria-label={mudo ? "Ligar o som" : "Desligar o som"} className="pointer-events-auto flex-shrink-0 h-10 px-3 rounded-full bg-black/45 text-white flex items-center gap-1.5 text-[12px] font-bold">
                  {mudo ? <><VolumeX className="w-4 h-4" /> Ligar som</> : <><Volume2 className="w-4 h-4" /> Com som</>}
                </button>
              </div>
            </div>

            <Canto className="left-2 top-2 border-l-[3px] border-t-[3px]" />
            <Canto className="right-2 top-2 border-r-[3px] border-t-[3px]" />
            <Canto className="left-2 bottom-2 border-l-[3px] border-b-[3px]" />
            <Canto className="right-2 bottom-2 border-r-[3px] border-b-[3px]" />
          </div>
        </div>
      </div>

      {/* O produto que aparece no vídeo */}
      <div className="relative z-10 -mt-9 mx-2.5 md:m-0">
        <span aria-hidden className="md:hidden absolute left-9 -top-[9px] border-x-[10px] border-x-transparent border-b-[10px] border-b-white" />
        <div className="rounded-[6px] bg-white border border-[#EADFCF] shadow-[0_10px_26px_-12px_rgba(0,0,0,0.35)] p-3 md:p-6">
          <div className="flex gap-3 md:gap-5 items-center">
            <button onClick={verProduto} className="flex-shrink-0 w-[76px] h-[76px] md:w-[190px] md:h-[190px] rounded-[4px] overflow-hidden bg-[#F5F1EA]">
              <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" className="w-full h-full object-cover" />
            </button>
            <button onClick={verProduto} className="min-w-0 flex-1 text-left">
              <span className="block text-[12px] md:text-[14px] font-bold uppercase tracking-wide text-[#E8531F]">Aparece no vídeo</span>
              <span className="block text-[17px] md:text-[30px] font-extrabold leading-tight text-[#14100c] line-clamp-2">{p.title}</span>
              <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="text-[25px] md:text-[38px] font-extrabold leading-none text-[#14100c] whitespace-nowrap">{kz(p.price)}</span>
                {!!p.old_price && p.old_price > p.price && <span className="text-[13px] text-gray-500 line-through">{kz(p.old_price)}</span>}
              </span>
            </button>
          </div>
          <div className="mt-3 md:mt-6 grid grid-cols-[1.35fr_1fr] gap-2">
            <button onClick={verProduto} className="h-12 rounded-[4px] bg-[#2B1A10] text-white text-[15px] font-extrabold truncate px-2">Ver {p.title}</button>
            <button onClick={comprar} disabled={ocupado} className="h-12 rounded-[4px] text-white text-[15px] font-extrabold flex items-center justify-center gap-1.5" style={{ background: feito ? "#158A4A" : "#F97316" }}>
              {feito ? <><Check className="w-[18px] h-[18px]" /> No carrinho</> : <><ShoppingCart className="w-[18px] h-[18px]" /> Levar</>}
            </button>
          </div>
          <button onClick={verLoja} className="mt-2.5 w-full text-[13.5px] font-semibold text-[#0053E2]">Ver a loja {semExemplo(loja.name)}</button>
        </div>
      </div>
    </div>
  );
};

const VideoVendedor = ({ cabecalho, className = "" }: { cabecalho: React.ReactNode; className?: string }) => {
  const { data } = useVideoDeVendedor();
  if (!data) return null;
  return (
    <section aria-label="Vídeo de um vendedor" className={className}>
      {cabecalho}
      <Bloco key={data.id} h={data} />
    </section>
  );
};

export default VideoVendedor;
