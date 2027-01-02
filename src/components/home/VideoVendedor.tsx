import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, Check, Play, ShoppingCart, Volume2, VolumeX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { kz, semExemplo } from "@/components/home/dados";
import { useComprar } from "@/components/home/Cartao";
import { useColunas } from "@/hooks/useColunas";
import { videoSozinho } from "@/lib/movimento";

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

  // No telemóvel o vídeo nunca arranca sozinho. No computador também não, se
  // se pede para poupar dados ou menos movimento, ou se vem do Supabase.
  const [auto] = useState(() =>
    videoSozinho() &&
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

  // No computador, mais produtos desta loja preenchem o lado do vídeo
  const grande = typeof window !== "undefined" && window.innerWidth >= 768;
  const [medir, cols] = useColunas(160, 12);
  const { data: daLoja = [] } = useQuery({
    queryKey: ["video_mais_da_loja", loja.id, p.id],
    queryFn: async () => {
      const { data } = await supabase.from("products").select("id,title,price,image_url").eq("seller_id", loja.id).eq("is_active", true).neq("id", p.id)
        .order("sales_count", { ascending: false }).limit(8);
      return (data || []) as { id: string; title: string; price: number; image_url: string | null }[];
    },
    enabled: grande && perto,
    staleTime: 5 * 60 * 1000,
  });
  const quantos = Math.min(daLoja.length, cols || 4);

  const verProduto = () => navigate(`/produto/${p.id}`);
  const verLoja = () => navigate(`/vendedor/${loja.id}`);

  return (
    <div className="md:grid md:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] md:gap-6 md:items-stretch">
      {/* Moldura */}
      <div className="rounded-[6px] p-2 bg-white border border-[#F1E3CF] shadow-[0_20px_44px_-22px_rgba(74,40,18,0.55)]">
        <div className="rounded-[6px] p-[2px]" style={{ background: "linear-gradient(150deg,#F7B267,#F97316 45%,#F7D79B)" }}>
          <div ref={caixa} className="relative w-full aspect-[9/16] rounded-[7px] overflow-hidden bg-[#EFE7DC]">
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
                <button onClick={som} aria-label={mudo ? "Ligar o som" : "Desligar o som"} className="pointer-events-auto flex-shrink-0 h-10 px-3 rounded-[4px] bg-black/45 text-white flex items-center gap-1.5 text-[12px] font-bold">
                  {mudo ? <><VolumeX className="w-4 h-4" /> Ligar som</> : <><Volume2 className="w-4 h-4" /> Com som</>}
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* O produto que aparece no vídeo */}
      <div className="relative z-10 mt-2.5 md:m-0 md:min-w-0 md:flex md:flex-col">
        <div className="rounded-[6px] bg-[#FBF6EF] p-3 md:p-6">
          <div className="flex gap-3 md:gap-5 items-center">
            <button onClick={verProduto} className="flex-shrink-0 w-[72px] h-[72px] md:w-[190px] md:h-[190px] rounded-[8px] overflow-hidden bg-white">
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
            <button onClick={verProduto} className="h-12 rounded-[6px] bg-white border border-[#E5D5C0] text-[#4a2812] text-[15px] font-extrabold truncate px-2">Ver {p.title}</button>
            <button onClick={comprar} disabled={ocupado} className="h-12 rounded-[6px] text-white text-[15px] font-extrabold flex items-center justify-center gap-1.5" style={{ background: feito ? "#158A4A" : "#F97316" }}>
              {feito ? <><Check className="w-[18px] h-[18px]" /> No carrinho</> : <><ShoppingCart className="w-[18px] h-[18px]" /> Levar</>}
            </button>
          </div>
          <button onClick={verLoja} className="mt-2.5 w-full text-[13.5px] font-semibold text-[#0053E2]">Ver a loja {semExemplo(loja.name)}</button>
        </div>
        <div ref={medir} className="hidden md:flex flex-col flex-1 mt-4">
          {daLoja.length > 0 && (
            <>
              <p className="text-[17px] font-extrabold text-[#14100c] mb-2">Mais de {semExemplo(loja.name)}</p>
              <div className="grid flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(quantos, 3)}, minmax(0, 1fr))` }}>
                {daLoja.slice(0, quantos).map((x) => (
                  <button key={x.id} onClick={() => navigate(`/produto/${x.id}`)} className="group flex flex-col min-w-0 rounded-[8px] border border-[#EFE7DC] bg-white p-2 text-left">
                    <span className="relative block flex-1 min-h-[130px]">
                      <img src={x.image_url || "/placeholder.svg"} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-contain transition-transform duration-300 group-hover:scale-105" />
                    </span>
                    <span className="block mt-1.5 text-[13px] truncate text-[#3a332e]">{x.title}</span>
                    <span className="block text-[17px] font-extrabold text-[#14100c] whitespace-nowrap">{kz(x.price)}</span>
                  </button>
                ))}
              </div>
            </>
          )}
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
