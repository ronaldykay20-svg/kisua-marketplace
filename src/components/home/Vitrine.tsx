import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, ShoppingCart, Truck } from "lucide-react";
import Historias from "@/components/home/Historias";
import { supabase } from "@/integrations/supabase/client";
import { useAddToCart } from "@/hooks/useCartActions";
import { useAuth } from "@/contexts/AuthContext";
import { useDeviceLayout } from "@/hooks/useDeviceLayout";
import megafoneImg from "@/assets/product-page/megafone.webp";
import entregaMotaImg from "@/assets/product-page/entrega-mota.webp";
import payEntregaImg from "@/assets/product-page/entrega-dinheiro.webp";
import garantiaImg from "@/assets/product-badges/garantia.webp";
import suporteImg from "@/assets/product-badges/suporte.webp";

// ─────────────────────────────────────────────────────────────────────────
// Vitrine da página inicial: destaque rotativo, categorias com imagem,
// ofertas, cartões por tema e uma fila por loja. Os produtos, as lojas e as
// categorias vêm todos da base de dados; só os textos e as imagens do
// destaque rotativo estão escritos aqui.
// ─────────────────────────────────────────────────────────────────────────

interface P {
  id: string; title: string; price: number; old_price: number | null;
  discount_percent: number | null; image_url: string | null;
  category_id: string | null; seller_id: string | null;
  rating: number | null; total_reviews: number | null; free_shipping: boolean | null;
}
interface Cat { id: string; name: string; slug: string; image_url: string | null; color: string | null }
interface Loja { id: string; name: string; slug: string; logo_url: string | null }

const BROWN = "#4a2812";
const FLAME = "#E8531F";
const LINK = "#0053E2";
const RED = "#E62E3C";
const display = { fontFamily: "'Space Grotesk', sans-serif" };
const kz = (n: number) => `${Number(n).toLocaleString("pt-PT", { useGrouping: "always" } as any).replace(/[.\u00a0\u202f]/g, " ")} Kz`;
const recorte = (n: string) => `/teste/recortes/${n}.webp`;
const semExemplo = (n: string) => n.replace(/\s*\(exemplo\)/i, "");

const useVitrine = () =>
  useQuery({
    queryKey: ["home_vitrine"],
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      const [p, c, s] = await Promise.all([
        supabase.from("products")
          .select("id,title,price,old_price,discount_percent,image_url,category_id,seller_id,rating,total_reviews,free_shipping")
          .eq("is_active", true).order("created_at", { ascending: false }).order("id").limit(600),
        supabase.from("categories").select("id,name,slug,image_url,color")
          .eq("is_active", true).not("image_url", "is", null).order("sort_order"),
        supabase.from("sellers").select("id,name,slug,logo_url")
          .eq("is_active", true).eq("is_featured", true).order("featured_order"),
      ]);
      if (p.error) throw p.error;
      return { products: (p.data || []) as P[], cats: (c.data || []) as Cat[], lojas: (s.data || []) as Loja[] };
    },
  });

// ── Destaque rotativo ────────────────────────────────────────────────────
const SLIDES = [
  { loja: "zangu-electronica", kicker: "Electrónica", title: "A tecnologia que procuras, num só lugar", cta: "Ver electrónica", bg: "linear-gradient(120deg,#0d2438,#1f5f86)", imgs: ["smart-tv-55-polegadas", "iphone-14-pro-max", "coluna-jbl-charge"] },
  { loja: "zangu-relogios", kicker: "Relógios", title: "Um relógio para cada ocasião", cta: "Ver relógios", bg: "linear-gradient(120deg,#101014,#6b5630)", imgs: ["relogio-dourado-desportivo", "relogio-vermelho-desportivo", "relogio-azul-com-bracelete-em-pele"] },
  { loja: "casa-cozinha", kicker: "Casa e cozinha", title: "Cozinha mais rápida, casa mais prática", cta: "Ver casa e cozinha", bg: "linear-gradient(120deg,#6e2718,#cf7436)", imgs: ["air-fryer-digital-com-pega-dourada", "liquidificadora-em-inox", "chaleira-electrica-vermelha"] },
  { loja: "zangu-roupa", kicker: "Moda", title: "Roupa e acessórios para todos os dias", cta: "Ver moda", bg: "linear-gradient(120deg,#3a1d3d,#a8475f)", imgs: ["casaco-acolchoado-com-capuz", "vestido-preto-justo", "casaco-de-ganga-azul"] },
  { loja: "ferramentas-obra", kicker: "Ferramentas", title: "Tudo pronto para a obra", cta: "Ver ferramentas", bg: "linear-gradient(120deg,#26262a,#b57412)", imgs: ["berbequim-dewalt-com-bateria", "mala-de-ferramentas-completa", "caixa-de-ferramentas"] },
];

