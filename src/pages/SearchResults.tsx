import Carro from "@/components/Carro";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Camera, ChevronDown, Crop, LayoutGrid, List, Plus, Search, ShoppingCart, Star, X } from "lucide-react";
import Cartao, { useComprar } from "@/components/home/Cartao";
import BotaoFoto from "@/components/BotaoFoto";
import { useVitrine, useCatalogo, kz, semExemplo, paginaLoja, type P, type Loja } from "@/components/home/dados";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { trackSearchQuery, getSearchQueries } from "@/lib/recentBrowsing";
import { procurar } from "@/lib/busca";
import { analisar, type Analise } from "@/lib/visual/pesquisa";
import { aoDescarregar } from "@/lib/visual/modelo";
import Recortar from "@/components/busca/Recortar";
import { NOMES_COR, AMOSTRA_COR, corPrincipal } from "@/lib/visual/descritor";
import { tipoDe } from "@/lib/visual/tipos";

// ─────────────────────────────────────────────────────────────────────────
// Resultados de pesquisa, por palavras ou por foto.
// ─────────────────────────────────────────────────────────────────────────

const BROWN = "#4a2812";
const display = { fontFamily: "'Space Grotesk', sans-serif" };
const FAIXAS: [number, number, string][] = [
  [0, 5000, "5 mil"], [5000, 10000, "10 mil"], [10000, 20000, "20 mil"], [20000, 35000, "35 mil"],
  [35000, 60000, "60 mil"], [60000, 100000, "100 mil"], [100000, 250000, "250 mil"], [250000, Infinity, "mais"],
];
const ORDENS = [
  ["rel", "Mais relevantes"], ["baixo", "Preço: do mais baixo"], ["alto", "Preço: do mais alto"],
  ["vendidos", "Mais vendidos"], ["avaliacao", "Melhor avaliados"],
] as const;

const faixaDe = (preco: number) => FAIXAS.findIndex(([a, b]) => preco > a && preco <= b);

const Grelha = ({ itens }: { itens: P[] }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-x-2.5 gap-y-5">
    {itens.map((p) => <Cartao key={p.id} p={p} grelha />)}
  </div>
);

const Linha = ({ p }: { p: P }) => {
  const navigate = useNavigate();
  const { comprar, ocupado } = useComprar(p.id);
  return (
    <div data-produto role="link" tabIndex={0} onClick={() => navigate(`/produto/${p.id}`)} className="flex gap-3 py-3 cursor-pointer">
      <div className="w-[118px] h-[118px] flex-shrink-0 rounded-md bg-[#F5F5F5] overflow-hidden">
        <img src={p.image_url || "/placeholder.svg"} alt={p.title} loading="lazy" className="w-full h-full object-contain mix-blend-multiply" />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-[14.5px] leading-snug text-gray-800 line-clamp-2">{p.title}</h3>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-[19px] font-extrabold" style={{ color: p.discount_percent ? "#E62E3C" : "#111" }}>{kz(p.price)}</span>
          {!!p.old_price && <span className="text-[12.5px] text-gray-500 line-through">{kz(p.old_price)}</span>}
          {!!p.discount_percent && <span className="text-[11.5px] font-extrabold text-white px-1.5 rounded" style={{ background: "#2B1A10" }}>-{p.discount_percent}%</span>}
        </p>
        {p.zonaGratis && <p className="mt-0.5 text-[12.5px] font-extrabold text-[#158A4A]">Entrega grátis {p.zonaGratis.charAt(0).toLowerCase() + p.zonaGratis.slice(1)}</p>}
        <p className="mt-0.5 flex items-center gap-2 text-[12px] text-gray-500">
          {!!p.sales_count && <span>{p.sales_count} vendidos</span>}
          {!!p.total_reviews && !!p.rating && <span><span className="text-[#F5A623]">★</span> {Number(p.rating).toFixed(1)} ({p.total_reviews})</span>}
        </p>
        <button onClick={comprar} disabled={ocupado} className="mt-1.5 inline-flex items-center gap-1 h-8 px-3.5 rounded-[4px] border border-[#2b2b2b] text-[12.5px] font-bold">
          <Plus className="w-3.5 h-3.5" />Adicionar
        </button>
      </div>
    </div>
  );
};

