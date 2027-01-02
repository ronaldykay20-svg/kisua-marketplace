import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Estante from "@/components/ebook/Estante";
import FaixaDestaque from "./FaixaDestaque";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronLeft, ChevronRight, LayoutGrid, Percent, Plane, Store, Tag, Truck, Wallet } from "lucide-react";
import Cartao from "@/components/home/Cartao";
import Estendal, { tomDe } from "@/components/home/Estendal";
import QuandoPerto from "@/components/home/QuandoPerto";
import VideoVendedor from "@/components/home/VideoVendedor";
import Montras from "@/components/home/Montras";
import Capa from "@/components/home/Capa";
import Kits from "@/components/home/Kits";
import Feed, { type Intervalo } from "@/components/home/Feed";
import Espreitar from "@/components/home/Espreitar";
import Blocos from "@/components/home/Blocos";
import { Banner } from "@/components/home/Cenas";
import Bolso from "@/components/home/Bolso";
import BotaoFoto from "@/components/BotaoFoto";
import FaixaOfertas from "@/components/home/FaixaOfertas";
import Historias from "@/components/home/Historias";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import { useArrasto } from "@/hooks/useArrasto";
import { getViewedProducts } from "@/lib/recentBrowsing";
import { useVitrine, kz, recorte, type P, type Loja, type Cat } from "@/components/home/dados";
import { useDeviceLayout } from "@/hooks/useDeviceLayout";
import { useColunas } from "@/hooks/useColunas";
import entregaMotaImg from "@/assets/product-page/entrega-mota.webp";
import payEntregaImg from "@/assets/product-page/entrega-dinheiro.webp";
import garantiaImg from "@/assets/product-badges/garantia.webp";
import suporteImg from "@/assets/product-badges/suporte.webp";
import { IMPORTA_LIGADO } from "@/components/importa/ligado";
import { cartoesDe, useDadosBanner } from "@/components/home/cartoesBanner";

// ─────────────────────────────────────────────────────────────────────────
// Vitrine da página inicial: destaque rotativo, categorias com imagem,
// ofertas, roupa com desconto num fio, filas por tema e por tipo. Os produtos e as
// categorias vêm todos da base de dados; só os textos e as imagens do
// destaque rotativo estão escritos aqui.
// ─────────────────────────────────────────────────────────────────────────

