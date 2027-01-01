import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Cartao from "@/components/home/Cartao";
import Montras from "@/components/home/Montras";
import Historias from "@/components/home/Historias";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import { useArrasto } from "@/hooks/useArrasto";
import { getViewedProducts } from "@/lib/recentBrowsing";
import { useVitrine, kz, recorte, semExemplo, paginaLoja, type P, type Loja } from "@/components/home/dados";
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

const BROWN = "#4a2812";
const FLAME = "#E8531F";
const LINK = "#0053E2";
const RED = "#E62E3C";
const display = { fontFamily: "'Space Grotesk', sans-serif" };

// ── Destaque rotativo ────────────────────────────────────────────────────
const SLIDES = [
  ...DEPARTAMENTOS.map((d) => ({
    id: d.slug, dep: d.slug as string | null, para: `/departamento/${d.slug}`, kicker: d.nome, bg: d.fundo, imgs: d.imgs,
    title: ({ electronicos: "A tecnologia que procuras, num só lugar", moda: "Roupa e acessórios para todos os dias", "dep-casa": "Cozinha mais rápida, casa mais prática", "dep-relogios": "Um relógio para cada ocasião", "dep-beleza": "Cuida de ti sem sair de casa", "dep-ferramentas": "Tudo pronto para a obra" } as Record<string, string>)[d.slug],
    cta: `Ver ${d.nome.toLowerCase()}`,
  })),
  { id: "promocoes", dep: null, para: "/promocoes", kicker: "Promoções", bg: "linear-gradient(120deg,#5c0b14,#e0303f)", title: "Preços que baixaram", cta: "Ver promoções", imgs: ["xbox-series-x", "casaco-universitario-vermelho", "estacao-de-energia-portatil"] },
  { id: "vender", dep: null, para: "/criar-loja", kicker: "Para quem vende", bg: "linear-gradient(120deg,#0f3a2a,#1f9360)", title: "Abre a tua loja no Zangu", cta: "Abrir loja", imgs: ["camara-canon-eos-com-lente", "sapatos-pretos-classicos", "headset-gamer-rgb"] },
];

const Destaque = () => {
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const arrasto = useArrasto<HTMLDivElement>();
  const prender = useCallback((el: HTMLDivElement | null) => { ref.current = el; arrasto(el); }, [arrasto]);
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
        ref={prender}
        onScroll={(e) => { const n = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (n !== i) setI(n); }}
        className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide rounded-2xl"
      >
        {SLIDES.map((s, n) => {
          return (
            <button
              key={s.id}
              onClick={() => navigate(s.para)}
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
          <button key={s.id} aria-label={`Ver destaque ${n + 1}`} onClick={() => ir(n)} className="py-1.5">
            <span className="block h-1.5 rounded-full transition-all duration-300" style={{ width: n === i ? 22 : 7, background: n === i ? FLAME : "#dccfc0" }} />
          </button>
        ))}
      </div>
    </div>
  );
};