// Três respostas rápidas para quem não quer percorrer tudo
const Decidir = ({ itens }: { itens: P[] }) => {
  const navigate = useNavigate();
  const usados = new Set<string>();
  const escolher = (t: string, cor: string, ordem: (a: P, b: P) => number, filtro: (p: P) => boolean = () => true) => {
    const p = itens.filter((x) => !usados.has(x.id) && filtro(x)).sort(ordem)[0];
    if (p) usados.add(p.id);
    return p ? { t, cor, p } : null;
  };
  const picks = [
    escolher("Mais barato", "#0053E2", (a, b) => a.price - b.price),
    escolher("Mais vendido", "#C2410C", (a, b) => (b.sales_count || 0) - (a.sales_count || 0), (p) => !!p.sales_count),
    escolher("Melhor nota", "#158A4A", (a, b) => (b.rating || 0) - (a.rating || 0) || (b.total_reviews || 0) - (a.total_reviews || 0), (p) => !!p.total_reviews),
  ].filter(Boolean) as { t: string; cor: string; p: P }[];
  if (picks.length < 2) return null;
  return (
    <section aria-label="Para decidir depressa" className="mb-4 min-w-0">
      <h2 className="text-[16px] font-extrabold text-[#14100c] mb-2" style={display}>Para decidir depressa</h2>
      <div className="grid grid-cols-3 gap-2 md:max-w-[560px] xl:max-w-none">
        {picks.map(({ t, cor, p }) => (
          <button key={t} onClick={() => navigate(`/produto/${p.id}`)} className="min-w-0 flex flex-col justify-start rounded-md border bg-white overflow-hidden text-left active:scale-[0.97] transition-transform" style={{ borderColor: cor }}>
            <span className="block w-full py-1 text-center text-[11.5px] font-extrabold text-white" style={{ background: cor }}>{t}</span>
            <img src={p.image_url || "/placeholder.svg"} alt={p.title} className="w-full aspect-square xl:aspect-auto xl:h-[124px] object-contain p-1.5" />
            <span className="block w-full px-2 pb-2">
              <span className="block text-[14px] font-extrabold leading-tight whitespace-nowrap">{kz(p.price)}</span>
              <span className="block text-[11.5px] text-gray-500 truncate">{p.title}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};

type LojaAchada = { l: Loja; n: number; desde: number; fotos: P[] };

const FaixaLojas = ({ lojas, titulo }: { lojas: LojaAchada[]; titulo: string }) => {
  const navigate = useNavigate();
  return (
    <section aria-label={titulo} className="my-5 -mx-3 px-3 py-3" style={{ background: "#FBF5EC" }}>
      <h2 className="text-[16px] font-extrabold text-[#14100c] mb-2" style={display}>{titulo}</h2>
      <div className="flex gap-2.5 overflow-x-auto scrollbar-hide snap-x">
        {lojas.map(({ l, n, desde }) => (
          <button key={l.id} onClick={() => navigate(paginaLoja(l))} className="snap-start flex-shrink-0 flex items-center gap-2.5 w-[230px] p-2.5 rounded-md bg-white border border-[#E5DACB] text-left">
            {l.logo_url
              ? <img src={l.logo_url} alt="" className="w-11 h-11 rounded-full object-cover flex-shrink-0" />
              : <span className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0" style={{ background: BROWN }}>{l.name.charAt(0)}</span>}
            <span className="min-w-0">
              <span className="block text-[13.5px] font-bold truncate" style={{ color: "#0053E2" }}>{semExemplo(l.name)}</span>
              <span className="block text-[12px] text-gray-500">{n} produto{n === 1 ? "" : "s"}{n ? ` · desde ${kz(desde)}` : ""}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};

const Chip = ({ ligado, onClick, children }: { ligado?: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} aria-pressed={ligado} className="flex-shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[4px] border text-[13px] font-bold whitespace-nowrap"
    style={ligado ? { background: BROWN, borderColor: BROWN, color: "#fff" } : { background: "#fff", borderColor: "#E5DACB", color: "#2B1A10" }}>
    {children}
  </button>
);

const SearchResults = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") || "").trim();
  const condicao = params.get("condition") || "";
  const modoImagem = params.get("modo") === "imagem";
  // A foto tirada viaja no `state` do router (grande demais para o endereço).
  // "foto=" só aceita imagens do próprio site ("procurar parecidos").
  const estado = location.state as { imageBase64?: string; mimeType?: string } | null;
  const noSite = params.get("foto") || "";
  const foto = estado?.imageBase64
    ? `data:${estado.mimeType || "image/jpeg"};base64,${estado.imageBase64}`
    : noSite.startsWith("/") && !noSite.startsWith("//") ? noSite : "";

  const { data, isError, refetch } = useVitrine();
  const { cats = [], todas = [] } = data || {};
  const { products, completo } = useCatalogo(data);
  const { user } = useAuth();
  const { data: noCarrinho = 0 } = useQuery({
    queryKey: ["cart_count", user?.id],
    enabled: !!user,
    queryFn: async () => (await supabase.from("cart_items").select("*", { count: "exact", head: true }).eq("user_id", user!.id)).count || 0,
  });

  const [texto, setTexto] = useState(query);
  const [aba, setAba] = useState<"produtos" | "lojas">("produtos");
  const [ordem, setOrdem] = useState<string>("rel");
  const [promo, setPromo] = useState(false);
  const [gratis, setGratis] = useState(false);
  const [boas, setBoas] = useState(false);
  const [faixas, setFaixas] = useState<number[]>([]);
  const [cat, setCat] = useState("");
  const [lista, setLista] = useState(false);
  const [visiveis, setVisiveis] = useState(12);
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [erroFoto, setErroFoto] = useState("");
  const [tipo, setTipo] = useState("");
  const [soCor, setSoCor] = useState(false);
  // Parte da foto escolhida pela pessoa (fotos com muita coisa)
  const [escolha, setEscolha] = useState<{ de: string; recorte: string } | null>(null);
  const [aRecortar, setARecortar] = useState(false);
  const alvo = escolha && escolha.de === foto ? escolha.recorte : foto;
  const [descarga, setDescarga] = useState(0);
  useEffect(() => (modoImagem ? aoDescarregar(setDescarga) : undefined), [modoImagem]);

  const limpar = () => { setPromo(false); setGratis(false); setBoas(false); setFaixas([]); setCat(""); };

  useEffect(() => {
    setTexto(query);
    limpar();
    setOrdem("rel");
    setAba("produtos");
    setVisiveis(12);
    if (query) trackSearchQuery(query);
    window.scrollTo(0, 0);
  }, [query, condicao, foto]);

  // Analisa a foto assim que os produtos estiverem carregados
  useEffect(() => {
    setAnalise(null); setErroFoto(""); setTipo(""); setSoCor(false);
    if (!modoImagem || !alvo || !completo || !products.length) return;
    let vivo = true;
    analisar(alvo, products)
      .then((a) => { if (vivo) { setAnalise(a); setTipo(a.certo ? a.tipos[0]?.id || "" : ""); } })
      .catch(() => { if (vivo) setErroFoto("Não conseguimos ler esta foto. Tenta outra."); });
    return () => { vivo = false; };
  }, [modoImagem, alvo, completo, products.length]);

  const achados = useMemo(() => procurar(products, cats, query), [products, cats, query]);

  // Por foto: primeiro os do mesmo tipo, ordenados pela semelhança
  const porFoto = useMemo(() => {
    if (!analise) return { iguais: [] as P[], outros: [] as P[] };
    const nota = (p: P) => analise.notas.get(p.id) || 0;
    const ord = [...products].sort((a, b) => nota(b) - nota(a));
    const iguais = tipo ? ord.filter((p) => tipoDe(p.title) === tipo) : ord.slice(0, 12);
    const ids = new Set(iguais.map((p) => p.id));
    // Sugestões: primeiro as da mesma categoria dos melhores resultados
    const afins = new Set(iguais.slice(0, 4).map((p) => p.category_id));
    const resto = ord.filter((p) => !ids.has(p.id));
    const outros = [...resto.filter((p) => afins.has(p.category_id)), ...resto.filter((p) => !afins.has(p.category_id))].slice(0, 12);
    return { iguais, outros };
  }, [analise, products, tipo]);

  const base: P[] = useMemo(() => {
    let v = modoImagem ? porFoto.iguais : achados.lista;
    if (condicao) v = v.filter((p) => p.condition === condicao);
    return v;
  }, [modoImagem, porFoto, achados, condicao]);

  const semPreco = base.filter((p) =>
    (!promo || (p.discount_percent || 0) > 0) && (!gratis || p.free_shipping) &&
    (!boas || (!!p.total_reviews && (p.rating || 0) >= 4)) && (!cat || p.category_id === cat));
  let filtrados = faixas.length ? semPreco.filter((p) => faixas.includes(faixaDe(p.price))) : semPreco;
  if (soCor && analise) {
    const cor = corPrincipal(analise.impressao);
    filtrados = filtrados.filter((p) => analise.cores.get(p.id) === cor);
  }
  if (ordem !== "rel") {
    filtrados = [...filtrados].sort((a, b) =>
      ordem === "baixo" ? a.price - b.price : ordem === "alto" ? b.price - a.price
        : ordem === "vendidos" ? (b.sales_count || 0) - (a.sales_count || 0)
        : (b.total_reviews ? b.rating || 0 : 0) - (a.total_reviews ? a.rating || 0 : 0));
  }

  const barras = FAIXAS.map((f, i) => ({ i, t: f[2], n: semPreco.filter((p) => faixaDe(p.price) === i).length })).filter((b) => b.n);
  const maiorBarra = Math.max(1, ...barras.map((b) => b.n));
  const precos = semPreco.map((p) => Number(p.price));

  const categorias = useMemo(() => {
    const n = new Map<string, number>();
    base.forEach((p) => p.category_id && n.set(p.category_id, (n.get(p.category_id) || 0) + 1));
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([id, q]) => ({ id, q, nome: cats.find((c) => c.id === id)?.name || "" })).filter((c) => c.nome);
  }, [base, cats]);

  const lojas: LojaAchada[] = useMemo(() => {
    const q = query.toLowerCase();
    return todas.map((l) => {
      const dela = base.filter((p) => (l.empresa ? p.company_id : p.seller_id) === l.id);
      return { l, n: dela.length, desde: dela.length ? Math.min(...dela.map((p) => Number(p.price))) : 0, fotos: dela.slice(0, 3) };
    }).filter((x) => x.n || (!!q && x.l.name.toLowerCase().includes(q))).sort((a, b) => b.n - a.n);
  }, [todas, base, query]);

  // Scroll sem fim
  const fim = useRef<HTMLDivElement>(null);
  const total = filtrados.length;
  useEffect(() => {
    const el = fim.current;
    if (!el || visiveis >= total) return;
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) setVisiveis((v) => v + 12); }, { rootMargin: "600px" });
    o.observe(el);
    return () => o.disconnect();
  }, [visiveis, total]);

  const pesquisar = (q: string) => setParams(q.trim() ? { q: q.trim() } : {});
  const maisVendidos = useMemo(() => [...products].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).slice(0, 8), [products]);
  const recentes = !query && !modoImagem ? [...new Set(getSearchQueries())].slice(0, 8) : [];
  const inicio = !query && !modoImagem && !condicao;
  const aCarregar = !completo || (modoImagem && !!foto && !analise && !erroFoto);
  const filtrosLigados = promo || gratis || boas || faixas.length > 0 || !!cat;
  const nomeDoTipo = analise?.tipos.find((t) => t.id === tipo)?.nome;
  const primeiros = filtrados.slice(0, Math.min(visiveis, 6)), resto = filtrados.slice(6, visiveis);

  const desenhar = (itens: P[]) => lista
    ? <div className="divide-y divide-[#EFE7DB] md:grid md:grid-cols-2 md:gap-x-6">{itens.map((p) => <Linha key={p.id} p={p} />)}</div>
    : <Grelha itens={itens} />;

  return (
    <div className="pdp-body min-h-screen bg-white">
      <header className="md:hidden sticky top-0 z-40" style={{ background: "#FBF5EC", paddingTop: "env(safe-area-inset-top)", boxShadow: "0 2px 12px rgba(74,46,10,0.12)" }}>
        <div className="flex items-center gap-1.5 h-14 px-2">
          <button aria-label="Voltar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))} className="w-9 h-10 flex items-center justify-center" style={{ color: BROWN }}>
            <ArrowLeft className="w-6 h-6" />
          </button>
          <form onSubmit={(e) => { e.preventDefault(); pesquisar(texto); (document.activeElement as HTMLElement)?.blur(); }} className="flex-1 min-w-0 flex items-center gap-2 h-10 rounded-[4px] bg-white border pl-3 pr-1" style={{ borderColor: "#E8D9C4" }}>
            <Search className="w-4 h-4 flex-shrink-0 text-[#E8531F]" />
            <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={modoImagem ? "Pesquisa por foto" : "Pesquisar no Zangu"} aria-label="Pesquisar no Zangu"
              className="flex-1 min-w-0 bg-transparent outline-none text-[16px]" style={{ color: BROWN }} />
            <BotaoFoto className="w-9 h-8 flex-shrink-0 rounded-[3px] flex items-center justify-center bg-[#E8531F]">
              <Camera className="w-[18px] h-[18px] text-white" />
            </BotaoFoto>
          </form>
          <button aria-label="Carrinho" onClick={() => navigate("/carrinho")} className="relative w-10 h-10 flex items-center justify-center" style={{ color: BROWN }}>
            <Carro className="h-[24px]" />
            {!!noCarrinho && <span className="absolute top-0.5 right-0 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center bg-[#E8531F]">{noCarrinho > 9 ? "9+" : noCarrinho}</span>}
          </button>
        </div>
      </header>

      <main className="max-w-[1500px] mx-auto px-3 md:px-8 pt-3 pb-10">
        {isError && (
          <div className="py-10 text-center">
            <p className="text-[14px] text-[#5d4c40]">Não conseguimos carregar os produtos. Verifica a ligação à internet.</p>
            <button onClick={() => refetch()} className="mt-3 h-11 px-5 rounded-[4px] text-white font-bold text-[14px]" style={{ background: BROWN }}>Tentar de novo</button>
          </div>
        )}

        {/* ── Antes de pesquisar ── */}
        {inicio && (
          <>
            <BotaoFoto className="w-full md:max-w-[560px] xl:max-w-none flex items-center gap-3 p-4 rounded-lg text-left text-white" style={{ background: "linear-gradient(115deg,#2B1A10,#7a3b12 60%,#E8531F)" }}>
              <span className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0"><Camera className="w-6 h-6" /></span>
              <span>
                <span className="block text-[18px] font-extrabold leading-tight" style={display}>Viste e gostaste? Tira uma foto</span>
                <span className="block text-[13px] text-white/85">Procuramos produtos parecidos. A foto não sai do teu telemóvel.</span>
              </span>
            </BotaoFoto>
            {recentes.length > 0 && (
              <section className="mt-5">
                <h2 className="text-[16px] font-extrabold mb-2" style={display}>Pesquisaste há pouco</h2>
                <div className="flex flex-wrap gap-2">{recentes.map((r) => <Chip key={r} onClick={() => pesquisar(r)}>{r}</Chip>)}</div>
              </section>
            )}
            <section className="mt-5">
              <h2 className="text-[16px] font-extrabold mb-2" style={display}>Experimenta</h2>
              <div className="flex flex-wrap gap-2">{["sapatilhas", "relógio", "fones", "perfume", "air fryer", "mochila", "comando"].map((r) => <Chip key={r} onClick={() => pesquisar(r)}>{r}</Chip>)}</div>
            </section>
            <section className="mt-6">
              <h2 className="text-[18px] font-extrabold mb-2.5" style={display}>Os mais procurados</h2>
              <Grelha itens={maisVendidos} />
            </section>
          </>
        )}

        {/* ── A foto pesquisada ── */}
        {modoImagem && foto && (
          <section className="mb-3 p-3 rounded-lg flex gap-3" style={{ background: "#FBF5EC" }}>
            <div className="relative w-[104px] h-[104px] flex-shrink-0 rounded-md overflow-hidden bg-white">
              <img src={alvo} alt="A tua foto" className="w-full h-full object-contain" />
              {!analise && !erroFoto && <span aria-hidden className="absolute inset-x-0 h-1/3 bg-gradient-to-b from-transparent via-[#E8531F]/60 to-transparent animate-scan-line" />}
            </div>
            <div className="flex-1 min-w-0">
              {erroFoto ? <p className="text-[14px] font-semibold text-red-700">{erroFoto}</p> : !analise ? (
                <>
                  <p className="text-[15px] font-extrabold text-[#14100c]">A olhar para a tua foto…</p>
                  {descarga > 0 && descarga < 1 ? (
                    <div className="mt-1.5">
                      <p className="text-[12.5px] text-gray-600 leading-snug">Só na primeira vez (cerca de 25 MB): {Math.round(descarga * 100)}%</p>
                      <div className="mt-1 h-1.5 rounded-full bg-[#E5DACB] overflow-hidden"><div className="h-full bg-[#E8531F] transition-all" style={{ width: `${descarga * 100}%` }} /></div>
                    </div>
                  ) : (
                    <p className="mt-1 text-[12.5px] text-gray-600 leading-snug">A comparar a forma e a cor com os produtos da loja.</p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-[12.5px] text-gray-600">{!nomeDoTipo && !analise.certo ? (analise.tipos.length ? "Toca em baixo no que procuras" : "Vê os mais parecidos") : tipo && (!analise.certo || tipo !== analise.tipos[0]?.id) ? "A mostrar" : tipo && !analise.firme ? "Talvez seja" : analise.reconheceu ? "Parece ser" : "Comparado pela cor e forma"}</p>
                  <p className="text-[19px] font-extrabold leading-tight text-[#14100c]" style={display}>{nomeDoTipo || (analise.certo ? "Vários produtos" : "Os mais parecidos")}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-gray-600">
                    <span className="w-3.5 h-3.5 rounded-full border border-black/20" style={{ background: AMOSTRA_COR[corPrincipal(analise.impressao)] }} />
                    Cor principal: {NOMES_COR[corPrincipal(analise.impressao)]}
                  </p>
                </>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => setARecortar(true)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] bg-[#2B1A10] text-[12.5px] font-bold text-white">
                  <Crop className="w-3.5 h-3.5" />Escolher o objecto
                </button>
                <BotaoFoto label="Trocar de foto" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] bg-white border border-[#E5DACB] text-[12.5px] font-bold text-[#2B1A10]">
                  <Camera className="w-3.5 h-3.5" />Outra foto
                </BotaoFoto>
              </div>
            </div>
          </section>
        )}
        {aRecortar && foto && (
          <Recortar foto={foto} fechar={() => setARecortar(false)} usar={(recorte) => { setEscolha({ de: foto, recorte }); setARecortar(false); }} />
        )}
        {modoImagem && !foto && (
          <div className="py-8 text-center">
            <p className="text-[14px] text-[#5d4c40]">A foto já não está disponível.</p>
            <BotaoFoto className="mt-3 inline-flex items-center gap-2 h-11 px-5 rounded-full text-white font-bold text-[14px] bg-[#E8531F]"><Camera className="w-4 h-4" />Escolher foto</BotaoFoto>
          </div>
        )}
        {modoImagem && analise && analise.tipos.length > 0 && (
          <div className="mb-3">
            <p className="text-[12.5px] text-gray-500 mb-1.5">{analise.certo ? "Não é isto? Toca no que procuras:" : "O que é que procuras?"}</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-3 px-3">
              {analise.tipos.map((t) => <Chip key={t.id} ligado={tipo === t.id} onClick={() => { setTipo(t.id); limpar(); setVisiveis(12); }}>{t.nome}</Chip>)}
              <Chip ligado={!tipo} onClick={() => { setTipo(""); limpar(); setVisiveis(12); }}>Tudo o que se parece</Chip>
            </div>
          </div>
        )}

        {/* ── Resultados ── */}
        {!inicio && !(modoImagem && !foto) && (
          <>
            {!modoImagem && (
              <div className="flex items-center justify-between gap-3 mb-2">
                <h1 className="min-w-0 truncate text-[20px] md:text-[26px] font-extrabold text-[#14100c]" style={display}>{query || "Produtos"}</h1>
                <div className="flex flex-shrink-0 text-[13px] font-bold border-b border-[#E5DACB]">
                  {([["produtos", data ? `Produtos ${base.length}` : "Produtos"], ["lojas", data ? `Lojas ${lojas.length}` : "Lojas"]] as const).map(([id, t]) => (
                    <button key={id} onClick={() => setAba(id)} aria-pressed={aba === id} className="px-2.5 h-8 border-b-[3px] -mb-px" style={{ borderColor: aba === id ? "#E8531F" : "transparent", color: aba === id ? BROWN : "#8a7d72" }}>{t}</button>
                  ))}
                </div>
              </div>
            )}
            {!modoImagem && !achados.exacta && achados.lista.length > 0 && (
              <p className="mb-2 text-[13px] text-[#8a5a20]">Não temos exactamente “{query}”. Vê estes parecidos.</p>
            )}

            {aCarregar ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">{[0, 1, 2, 3].map((i) => <span key={i} className="block aspect-[3/4] rounded-md bg-[#f4ede4] animate-pulse" />)}</div>
            ) : aba === "lojas" && !modoImagem ? (
              <div className="grid gap-3 md:grid-cols-3">
                {lojas.map(({ l, n, desde, fotos }) => (
                  <button key={l.id} onClick={() => navigate(paginaLoja(l))} className="flex flex-col justify-start rounded-lg border border-[#E5DACB] p-3 text-left">
                    <span className="flex items-center gap-2.5">
                      {l.logo_url && <img src={l.logo_url} alt="" className="w-11 h-11 rounded-full object-cover" />}
                      <span>
                        <span className="block text-[15px] font-bold" style={{ color: "#0053E2" }}>{semExemplo(l.name)}</span>
                        <span className="block text-[12.5px] text-gray-500">{n ? `${n} produto${n === 1 ? "" : "s"} · desde ${kz(desde)}` : "Ver a loja"}</span>
                      </span>
                    </span>
                    {fotos.length > 0 && <span className="grid grid-cols-3 gap-2 mt-2.5">{fotos.map((p) => <img key={p.id} src={p.image_url || ""} alt={p.title} className="w-full aspect-square object-contain bg-[#F5F5F5] rounded-md mix-blend-multiply" />)}</span>}
                  </button>
                ))}
                {!lojas.length && <p className="py-8 text-center text-[14px] text-gray-500">Nenhuma loja com este produto.</p>}
              </div>
            ) : (
              <>
                <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-3 px-3 pb-2">
                  <label className="relative flex-shrink-0 inline-flex items-center gap-1 h-9 pl-3.5 pr-2.5 rounded-[4px] border border-[#E5DACB] bg-white text-[13px] font-bold text-[#2B1A10]">
                    {ORDENS.find((o) => o[0] === ordem)![1]}<ChevronDown className="w-4 h-4" />
                    <select aria-label="Ordenar" value={ordem} onChange={(e) => { setOrdem(e.target.value); setVisiveis(12); }} className="absolute inset-0 opacity-0">
                      {ORDENS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                  </label>
                  <Chip onClick={() => setLista(!lista)}>{lista ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}{lista ? "Grelha" : "Lista"}</Chip>
                  <Chip ligado={promo} onClick={() => setPromo(!promo)}>Com desconto</Chip>
                  <Chip ligado={gratis} onClick={() => setGratis(!gratis)}>Entrega grátis</Chip>
                  <Chip ligado={boas} onClick={() => setBoas(!boas)}><Star className="w-3.5 h-3.5" />4 ou mais</Chip>
                  {modoImagem && analise && <Chip ligado={soCor} onClick={() => setSoCor(!soCor)}>Só cor {NOMES_COR[corPrincipal(analise.impressao)]}</Chip>}
                  {filtrosLigados && <Chip onClick={limpar}><X className="w-3.5 h-3.5" />Limpar</Chip>}
                </div>

                {!modoImagem && categorias.length > 1 && (
                  <div className="flex gap-4 overflow-x-auto scrollbar-hide -mx-3 px-3 pb-2 text-[13px] whitespace-nowrap">
                    {[{ id: "", nome: "Tudo", q: base.length }, ...categorias].map((c) => (
                      <button key={c.id} onClick={() => { setCat(c.id); setVisiveis(12); }} className="h-8 border-b-2 font-semibold" style={{ borderColor: cat === c.id ? "#E8531F" : "transparent", color: cat === c.id ? BROWN : "#8a7d72" }}>
                        {c.nome} <span className="text-gray-400">{c.q}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="xl:flex xl:items-stretch xl:gap-4 xl:[&>*]:flex-1">
                {barras.length > 2 && semPreco.length >= 8 && (
                  <section aria-label="Preços" className="mb-3 xl:mb-4 p-3 rounded-lg md:max-w-[560px] xl:max-w-none xl:flex xl:flex-col xl:justify-between xl:[--alt:112px] min-w-0" style={{ background: "#FBF5EC" }}>
                    <p className="flex justify-between gap-2 text-[12.5px]">
                      <span className="font-extrabold text-[#14100c]">Preços · toca numa barra</span>
                      <span className="text-gray-600 whitespace-nowrap">{kz(Math.min(...precos))} a {kz(Math.max(...precos))}</span>
                    </p>
                    <div className="mt-2 flex items-end gap-1.5">
                      {barras.map((b) => {
                        const on = faixas.includes(b.i);
                        return (
                          <button key={b.i} aria-pressed={on} aria-label={`Até ${b.t}: ${b.n} produtos`} onClick={() => { setFaixas(on ? faixas.filter((x) => x !== b.i) : [...faixas, b.i]); setVisiveis(12); }} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1">
                            <span className="text-[10.5px] font-bold text-gray-500">{b.n}</span>
                            <span className="block w-full rounded-sm" style={{ height: `calc(8px + ${b.n / maiorBarra} * var(--alt, 34px))`, background: on ? "#E8531F" : faixas.length ? "#E7D8C4" : "#C99B6C" }} />
                            <span className="text-[10.5px] whitespace-nowrap" style={{ color: on ? "#E8531F" : "#6b5d51", fontWeight: on ? 800 : 500 }}>{b.t}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {!modoImagem && !lista && ordem === "rel" && !filtrosLigados && filtrados.length >= 6 && <Decidir itens={filtrados.slice(0, 40)} />}
                </div>

                {filtrados.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-[15px] font-bold text-[#14100c]">{filtrosLigados || soCor ? "Nenhum produto com estes filtros." : `Não encontrámos ${modoImagem ? "nada parecido" : `“${query}”`}.`}</p>
                    {filtrosLigados || soCor
                      ? <button onClick={() => { limpar(); setSoCor(false); }} className="mt-3 h-10 px-4 rounded-[4px] border border-[#2b2b2b] text-[13px] font-bold">Tirar os filtros</button>
                      : <BotaoFoto className="mt-3 inline-flex items-center gap-2 h-11 px-5 rounded-full text-white font-bold text-[14px] bg-[#E8531F]"><Camera className="w-4 h-4" />Procurar com uma foto</BotaoFoto>}
                  </div>
                ) : (
                  <>
                    {modoImagem && <h2 className="text-[18px] font-extrabold mb-2.5" style={display}>Os mais parecidos</h2>}
                    {desenhar(primeiros)}
                    {!modoImagem && lojas.filter((x) => x.n).length > 0 && <FaixaLojas titulo="Quem vende isto" lojas={lojas.filter((x) => x.n).slice(0, 8)} />}
                    {resto.length > 0 && <div className={modoImagem || !lojas.length ? "mt-5" : ""}>{desenhar(resto)}</div>}
                  </>
                )}
                {visiveis < filtrados.length && <div ref={fim} className="h-10" />}

                {modoImagem && visiveis >= filtrados.length && porFoto.outros.length > 0 && (
                  <section className="mt-7">
                    <h2 className="text-[18px] font-extrabold mb-2.5" style={display}>Também podes gostar</h2>
                    <Grelha itens={porFoto.outros} />
                  </section>
                )}

                {((!modoImagem && filtrados.length < 4) || (!modoImagem && visiveis >= filtrados.length)) && maisVendidos.length > 0 && (
                  <section className="mt-8">
                    <h2 className="text-[18px] font-extrabold mb-2.5" style={display}>Outras pessoas também procuram</h2>
                    <Grelha itens={maisVendidos.filter((p) => !filtrados.some((f) => f.id === p.id))} />
                  </section>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default SearchResults;