const Destaque = ({ lojas }: { lojas: Loja[] }) => {
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [parado, setParado] = useState(false);

  const ir = (n: number) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: el.clientWidth * ((n + SLIDES.length) % SLIDES.length), behavior: "smooth" });
  };

  // Um único temporizador de 6 s; pára de vez assim que a pessoa toca.
  useEffect(() => {
    if (parado || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => ir(i + 1), 6000);
    return () => clearTimeout(t);
  }, [i, parado]);

  return (
    <div className="relative" onPointerDown={() => setParado(true)}>
      <div
        ref={ref}
        onScroll={(e) => { const n = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (n !== i) setI(n); }}
        className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide rounded-2xl"
      >
        {SLIDES.map((s, n) => {
          const loja = lojas.find((l) => l.slug === s.loja);
          return (
            <button
              key={s.loja}
              onClick={() => navigate(loja ? `/vendedor/${loja.id}` : "/categorias")}
              className="relative flex-shrink-0 w-full snap-start overflow-hidden text-left h-[330px] md:h-[360px] flex flex-col items-start justify-start"
              style={{ background: s.bg }}
            >
              <div className="relative z-10 p-5 md:py-10 md:pl-12 md:pr-4 md:w-[46%] md:h-full md:flex md:flex-col md:justify-center">
                <span className="text-[13px] md:text-[15px] font-semibold text-white/80">{s.kicker}</span>
                <h2 className="text-white text-[25px] md:text-[40px] font-bold leading-[1.08] mt-1 max-w-[300px] md:max-w-none" style={display}>{s.title}</h2>
                <span className="inline-flex w-fit items-center gap-1 mt-3.5 md:mt-6 h-11 px-5 rounded-full bg-white text-[14px] font-bold" style={{ color: BROWN }}>
                  {s.cta} <ChevronRight className="w-4 h-4" />
                </span>
              </div>
              <div className="absolute inset-x-3 bottom-3 h-[138px] md:inset-x-auto md:right-10 md:bottom-0 md:top-0 md:h-auto md:w-[52%] flex items-end md:items-center justify-center gap-3 md:gap-6">
                {s.imgs.map((im, k) => (
                  <img key={im} src={recorte(im)} alt="" loading={n === 0 ? "eager" : "lazy"}
                    className="min-w-0 object-contain max-h-full md:max-h-[250px]"
                    style={{ width: k === 0 ? "42%" : "29%", height: "100%" }} />
                ))}
              </div>
            </button>
          );
        })}
      </div>
      <button aria-label="Anterior" onClick={() => ir(i - 1)} className="hidden md:flex absolute right-[68px] bottom-[46px] w-11 h-11 rounded-full bg-white/90 items-center justify-center"><ChevronLeft className="w-5 h-5" /></button>
      <button aria-label="Seguinte" onClick={() => ir(i + 1)} className="hidden md:flex absolute right-4 bottom-[46px] w-11 h-11 rounded-full bg-white/90 items-center justify-center"><ChevronRight className="w-5 h-5" /></button>
      <div className="flex justify-center gap-1.5 mt-2.5">
        {SLIDES.map((s, n) => (
          <button key={s.loja} aria-label={`Ver destaque ${n + 1}`} onClick={() => ir(n)} className="py-1.5">
            <span className="block h-1.5 rounded-full transition-all duration-300" style={{ width: n === i ? 22 : 7, background: n === i ? FLAME : "#dccfc0" }} />
          </button>
        ))}
      </div>
    </div>
  );
};