const BROWN = "#4a2812";
const FLAME = "#E8531F";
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
                <span className="inline-flex w-fit items-center gap-1 mt-3.5 md:mt-6 h-11 px-5 rounded-[4px] bg-white text-[14px] font-bold" style={{ color: BROWN }}>
                  {s.cta} <ChevronRight className="w-4 h-4" />
                </span>
              </div>
              <div className="absolute inset-x-3 bottom-3 h-[138px] md:inset-x-auto md:right-10 md:bottom-0 md:top-0 md:h-auto md:w-[52%] flex items-end md:items-center justify-center gap-3 md:gap-6">
                {s.imgs.map((im, k) => (
                  <img key={im} src={recorte(im)} alt="" loading={n === 0 ? "eager" : "lazy"} {...(n === 0 ? { fetchpriority: "high" } : {})}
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
const HeroMovel = ({ porDep, products, cats }: { porDep: Map<string, P[]>; products: P[]; cats: Cat[] }) => {
  const navigate = useNavigate();
  const { data: banner, isError: semBanner } = useDadosBanner();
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
          // Enquanto não chegam, ficam dois espaços em branco (sem trocar à vista).
          const cartoes = s.id === "vender" ? [] : banner || semBanner ? cartoesDe(s.id, banner, cats, base).filter(Boolean) : [null, null];
          const abrir = () => navigate(s.para);
          return (
            <div key={s.id} className="relative flex-shrink-0 w-full snap-start overflow-hidden h-[500px]" style={{ background: s.bg }}>
              <span aria-hidden className="absolute -right-24 top-16 w-[340px] h-[340px] rounded-full bg-white/10" />
              <span aria-hidden className="absolute -left-20 bottom-10 w-[260px] h-[260px] rounded-full bg-black/10" />
              <button onClick={abrir} aria-label={s.cta} className="absolute inset-x-2 top-[104px] h-[180px] flex items-end justify-center gap-1">
                {s.imgs.map((im, k) => (
                  <img key={im} src={recorte(im)} alt="" loading={n === 0 ? "eager" : "lazy"} {...(n === 0 ? { fetchpriority: "high" } : {})}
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
                {cartoes.map((c, k) => (c ? (
                  <button key={c.id} onClick={() => navigate(c.para)} className="relative min-w-0 rounded-[4px] bg-white p-1 flex flex-col"
                    aria-label={c.tipo === "produto" ? `${c.nome}, ${kz(c.preco!)}` : `Categoria ${c.nome}`}>
                    <img src={c.img} alt="" loading={n === 0 ? "eager" : "lazy"} className="w-full aspect-[3/4] object-contain" />
                    {c.tipo === "produto"
                      ? <span className="block text-center text-[12px] font-extrabold whitespace-nowrap" style={{ color: FLAME }}>{kz(c.preco!)}</span>
                      : <span className="block text-center text-[11.5px] font-extrabold leading-[1.15] line-clamp-2" style={{ color: BROWN }}>{c.nome}</span>}
                  </button>
                ) : <span key={k} aria-hidden className="block rounded-[4px] bg-white/25 aspect-[3/5]" />))}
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

const Vantagens = ({ className = "", fino = false }: { className?: string; fino?: boolean }) => {
  const navigate = useNavigate();
  // No computador é uma tira baixa, para o espaço ficar para os produtos
  if (fino) return (
    <div className={`grid grid-cols-4 rounded-[8px] border border-[#F1E3CF] bg-[#FFF8EC] divide-x divide-[#F1E3CF] ${className}`}>
      {VANTAGENS.map((v) => (
        <button key={v.t} onClick={() => navigate(v.para)} className="flex items-center justify-center gap-3 h-[68px] px-3 text-left hover:bg-[#FFF1D9] transition-colors">
          <img src={v.img} alt="" draggable={false} className="w-[64px] h-[54px] object-contain mix-blend-multiply flex-shrink-0" />
          <span className="min-w-0">
            <span className="block text-[14.5px] font-extrabold leading-tight truncate" style={{ color: BROWN }}>{v.t}</span>
            <span className="block text-[12.5px] leading-tight text-[#75665a] truncate">{v.s}</span>
          </span>
        </button>
      ))}
    </div>
  );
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

// ── Atalhos em forma de fichas arrastáveis ───────────────────────────────
const filtrar = (f: string) => window.dispatchEvent(new CustomEvent("zangu:filtro", { detail: f }));

const Atalhos = ({ className = "" }: { className?: string }) => {
  const navigate = useNavigate();
  const arrasto = useArrasto<HTMLDivElement>();
  const fichas = [
    ...(IMPORTA_LIGADO ? [{ t: "Importa Connosco", Icone: Plane, cor: "#0053E2", abrir: () => navigate("/importa-connosco") }] : []),
    { t: "Promoções", Icone: Percent, cor: "#E62E3C", abrir: () => navigate("/promocoes") },
    { t: "Entrega grátis", Icone: Truck, cor: "#158A4A", abrir: () => filtrar("gratis") },
    { t: "Até 10 000 Kz", Icone: Wallet, cor: "#0053E2", abrir: () => filtrar("barato") },
    { t: "Lojas", Icone: Store, cor: "#A8641F", abrir: () => navigate("/vendedores") },
    { t: "Vender", Icone: Tag, cor: "#7B449C", abrir: () => navigate("/criar-loja") },
  ];
  return (
    <div ref={arrasto} className={`flex gap-2 overflow-x-auto scrollbar-hide -mx-3 px-3 py-1 md:mx-0 md:px-0 ${className}`}>
      <button onClick={() => navigate("/categorias")} aria-label="Todas as categorias" className="flex-shrink-0 w-11 h-11 rounded-full border border-[#E5DACB] bg-white flex items-center justify-center">
        <LayoutGrid className="w-5 h-5 text-[#2B1A10]" />
      </button>
      <BotaoFoto className="flex-shrink-0 inline-flex items-center gap-2 h-11 pl-2 pr-4 rounded-[4px] border border-[#2B1A10] bg-[#2B1A10] text-[13.5px] font-bold text-white active:scale-95 transition-transform">
        <span className="w-7 h-7 rounded-full flex items-center justify-center bg-[#E8531F]"><Camera className="w-4 h-4 text-white" /></span>
        Procurar por foto
      </BotaoFoto>
      {fichas.map((f) => (
        <button key={f.t} onClick={f.abrir} className="flex-shrink-0 inline-flex items-center gap-2 h-11 pl-2 pr-4 rounded-[4px] border border-[#E5DACB] bg-white text-[13.5px] font-bold text-[#2B1A10] active:scale-95 transition-transform">
          <span className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: f.cor }}><f.Icone className="w-4 h-4 text-white" /></span>
          {f.t}
        </button>
      ))}
    </div>
  );
};

// ── Cabeçalho de secção ──────────────────────────────────────────────────
const Titulo = ({ children, sub, img, onMore, more = "Ver tudo" }: { children: React.ReactNode; sub?: string; img?: string | null; onMore?: () => void; more?: string }) => (
  <div className="flex items-start gap-2.5 mb-2.5">
    {img && <img src={img} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover flex-shrink-0 border border-[#E5DACB]" />}
    <div className="min-w-0 flex-1">
      <h2 className="text-[20px] md:text-[26px] font-extrabold leading-tight text-[#14100c]" style={display}>{children}</h2>
      {sub && <p className="mt-0.5 text-[13.5px] md:text-[15px] leading-snug text-gray-500">{sub}</p>}
    </div>
    {onMore && (
      <button onClick={onMore} className="flex-shrink-0 h-8 text-[13.5px] font-semibold underline underline-offset-2 text-[#14100c]">{more}</button>
    )}
  </div>
);

// Ordem pela qual os tipos aparecem; os que faltam vêm depois, do maior para o menor
const ORDEM_TIPOS = ["relogios", "calcado", "audio", "casacos-hoodies", "electrodomesticos", "malas-acessorios", "smartwatches", "computadores", "t-shirts-camisas", "calcas-calcoes", "ferramentas", "gaming", "tv-projeccao", "vestidos-saias"];

// ── Temas: banner em cena + fila de produtos ─────────────────────────────
const TEMAS = [
  { id: "gaming", titulo: "Poupa no teu canto gaming", h: "Melhora o teu canto", s: "De comandos a auriculares.", cats: ["gaming", "computadores", "audio"], para: "/departamento/electronicos",
    imgs: ["portatil-fino-prateado", "xbox-series-x", "headset-gamer-rgb"], parede: "linear-gradient(160deg,#0f2b22,#24523f)", mesa: "linear-gradient(180deg,#6a4427,#3a2414)" },
  { id: "cozinha", titulo: "O essencial da cozinha", h: "Feito em casa, com gosto", s: "Panelas, máquinas e mais.", cats: ["cozinha", "electrodomesticos"], para: "/departamento/dep-casa",
    imgs: ["air-fryer-digital-com-pega-dourada", "panela-em-inox-com-tampa", "chaleira-electrica-vermelha"], parede: "linear-gradient(180deg,#7f95ad,#a8bccd)", azulejo: true, mesa: "linear-gradient(180deg,#d6a970,#a87844)" },
  { id: "moda", titulo: "Roupa para todos os dias", h: "Entra no estilo", s: "Casacos, vestidos, calçado e mais.", cats: ["casacos-hoodies", "vestidos-saias", "calcado", "t-shirts-camisas"], para: "/departamento/moda",
    imgs: ["casaco-universitario-vermelho", "hoodie-bege", "sapatos-pretos-classicos"], parede: "linear-gradient(160deg,#d9c7b0,#f2e7d8)", claro: true, mesa: "linear-gradient(180deg,#b98a5a,#8e623b)" },
  { id: "beleza", titulo: "Cuida de ti em casa", h: "Para o teu cuidado", s: "Perfumes, maquilhagem e cabelo.", cats: ["beleza-higiene", "cuidado-pessoal"], para: "/departamento/dep-beleza",
    imgs: ["secador-de-cabelo-preto-e-vermelho", "perfume-bleu", "batom-vermelho"], parede: "linear-gradient(160deg,#eeb9c2,#fbe4e6)", claro: true, mesa: "linear-gradient(180deg,#d9c3ad,#b39879)" },
];

// Fila de cartões, com um último botão opcional para ver o resto.
// No computador cabem cartões inteiros (nunca um cortado a meio); há setas
// para avançar e, se forem poucos, um convite ocupa o resto da linha.
const Fila = ({ items, fim }: { items: P[]; fim?: { t: string; abrir: () => void } }) => {
  const navigate = useNavigate();
  const grande = useDeviceLayout() !== "mobile";
  const arrasto = useArrasto<HTMLDivElement>();
  const [medir, cols] = useColunas(190, 16);
  const caixa = useRef<HTMLDivElement | null>(null);
  const prender = useCallback((el: HTMLDivElement | null) => { caixa.current = el; arrasto(el); medir(el); }, [arrasto, medir]);
  const total = items.length + (fim ? 1 : 0);
  const sobra = grande && cols ? Math.max(0, cols - total) : 0;
  const passar = (d: number) => caixa.current?.scrollBy({ left: d * (caixa.current.clientWidth + 16), behavior: "smooth" });
  const seta = "hidden md:flex absolute top-[34%] z-10 w-11 h-11 rounded-full bg-white border border-[#EADFD0] shadow-lg items-center justify-center text-[#2B1A10] hover:bg-[#FFF6EC]";
  return (
    <div className="relative group/fila">
      <div ref={prender} style={grande && cols ? ({ "--w": `calc((100% - ${(cols - 1) * 16}px) / ${cols})` } as React.CSSProperties) : undefined}
        className="flex items-start gap-3 md:gap-4 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:scroll-px-0 pb-1">
        {items.map((p) => <Cartao key={p.id} p={p} />)}
        {fim && (
          <button onClick={fim.abrir} className="flex-shrink-0 w-[120px] md:w-[var(--w,150px)] aspect-[3/4] snap-start rounded-[6px] bg-[#F6F2EC] flex flex-col items-center justify-center gap-2.5 px-2 text-center text-[13.5px] font-extrabold" style={{ color: BROWN }}>
            <span className="w-10 h-10 rounded-full bg-white flex items-center justify-center"><ChevronRight className="w-5 h-5" /></span>
            {fim.t}
          </button>
        )}
        {sobra > 0 && (
          <button onClick={() => navigate("/categorias")} className="hidden md:flex self-stretch flex-shrink-0 flex-col items-center justify-center gap-2 rounded-xl text-white text-center px-4"
            style={{ width: `calc((100% - ${(cols - 1) * 16}px) / ${cols} * ${sobra} + ${(sobra - 1) * 16}px)`, background: "linear-gradient(135deg,#2B1A10 0%,#5a2f12 60%,#a8501c 100%)" }}>
            <span className="text-[19px] font-extrabold leading-tight">Ver mais</span>
            <span className="text-[13px] font-semibold underline underline-offset-4">Categorias</span>
          </button>
        )}
      </div>
      {grande && cols > 0 && total > cols && (
        <>
          <button type="button" aria-label="Anteriores" onClick={() => passar(-1)} className={`${seta} -left-3 opacity-0 group-hover/fila:opacity-100 focus:opacity-100`}><ChevronLeft className="w-5 h-5" /></button>
          <button type="button" aria-label="Mais produtos" onClick={() => passar(1)} className={`${seta} -right-3`}><ChevronRight className="w-5 h-5" /></button>
        </>
      )}
    </div>
  );
};

// Roupa que entra no fio, e a cor da etiqueta de cada tipo de peça
const ROUPA = ["casacos-hoodies", "t-shirts-camisas", "calcas-calcoes", "vestidos-saias", "roupa-interior"];
const TOM_ROUPA: Record<string, string> = { "casacos-hoodies": "casacos-hoodies", "t-shirts-camisas": "relogios", "calcas-calcoes": "computadores", "vestidos-saias": "beleza", "roupa-interior": "cozinha" };

// Um produto de cada categoria de cada vez, para não saírem todos iguais
const variar = (items: P[], n: number) => {
  const mapa = new Map<string, P[]>();
  items.forEach((p) => { const k = p.category_id || ""; const g = mapa.get(k); if (g) g.push(p); else mapa.set(k, [p]); });
  const g = [...mapa.values()]; const out: P[] = [];
  for (let i = 0; out.length < Math.min(n, items.length); i++) g.forEach((x) => { if (x[i] && out.length < n) out.push(x[i]); });
  return out;
};

// No computador o tema ocupa o ecrã em duas metades: a cena de um lado e os
// produtos do outro, trocando de lado de tema para tema.
const TemaDividido = ({ t, trocado }: { t: (typeof TEMAS)[number] & { itens: P[]; pecas: (P | undefined)[]; desde: number }; trocado: boolean }) => {
  const navigate = useNavigate();
  const [medir, cols] = useColunas(180, 16);
  const n = cols || 4;
  const quantos = t.itens.length >= n * 2 ? n * 2 : Math.min(n, t.itens.length);
  return (
    <div className={`grid gap-6 ${trocado ? "grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"}`}>
      <div className={`min-w-0 ${trocado ? "order-2" : ""}`}><Banner c={t} alto /></div>
      <div className="min-w-0">
        <Titulo sub={t.s} onMore={() => navigate(t.para)}>{t.h}</Titulo>
        <div ref={medir} className="grid gap-x-4 gap-y-5" style={{ gridTemplateColumns: `repeat(${Math.min(n, quantos)}, minmax(0, 1fr))`, "--w": "100%" } as React.CSSProperties}>
          {t.itens.slice(0, quantos).map((p) => <Cartao key={p.id} p={p} />)}
        </div>
      </div>
    </div>
  );
};

interface PropsPC {
  antes?: React.ReactNode;     // logo antes da lista sem fim
  lateral?: React.ReactNode;   // coluna de publicidade ao lado da lista
  anuncios?: Intervalo[];      // banners do painel, à vez com as secções
}

const Vitrine = ({ antes, lateral, anuncios = [] }: PropsPC) => {
  const navigate = useNavigate();
  const aparelho = useDeviceLayout();
  const movel = aparelho === "mobile";
  const pc = aparelho === "desktop";
  const { data, isError, refetch } = useVitrine();
  const { products = [], cats = [], lojas = [], todas = [] } = data || {};
  const [vistosIds] = useState(getViewedProducts);
  const [quantosTipos, setQuantosTipos] = useState(6);
  const [medirCats, colsCats] = useColunas(128, 12);

  const v = useMemo(() => {
    const porDesconto = products.filter((p) => (p.discount_percent || 0) > 0).sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0));
    const gratis = products.filter((p) => p.free_shipping);
    const baratos = products.filter((p) => p.price <= 10000);
    const blocos = {
      promo: porDesconto.slice(0, 4),
      gratis: variar(gratis, 4),
      barato: variar(baratos, 4),
      novos: variar(products.slice(0, 60), 4),
    };
    const temas = TEMAS.map((t) => {
      const ids = new Set(cats.filter((c) => t.cats.includes(c.slug)).map((c) => c.id));
      const itens = products.filter((p) => p.category_id && ids.has(p.category_id));
      // O produto de cada imagem do banner, pelo nome do ficheiro
      const pecas = t.imgs.map((im) => products.find((p) => p.image_url?.endsWith(`/${im}.webp`)));
      return { ...t, pecas, itens: variar(itens, 12), desde: itens.length ? Math.min(...itens.map((p) => Number(p.price))) : 0 };
    }).filter((t) => t.itens.length >= 4);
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
    // Um estendal por tipo de produto, os mais vendidos primeiro
    const lugar = (slug: string) => { const i = ORDEM_TIPOS.indexOf(slug); return i < 0 ? 99 : i; };
    const tipos = cats.filter((c) => !maes.has(c.id)).map((c) => {
      const itens = products.filter((p) => p.category_id === c.id).sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));
      const precos = itens.map((p) => Number(p.price));
      return { c, total: itens.length, itens: itens.slice(0, 10), min: Math.min(...precos), max: Math.max(...precos) };
    }).filter((t) => t.total >= 4).sort((a, b) => lugar(a.c.slug) - lugar(b.c.slug) || b.total - a.total);
    const slugDe = new Map(cats.map((c) => [c.id, c.slug]));
    const fio = porDesconto.filter((p) => ROUPA.includes(slugDe.get(p.category_id || "") || ""));
    const quantos = (l: Loja) => products.filter((p) => (l.empresa ? p.company_id : p.seller_id) === l.id).length;
    const montras = todas.map((l) => ({ l, n: quantos(l), fotos: products.filter((p) => (l.empresa ? p.company_id : p.seller_id) === l.id).slice(0, 3) }))
      .filter((x) => x.fotos.length === 3);
    const ofertas = variar(porDesconto, 14);
    return { blocos, temas, tipos, slugDe, fio, vistos, folhas, porDep, montras, ofertas };
  }, [products, cats, todas, vistosIds]);

  if (isError) return (
    <div className="px-3 py-8 text-center">
      <p className="text-[14px] text-[#5d4c40]">Não conseguimos carregar os produtos. Verifica a ligação à internet.</p>
      <button onClick={() => refetch()} className="mt-3 h-11 px-5 rounded-[4px] text-white font-bold text-[14px]" style={{ background: BROWN }}>Tentar de novo</button>
    </div>
  );

  const blocos = [
    { titulo: "Promoções a não perder", fundo: "#FFF3C4", itens: v.blocos.promo, ver: () => navigate("/promocoes") },
    { titulo: "Com entrega grátis", fundo: "#DFF3E6", itens: v.blocos.gratis, ver: () => filtrar("gratis") },
    { titulo: "Cabe no bolso", fundo: "#E2ECFD", itens: v.blocos.barato, ver: () => filtrar("barato") },
    { titulo: "Acabaram de chegar", fundo: "#FDE8D7", itens: v.blocos.novos, ver: () => filtrar("tudo") },
  ].filter((b) => b.itens.length >= 3);

  const fila = (items: P[], fim?: { t: string; abrir: () => void }) => <Fila items={items} fim={fim} />;

  const tema = (t: (typeof v.temas)[number]) => (
    <QuandoPerto key={t.id} id={`tema-${t.id}`} altura={640}>
      <section className="mt-6 md:mt-10">
        {pc ? <TemaDividido t={t} trocado={v.temas.indexOf(t) % 2 === 1} /> : (
          <>
            <Banner c={t} />
            <div className="mt-4">
              <Titulo sub={t.s} onMore={() => navigate(t.para)}>{t.h}</Titulo>
              {fila(t.itens)}
            </div>
          </>
        )}
      </section>
    </QuandoPerto>
  );
  const [primeiro, segundo, ...resto] = v.temas;

  const secFio = v.fio.length >= 3 && (
    <section className="mt-7 md:mt-10" aria-label="Roupas no fio">
      <Titulo sub={`Roupa com desconto · ${v.fio.length} peças`} more="Ver promoções" onMore={() => navigate("/promocoes")}>Roupas no fio</Titulo>
      <Estendal items={v.fio.slice(0, 14)} tom={(p) => tomDe(TOM_ROUPA[v.slugDe.get(p.category_id || "") || ""] || "moda")} />
    </section>
  );
  const secBlocos = blocos.length > 0 && <section className="mt-6 md:mt-10"><Blocos blocos={blocos} /></section>;
  const secLivraria = <Estante className="mt-6 md:mt-10" />;
  const secVideo = <VideoVendedor className="mt-7 md:mt-10" cabecalho={<Titulo sub="Vê o produto na mão antes de comprar">Visto em vídeo</Titulo>} />;
  const secVistos = v.vistos.length > 1 && (
    <section className="mt-6 md:mt-10">
      <Titulo more="Ver" onMore={() => navigate(`/produto/${v.vistos[0].id}`)}>Continua de onde paraste</Titulo>
      {fila(v.vistos)}
    </section>
  );
  const secBolso = data && <section className="mt-6 md:mt-10"><Bolso products={products} cats={cats} /></section>;
  const secMontras = v.montras.length > 1 && (
    <section className="mt-7 md:mt-10">
      <Titulo sub="Quem vende no Zangu." onMore={() => navigate("/vendedores")}>Lojas e vendedores</Titulo>
      <Montras items={v.montras} />
    </section>
  );
  const secTipo = (t: (typeof v.tipos)[number]) => {
    const abrir = () => navigate(`/categoria/${t.c.slug}`);
    return (
      <QuandoPerto key={t.c.id} id={`tipo-${t.c.id}`} altura={340}>
        <section className="mt-7 md:mt-10" aria-label={t.c.name}>
          <Titulo sub={`${t.total} modelos · ${t.min === t.max ? kz(t.min) : `${kz(t.min).replace(" Kz", "")} a ${kz(t.max)}`}`} more="Ver todos" onMore={abrir}>{t.c.name}</Titulo>
          {fila(t.itens, t.total > t.itens.length ? { t: `Mais ${t.total - t.itens.length}`, abrir } : undefined)}
        </section>
      </QuandoPerto>
    );
  };

  // No computador: banner do painel, secção, banner, secção…
  const seccoes: Intervalo[] = pc ? ([
    ["vistos", secVistos], ["fio", secFio], ["blocos", secBlocos], ["livraria", secLivraria], ["video", secVideo],
    ["tema1", primeiro && tema(primeiro)], ["bolso", secBolso], ["tema2", segundo && tema(segundo)],
    ["montras", secMontras], ...resto.map((t) => [t.id, tema(t)]), ...v.tipos.map((t) => [t.c.id, secTipo(t)]),
  ] as [string, React.ReactNode][]).filter(([, el]) => !!el).map(([id, el]) => ({ id, el })) : [];
  const intervalos: Intervalo[] = [];
  for (let i = 0; i < Math.max(anuncios.length, seccoes.length); i++) {
    if (anuncios[i]) intervalos.push(anuncios[i]);
    if (seccoes[i]) intervalos.push(seccoes[i]);
  }

  return (
    <>
    {movel && (
      <>
        <HeroMovel porDep={v.porDep} products={products} cats={cats} />
        <div className="pdp-body relative z-10 -mt-4 rounded-t-lg bg-background px-3 pt-3">
          <FaixaOfertas items={v.ofertas} className="-mx-3 mb-2" />
          <Atalhos className="mb-2" />
          <Historias lojas={lojas} products={products} className="mb-2" />
          <Vantagens className="grid" />
        </div>
      </>
    )}
    <div className="pdp-body px-3 md:px-0 pt-2 md:pt-4">
      <p className="flex items-center gap-2 mb-2.5 text-[11.5px] font-semibold text-center leading-tight text-[#8a6a50]">
        <span aria-hidden className="h-[3px] flex-1 min-w-[12px] rounded-full bg-[#F97316]" />
        Site de teste: lojas, fotos, preços e vendas de exemplo
        <span aria-hidden className="h-[3px] flex-1 min-w-[12px] rounded-full bg-[#F97316]" />
      </p>

      {pc ? (data ? <Capa porDep={v.porDep} products={products} ofertas={v.ofertas} /> : <div className="h-[440px] 2xl:h-[500px] rounded-[10px] bg-[#f4ede4]" />) : !movel && <Destaque />}
      {!movel && <Vantagens fino={pc} className={pc ? "mt-4" : "grid mt-4"} />}
      {!movel && <FaixaDestaque className="mt-4" />}
      {!movel && <Historias lojas={lojas} products={products} className="mt-4" />}
      {!movel && !pc && <FaixaOfertas items={v.ofertas} className="mt-3" />}

      {movel && <FaixaDestaque className="mt-4" />}

      <section className="mt-4 md:mt-6" aria-label="Categorias">
        <Titulo more="Ver todas" onMore={() => navigate("/categorias")}>Categorias</Titulo>
        <div ref={medirCats} style={!movel && colsCats ? { gridTemplateColumns: `repeat(${colsCats}, minmax(0, 1fr))` } : undefined}
          className={`grid grid-rows-2 grid-flow-col auto-cols-[84px] md:grid-rows-none md:grid-flow-row md:auto-cols-auto gap-2 md:gap-3 snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 ${pc ? "" : "overflow-x-auto scrollbar-hide"}`}>
          {pc && colsCats && v.folhas.length >= colsCats
            ? <Espreitar folhas={v.folhas.slice(0, Math.floor(v.folhas.length / colsCats) * colsCats)} products={products} cols={colsCats} />
            : (v.folhas.length ? (!movel && colsCats && v.folhas.length >= colsCats ? v.folhas.slice(0, Math.floor(v.folhas.length / colsCats) * colsCats) : v.folhas) : Array.from({ length: 10 }, () => null)).map((c, n) => c ? (
            <button key={c.id} onClick={() => navigate(`/categoria/${c.slug}`)} aria-label={c.name} title={c.name}
              className="snap-start block aspect-square rounded-lg overflow-hidden bg-[#F5F3F0] p-1.5 group active:scale-[0.96] transition-transform">
              <img src={c.image_url!} alt="" loading="lazy" className="w-full h-full object-contain transition-transform duration-300 md:group-hover:scale-110" />
            </button>
          ) : <span key={n} className="block aspect-square rounded-lg bg-[#F5F3F0]" />)}
        </div>
      </section>

      {!data && <div className="h-[260px] mt-6 rounded-lg bg-[#f4ede4]" />}

      {pc ? data && (
        <>
          <div className="mt-8"><Kits products={products} cats={cats} /></div>
          {antes}
          <div className={lateral ? "grid grid-cols-[minmax(0,1fr)_300px] gap-5 mt-10" : "mt-10"}>
            <div className="min-w-0"><Feed products={products} cats={cats} lojas={todas} intervalos={intervalos} /></div>
            {lateral}
          </div>
        </>
      ) : (
        <>
          {secBlocos}
          {secLivraria}
          {secFio}
          {secVideo}
          {secVistos}
          {primeiro && tema(primeiro)}
          {secBolso}
          {segundo && tema(segundo)}
          {secMontras}
          {resto.map(tema)}
          {v.tipos.slice(0, quantosTipos).map(secTipo)}
          {v.tipos.length > quantosTipos && (
            <button onClick={() => setQuantosTipos((q) => q + 6)} className="mt-4 w-full md:max-w-[420px] md:mx-auto flex items-center justify-center h-12 rounded-[4px] border-2 text-[14.5px] font-extrabold" style={{ borderColor: BROWN, color: BROWN }}>
              Mostrar mais tipos de produtos
            </button>
          )}
        </>
      )}
    </div>
    </>
  );
};

export default Vitrine;