// ── Banner de topo no telemóvel: ecrã inteiro, com dois produtos e preço ──
const HeroMovel = ({ porDep, products }: { porDep: Map<string, P[]>; products: P[] }) => {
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
          const base = s.dep ? porDep.get(s.dep) || [] : s.id === "promocoes" ? products : [];
          const destaques = base.filter((p) => p.image_url && (s.dep || p.discount_percent))
            .sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0)).slice(s.dep ? 0 : 2, s.dep ? 2 : 4);
          const abrir = () => navigate(s.para);
          return (
            <div key={s.id} className="relative flex-shrink-0 w-full snap-start overflow-hidden h-[500px]" style={{ background: s.bg }}>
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
          <span key={s.id} className="h-1.5 rounded-full bg-white transition-all duration-300" style={{ width: n === i ? 20 : 6, opacity: n === i ? 1 : 0.55 }} />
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

// ── Atalhos arrastáveis ──────────────────────────────────────────────────
const ATALHOS = [
  { t: "Promoções", s: "Preços que baixaram", img: "xbox-series-x", bg: "linear-gradient(140deg,#e0303f,#8c1220)", para: "/promocoes" },
  { t: "Entrega grátis", s: "Nas zonas indicadas", img: "air-fryer-digital-com-pega-dourada", bg: "linear-gradient(140deg,#1f9360,#0d5636)", filtro: "gratis" },
  { t: "Até 10 000 Kz", s: "Cabe no bolso", img: "power-bank-xiaomi", bg: "linear-gradient(140deg,#2f6fe0,#123c8c)", filtro: "barato" },
  { t: "Lojas", s: "Conhece quem vende", img: "mochila-preta", bg: "linear-gradient(140deg,#a8641f,#5a3008)", para: "/vendedores" },
  { t: "Vender", s: "Abre a tua loja", img: "camara-canon-eos-com-lente", bg: "linear-gradient(140deg,#7b449c,#3c1a55)", para: "/criar-loja" },
];

const Atalhos = ({ className = "" }: { className?: string }) => {
  const navigate = useNavigate();
  const arrasto = useArrasto<HTMLDivElement>();
  return (
    <div ref={arrasto} className={`flex gap-2.5 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:scroll-px-0 ${className}`}>
      {ATALHOS.map((a) => (
        <button key={a.t} style={{ background: a.bg }}
          onClick={() => (a.para ? navigate(a.para) : window.dispatchEvent(new CustomEvent("zangu:filtro", { detail: a.filtro })))}
          className="relative snap-start flex-shrink-0 w-[150px] h-[112px] md:w-auto md:flex-1 md:h-[130px] rounded-lg overflow-hidden text-left text-white active:scale-[0.97] transition-transform">
          <span className="relative z-10 block p-2.5">
            <span className="block text-[15px] md:text-[18px] font-extrabold leading-tight" style={display}>{a.t}</span>
            <span className="block text-[11.5px] md:text-[13px] leading-tight text-white/85">{a.s}</span>
          </span>
          <img src={recorte(a.img)} alt="" loading="lazy" draggable={false} className="absolute right-1 bottom-1 w-[74px] h-[64px] md:w-[96px] md:h-[84px] object-contain object-right-bottom drop-shadow-[0_6px_6px_rgba(0,0,0,0.35)]" />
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

const Fila = ({ items }: { items: P[] }) => {
  const arrasto = useArrasto<HTMLDivElement>();
  return (
  <div ref={arrasto} className="flex gap-3 md:gap-4 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:scroll-px-0 pb-1">
    {items.map((p) => <Cartao key={p.id} p={p} />)}
  </div>
  );
};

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
  const { products = [], cats = [], lojas = [], todas = [] } = data || {};
  const [vistosIds] = useState(getViewedProducts);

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
    const vistos = vistosIds.map((id) => products.find((p) => p.id === id)).filter(Boolean).slice(0, 14) as P[];
    // Categorias-mãe são os departamentos; na grelha só entram as outras
    const maes = new Set(cats.map((c) => c.parent_id).filter(Boolean));
    const folhas = cats.filter((c) => c.image_url && !maes.has(c.id));
    const porDep = new Map<string, P[]>();
    DEPARTAMENTOS.forEach((d) => {
      const mae = cats.find((c) => c.slug === d.slug);
      const ids = new Set(cats.filter((c) => mae && (c.parent_id === mae.id || c.id === mae.id)).map((c) => c.id));
      porDep.set(d.slug, products.filter((p) => p.category_id && ids.has(p.category_id)));
    });
    // Três lojas por dia na página inicial; as outras têm vez nos dias seguintes
    const dia = Math.floor(Date.now() / 86400000);
    const deHoje = filas.length <= 3 ? filas : [0, 1, 2].map((i) => filas[(dia * 3 + i) % filas.length]);
    const quantos = (l: Loja) => products.filter((p) => (l.empresa ? p.company_id : p.seller_id) === l.id).length;
    const montras = todas.map((l) => ({ l, n: quantos(l), fotos: products.filter((p) => (l.empresa ? p.company_id : p.seller_id) === l.id).slice(0, 3) }))
      .filter((x) => x.fotos.length === 3);
    return { ofertas, ate10, temas, filas: deHoje, vistos, folhas, porDep, montras };
  }, [products, cats, lojas, todas, vistosIds]);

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
        <HeroMovel porDep={v.porDep} products={products} />
        <div className="pdp-body relative z-10 -mt-4 rounded-t-lg bg-background px-3 pt-3">
          <Historias lojas={lojas} products={products} className="mb-2" />
          <Atalhos className="mb-2.5" />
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

      {!movel && (
        <nav aria-label="Departamentos" className="flex flex-wrap gap-x-7 gap-y-1 mb-3 text-[15px] font-bold" style={{ color: BROWN }}>
          {DEPARTAMENTOS.map((d) => (
            <button key={d.slug} onClick={() => navigate(`/departamento/${d.slug}`)} className="h-10 border-b-[3px] border-transparent hover:border-[#F97316]">{d.nome}</button>
          ))}
          <button onClick={() => navigate("/promocoes")} className="h-10 border-b-[3px] border-transparent hover:border-[#F97316]">Promoções</button>
        </nav>
      )}
      {!movel && <Historias lojas={lojas} products={products} className="mb-3" />}
      {!movel && <Destaque />}
      {!movel && <Atalhos className="mt-3" />}

      <section className="mt-4 md:mt-6" aria-label="Categorias">
        <Titulo more="Ver todas" onMore={() => navigate("/categorias")}>Categorias</Titulo>
        <div className="grid grid-rows-2 grid-flow-col auto-cols-[84px] md:grid-rows-none md:grid-flow-row md:grid-cols-10 md:auto-cols-auto gap-2 md:gap-3 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0">
          {(v.folhas.length ? v.folhas : Array.from({ length: 10 }, () => null)).map((c, n) => c ? (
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

      {v.vistos.length > 1 && (
        <section className="mt-7 md:mt-10">
          <Titulo more="Ver" onMore={() => navigate(`/produto/${v.vistos[0].id}`)}>Vistos recentemente</Titulo>
          <Fila items={v.vistos} />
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

      {v.montras.length > 1 && (
        <section className="mt-7 md:mt-10">
          <Titulo onMore={() => navigate("/vendedores")}>Lojas e vendedores</Titulo>
          <Montras items={v.montras} />
        </section>
      )}

      {v.filas.map(({ l, out }) => (
        <section key={l.id} className="mt-7 md:mt-10">
          <Titulo img={l.logo_url} more="Ver loja" onMore={() => navigate(paginaLoja(l))}>{semExemplo(l.name)}</Titulo>
          <Fila items={out} />
        </section>
      ))}
    </div>
    </>
  );
};

export default Vitrine;