// ── Banner de topo no telemóvel: ecrã inteiro, com dois produtos e preço ──
const HeroMovel = ({ lojas, products }: { lojas: Loja[]; products: P[] }) => {
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [parado, setParado] = useState(false);

  useEffect(() => {
    if (parado || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => {
      const el = ref.current;
      if (el) el.scrollTo({ left: el.clientWidth * ((i + 1) % SLIDES.length), behavior: "smooth" });
    }, 5000);
    return () => clearTimeout(t);
  }, [i, parado]);

  return (
    <div className="relative" onPointerDown={() => setParado(true)}>
      <div ref={ref}
        onScroll={(e) => { const n = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (n !== i) setI(n); }}
        className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide">
        {SLIDES.map((s, n) => {
          const loja = lojas.find((l) => l.slug === s.loja);
          const destaques = products.filter((p) => loja && p.seller_id === loja.id && p.image_url)
            .sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0)).slice(0, 2);
          const abrir = () => navigate(loja ? `/vendedor/${loja.id}` : "/categorias");
          return (
            <div key={s.loja} className="relative flex-shrink-0 w-full snap-start overflow-hidden h-[500px]" style={{ background: s.bg }}>
              <span aria-hidden className="absolute -right-24 top-16 w-[340px] h-[340px] rounded-full bg-white/10" />
              <span aria-hidden className="absolute -left-20 bottom-10 w-[260px] h-[260px] rounded-full bg-black/10" />
              <button onClick={abrir} aria-label={s.cta} className="absolute inset-x-2 top-[104px] h-[180px] flex items-end justify-center gap-1">
                {s.imgs.map((im, k) => (
                  <img key={im} src={recorte(im)} alt="" loading={n === 0 ? "eager" : "lazy"}
                    className="min-w-0 object-contain object-bottom h-full" style={{ width: k === 0 ? "44%" : "28%" }} />
                ))}
              </button>
              <button onClick={abrir} className="absolute left-4 bottom-[52px] w-[44%] text-left">
                <span className="inline-block px-2.5 py-1 rounded-[3px] text-[12px] font-extrabold text-white" style={{ background: FLAME }}>{s.kicker}</span>
                <span className="block text-white text-[22px] font-bold leading-[1.12] mt-2" style={display}>{s.title}</span>
                <span className="inline-flex items-center gap-0.5 mt-2.5 h-9 px-4 rounded-[4px] bg-white text-[13px] font-bold" style={{ color: BROWN }}>
                  Ver agora <ChevronRight className="w-4 h-4" />
                </span>
              </button>
              <div className="absolute right-3 bottom-[52px] w-[49%] grid grid-cols-2 gap-2">
                {destaques.map((p) => (
                  <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} aria-label={`${p.title}, ${kz(p.price)}`} className="relative rounded-[4px] bg-white p-1">
                    <img src={p.image_url!} alt="" loading={n === 0 ? "eager" : "lazy"} className="w-full aspect-[3/4] object-contain" />
                    <span className="block text-center text-[12px] font-extrabold whitespace-nowrap" style={{ color: FLAME }}>{kz(p.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="absolute inset-x-0 bottom-[30px] flex justify-center gap-1.5 pointer-events-none">
        {SLIDES.map((s, n) => (
          <span key={s.loja} className="h-1.5 rounded-full bg-white transition-all duration-300" style={{ width: n === i ? 20 : 6, opacity: n === i ? 1 : 0.55 }} />
        ))}
      </div>
    </div>
  );
};

// ── Entrega e pagamento, com as imagens 3D da página do produto ──────────
// A cor de fundo de cada cartão é a do fundo da imagem, para não se ver a moldura.
const VANTAGENS = [
  { img: entregaMotaImg, fundo: "#FFF6E9", t: "Entrega em todo o país", s: "Frete calculado no pedido", para: "/entrega-frete" },
  { img: payEntregaImg, fundo: "#FFF6E9", t: "Pague na entrega", s: "Ou por telemóvel", para: "/formas-pagamento", encostar: true },
  { img: garantiaImg, fundo: "#FDF6ED", t: "Compra segura", s: "Sabe como comprar", para: "/como-comprar", soPc: true },
  { img: suporteImg, fundo: "#FEF8F1", t: "Central de ajuda", s: "Tira as tuas dúvidas", para: "/ajuda", soPc: true },
];

const Vantagens = ({ className = "" }: { className?: string }) => {
  const navigate = useNavigate();
  return (
    <div className={`grid-cols-2 md:grid-cols-4 gap-2 md:gap-3 ${className}`}>
      {VANTAGENS.map((v) => (
        <button key={v.t} onClick={() => navigate(v.para)} style={{ background: v.fundo }}
          className={`${v.soPc ? "hidden md:flex" : "flex"} flex-col text-left rounded-lg overflow-hidden border-b-[3px] border-[#F97316] active:scale-[0.98] transition-transform`}>
          <span className="block w-full h-[82px] md:h-[112px] overflow-hidden">
            <img src={v.img} alt="" draggable={false} className={`w-full h-full object-contain ${v.encostar ? "object-right" : ""}`} />
          </span>
          <span className="block px-2.5 pt-1 text-[13px] md:text-[15px] font-extrabold leading-tight" style={{ color: BROWN }}>{v.t}</span>
          <span className="block px-2.5 pt-0.5 pb-2 text-[11.5px] md:text-[13px] leading-tight text-[#75665a]">{v.s}</span>
        </button>
      ))}
    </div>
  );
};

// ── Cabeçalho de secção (o mesmo estilo da página do produto) ────────────
const Titulo = ({ children, img, onMore, more = "Ver tudo" }: { children: React.ReactNode; img?: string | null; onMore?: () => void; more?: string }) => (
  <div className="flex items-center gap-2 rounded-xl bg-[#FDF6E6] pl-1 pr-2.5 py-1 mb-3">
    <img src={img || megafoneImg} alt="" loading="lazy" className="w-9 h-9 rounded-lg object-cover flex-shrink-0" />
    <h2 className="min-w-0 text-[16px] md:text-[20px] font-extrabold leading-tight" style={{ ...display, color: "#2B1A10" }}>{children}</h2>
    <span aria-hidden className="h-[3px] flex-1 min-w-[12px] rounded-full" style={{ background: "#F97316" }} />
    {onMore && (
      <button onClick={onMore} className="flex items-center flex-shrink-0 h-9 text-[13px] font-bold" style={{ color: LINK }}>
        {more}<ChevronRight className="w-4 h-4" />
      </button>
    )}
  </div>
);

// ── Cartão de produto ────────────────────────────────────────────────────
// Promoção forte e entrega grátis têm cartão próprio (moldura e faixa), para
// se distinguirem dos restantes sem desalinhar a fila.
export const Cartao = ({ p, grelha = false }: { p: P; grelha?: boolean }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const add = useAddToCart();
  const comprar = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) { navigate("/auth"); return; }
    add.mutate({ productId: p.id, quantity: 1 });
  };
  const tipo = p.free_shipping ? "gratis" : (p.discount_percent || 0) >= 20 ? "promo" : "normal";
  const cor = tipo === "promo" ? RED : tipo === "gratis" ? "#158A4A" : null;
  const poupa = tipo === "promo" && p.old_price && p.old_price > p.price ? p.old_price - p.price : 0;
  return (
    <div role="link" tabIndex={0} onClick={() => navigate(`/produto/${p.id}`)}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) navigate(`/produto/${p.id}`); }}
      className={`${grelha ? "w-full min-w-0" : "flex-shrink-0 w-[160px] md:w-[198px] snap-start"} cursor-pointer group flex flex-col rounded-lg overflow-hidden border-2`}
      style={{ borderColor: cor || "transparent", background: tipo === "promo" ? "#FFF4F4" : tipo === "gratis" ? "#F0FAF4" : undefined }}>
      <div className="relative aspect-square overflow-hidden bg-[#F5F5F5]">
        <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" className="w-full h-full object-contain mix-blend-multiply transition-transform duration-300 md:group-hover:scale-105" />
        {cor && (
          <span className="absolute top-0 inset-x-0 flex items-center justify-center gap-1 h-6 text-[11px] font-extrabold uppercase tracking-wide text-white" style={{ background: cor }}>
            {tipo === "promo" ? <>Promoção -{p.discount_percent}%</> : <><Truck className="w-3.5 h-3.5" />Entrega grátis</>}
          </span>
        )}
        <button aria-label={`Pôr ${p.title} no carrinho`} onClick={comprar} disabled={add.isPending}
          className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-white shadow-md border flex items-center justify-center active:scale-90 transition-transform" style={{ borderColor: LINK }}>
          <ShoppingCart className="w-4 h-4" style={{ color: LINK }} />
        </button>
      </div>
      <div className={cor ? "px-1.5 pb-1.5" : "pb-1.5"}>
        <h3 className="mt-1.5 text-[13px] md:text-[14px] leading-snug text-gray-800 line-clamp-2 min-h-[36px]">{p.title}</h3>
        <p className="mt-1 flex items-baseline gap-x-1.5 gap-y-1 flex-wrap">
          <span className="text-[17px] font-extrabold leading-none whitespace-nowrap" style={{ color: RED }}>{kz(p.price)}</span>
          {tipo !== "promo" && !!p.discount_percent && <span className="text-[11px] font-bold leading-none px-1 py-0.5 rounded" style={{ color: RED, background: "#FDECEE" }}>-{p.discount_percent}%</span>}
          {p.old_price && <span className="text-[11px] leading-none text-gray-400 line-through whitespace-nowrap">{kz(p.old_price)}</span>}
        </p>
        {!!poupa && <p className="mt-1 text-[12px] font-extrabold leading-tight" style={{ color: RED }}>Poupas {kz(poupa)}</p>}
        <p className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[11px] leading-none text-gray-500">
          {!!p.total_reviews && !!p.rating && (
            <span><span style={{ color: "#F5A623" }}>★</span> {Number(p.rating).toFixed(1)} <span style={{ color: LINK }}>({p.total_reviews})</span></span>
          )}
          <span className="px-1 py-0.5 rounded font-semibold" style={{ background: "#FFF3C4", color: "#6B4E00" }}>Pague na entrega</span>
        </p>
      </div>
    </div>
  );
};

const Fila = ({ items }: { items: P[] }) => (
  <div className="flex gap-3 md:gap-4 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:scroll-px-0 pb-1">
    {items.map((p) => <Cartao key={p.id} p={p} />)}
  </div>
);

// ── Cartões por tema (4 fotos cada) ──────────────────────────────────────
const TEMAS = [
  { titulo: "Canto gaming", cat: "gaming" },
  { titulo: "Equipa a casa", cat: "electrodomesticos" },
  { titulo: "Guarda-roupa", cat: "casacos-hoodies" },
  { titulo: "Som e música", cat: "audio" },
];

const Vitrine = () => {
  const navigate = useNavigate();
  const movel = useDeviceLayout() === "mobile";
  const { data, isError, refetch } = useVitrine();
  const { products = [], cats = [], lojas = [] } = data || {};

  const v = useMemo(() => {
    const porCat = (slug: string) => { const c = cats.find((x) => x.slug === slug); return { c, items: products.filter((p) => c && p.category_id === c.id) }; };
    const ofertas = products.filter((p) => (p.discount_percent || 0) > 0).sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0)).slice(0, 14);
    // Baixo preço: alterna lojas, para não sair tudo da mesma
    const baratos = products.filter((p) => p.price <= 10000);
    const grupos = lojas.map((l) => baratos.filter((p) => p.seller_id === l.id));
    const ate10: P[] = [];
    for (let i = 0; i < 6; i++) grupos.forEach((g) => { if (g[i] && ate10.length < 14) ate10.push(g[i]); });
    const temas = TEMAS.map((t) => ({ ...t, ...porCat(t.cat) })).filter((t) => t.c && t.items.length >= 4);
    // Fila de cada loja: um produto de cada categoria de cada vez
    const filas = lojas.map((l) => {
      const mapa = new Map<string, P[]>();
      products.filter((p) => p.seller_id === l.id).forEach((p) => { const k = p.category_id || ""; mapa.set(k, [...(mapa.get(k) || []), p]); });
      const g = [...mapa.values()]; const out: P[] = [];
      for (let i = 0; i < 12 && out.length < 12; i++) g.forEach((x) => { if (x[i] && out.length < 12) out.push(x[i]); });
      return { l, out };
    }).filter((f) => f.out.length >= 4);
    return { ofertas, ate10, temas, filas };
  }, [products, cats, lojas]);

  if (isError) return (
    <div className="px-3 py-8 text-center">
      <p className="text-[14px] text-[#5d4c40]">Não conseguimos carregar os produtos. Verifica a ligação à internet.</p>
      <button onClick={() => refetch()} className="mt-3 h-11 px-5 rounded-full text-white font-bold text-[14px]" style={{ background: BROWN }}>Tentar de novo</button>
    </div>
  );

  return (
    <>
    {movel && (
      <>
        <HeroMovel lojas={lojas} products={products} />
        <div className="pdp-body relative z-10 -mt-4 rounded-t-lg bg-background px-3 pt-3">
          <Historias lojas={lojas} products={products} className="mb-2" />
          <Vantagens className="grid" />
        </div>
      </>
    )}
    <div className="pdp-body px-3 md:px-0 pt-2 md:pt-4">
      <p className="flex items-center gap-2 mb-2.5 text-[11.5px] font-semibold text-center leading-tight text-[#8a6a50]">
        <span aria-hidden className="h-[3px] flex-1 min-w-[12px] rounded-full bg-[#F97316]" />
        Site de teste: lojas, fotos e preços de exemplo
        <span aria-hidden className="h-[3px] flex-1 min-w-[12px] rounded-full bg-[#F97316]" />
      </p>

      {!movel && <Historias lojas={lojas} products={products} className="mb-3" />}
      {!movel && <Destaque lojas={lojas} />}

      <section className="mt-4 md:mt-6" aria-label="Categorias">
        <Titulo more="Ver todas" onMore={() => navigate("/categorias")}>Categorias</Titulo>
        <div className="grid grid-rows-2 grid-flow-col auto-cols-[84px] md:grid-rows-none md:grid-flow-row md:grid-cols-10 md:auto-cols-auto gap-2 md:gap-3 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0">
          {(cats.length ? cats : Array.from({ length: 10 }, () => null)).map((c, n) => c ? (
            <button key={c.id} onClick={() => navigate(`/categoria/${encodeURIComponent(c.name)}`)} aria-label={c.name} title={c.name}
              className="snap-start block aspect-square rounded-lg overflow-hidden bg-[#F5F3F0] p-1.5 group active:scale-[0.96] transition-transform">
              <img src={c.image_url!} alt="" loading="lazy" className="w-full h-full object-contain transition-transform duration-300 md:group-hover:scale-110" />
            </button>
          ) : <span key={n} className="block aspect-square rounded-lg bg-[#F5F3F0]" />)}
        </div>
      </section>

      <Vantagens className="hidden md:grid md:mt-8" />

      {!data && <div className="h-[260px] mt-6 rounded-2xl bg-[#f4ede4]" />}

      {v.ofertas.length > 0 && (
        <section className="mt-6 md:mt-10">
          <Titulo onMore={() => navigate("/promocoes")}>Preços que baixaram</Titulo>
          <Fila items={v.ofertas} />
        </section>
      )}

      {v.temas.length > 0 && (
        <section className="mt-7 md:mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {v.temas.map((t) => (
            <div key={t.cat} className="rounded-lg border border-gray-200 bg-white p-2">
              <Titulo more="Ver" onMore={() => navigate(`/categoria/${encodeURIComponent(t.c!.name)}`)}>{t.titulo}</Titulo>
              <div className="grid grid-cols-2 gap-2">
                {t.items.slice(0, 4).map((p) => (
                  <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} aria-label={`${p.title}, ${kz(p.price)}`} className="text-left min-w-0">
                    <span className="block w-full aspect-square rounded-lg overflow-hidden bg-[#F5F5F5]">
                      <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" className="w-full h-full object-contain mix-blend-multiply" />
                    </span>
                    <span className="block mt-1 text-[12px] leading-tight text-gray-800 truncate">{p.title}</span>
                    <span className="block mt-0.5 text-[15px] font-extrabold leading-tight" style={{ color: RED }}>{kz(p.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {v.ate10.length > 3 && (
        <section className="mt-7 md:mt-10">
          <Titulo>Até 10 000 Kz</Titulo>
          <Fila items={v.ate10} />
        </section>
      )}

      {v.filas.map(({ l, out }) => (
        <section key={l.id} className="mt-7 md:mt-10">
          <Titulo img={l.logo_url} more="Ver loja" onMore={() => navigate(`/vendedor/${l.id}`)}>{semExemplo(l.name)}</Titulo>
          <Fila items={out} />
        </section>
      ))}
    </div>
    </>
  );
};

export default Vitrine;
