import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useDadosBanner } from "@/components/home/cartoesBanner";
import { semMovimento } from "@/lib/movimento";
import { kz, type P } from "@/components/home/dados";
import modaImg from "@/assets/campaigns/capa-moda.webp";
import techImg from "@/assets/campaigns/capa-tech.webp";
import belezaImg from "@/assets/campaigns/capa-beleza.webp";
import casaImg from "@/assets/campaigns/capa-casa.webp";
import promoImg from "@/assets/campaigns/capa-promo.webp";

// ─────────────────────────────────────────────────────────────────────────
// Capa da página inicial (só no computador): cinco fotografias grandes lado a
// lado. Uma está aberta, com a frase e o botão; as outras ficam em tiras e
// abrem ao apontar. Parada, vai passando sozinha. Cada capa mostra um só
// produto, numa etiqueta pequena (o primeiro que o Adm escolheu para o
// destaque desse departamento, ou o mais vendido).
// ─────────────────────────────────────────────────────────────────────────

const display = { fontFamily: "'Space Grotesk', sans-serif" };
const ESPERA = 6000;

interface Painel {
  id: string; nome: string; frase: string; botao: string; para: string; img: string;
  /** "retrato": fotografia quadrada à direita sobre a cor do fundo dela; "cena": enche o painel */
  tipo: "retrato" | "cena"; fundo: string; claro?: boolean;
}

const PAINEIS: Painel[] = [
  { id: "moda", nome: "Moda", frase: "O teu estilo começa aqui", botao: "Ver moda", para: "/departamento/moda", img: modaImg, tipo: "retrato", fundo: "linear-gradient(180deg,#85421c,#954d20,#8a4828)" },
  { id: "electronicos", nome: "Electrónica", frase: "A tecnologia que procuras", botao: "Ver electrónica", para: "/departamento/electronicos", img: techImg, tipo: "retrato", fundo: "linear-gradient(180deg,#c4e4d6,#d0f1e4,#c8ede2)", claro: true },
  { id: "dep-beleza", nome: "Beleza", frase: "Cuida de ti sem sair de casa", botao: "Ver beleza", para: "/departamento/dep-beleza", img: belezaImg, tipo: "retrato", fundo: "linear-gradient(180deg,#430300,#5b1303,#612008)" },
  { id: "dep-casa", nome: "Casa", frase: "A tua casa, mais bonita", botao: "Ver casa e cozinha", para: "/departamento/dep-casa", img: casaImg, tipo: "cena", fundo: "#86745f" },
  { id: "promocoes", nome: "Promoções", frase: "Preços que te fazem sorrir", botao: "Ver promoções", para: "/promocoes", img: promoImg, tipo: "retrato", fundo: "#fdc974", claro: true },
];

const Capa = ({ porDep, products, ofertas }: { porDep: Map<string, P[]>; products: P[]; ofertas: P[] }) => {
  const navigate = useNavigate();
  const { data: banner } = useDadosBanner();
  const [activo, setActivo] = useState(0);
  const [parado, setParado] = useState(false);
  const [aVista, setAVista] = useState(true);
  const caixa = useRef<HTMLElement>(null);
  const demora = useRef<number>();
  const anda = !parado && aVista && !semMovimento();

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setAVista(e.isIntersecting), { threshold: 0.3 });
    o.observe(el);
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    if (!anda) return;
    const t = window.setTimeout(() => setActivo((i) => (i + 1) % PAINEIS.length), ESPERA);
    return () => window.clearTimeout(t);
  }, [anda, activo]);

  useEffect(() => () => window.clearTimeout(demora.current), []);

  // Um pequeno atraso, para não abrir quando o rato só está de passagem
  const apontar = (i: number) => {
    window.clearTimeout(demora.current);
    demora.current = window.setTimeout(() => setActivo(i), 140);
  };

  const produtoDe = (id: string): P | undefined => {
    const escolha = banner?.escolhas[id]?.find((e) => e?.t === "p");
    if (escolha && escolha.t === "p") {
      const p = products.find((x) => x.id === escolha.id) || (banner?.escolhidos.find((x) => x.id === escolha.id) as unknown as P | undefined);
      if (p?.image_url) return p;
    }
    if (id === "promocoes") return [...ofertas].filter((p) => p.image_url).sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0))[0];
    // Sem escolha do Adm: a peça mais valiosa entre as mais vendidas, para não calhar um acessório
    return [...(porDep.get(id) || [])].filter((p) => p.image_url)
      .sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).slice(0, 10)
      .sort((a, b) => b.price - a.price)[0];
  };

  return (
    <section ref={caixa} aria-label="Em destaque" className="flex gap-2.5 [--alto:440px] 2xl:[--alto:500px] h-[var(--alto)]"
      onMouseEnter={() => setParado(true)}
      onMouseLeave={() => { window.clearTimeout(demora.current); setParado(false); }}
      onFocus={() => setParado(true)} onBlur={() => setParado(false)}>
      {PAINEIS.map((x, i) => {
        const aberto = i === activo;
        const p = produtoDe(x.id);
        const tinta = x.claro ? "text-[#1d130c]" : "text-white";
        return (
          <div key={x.id} onMouseEnter={() => apontar(i)}
            className="relative min-w-0 basis-0 overflow-hidden rounded-[10px] transition-[flex-grow] duration-700 ease-[cubic-bezier(0.22,0.8,0.24,1)]"
            style={{ flexGrow: aberto ? 6 : 1, background: x.fundo }}>

            {x.tipo === "retrato" ? (
              <img src={x.img} alt="" draggable={false}
                className="absolute top-0 h-[var(--alto)] w-[var(--alto)] max-w-none object-cover transition-[right] duration-700 ease-[cubic-bezier(0.22,0.8,0.24,1)]"
                style={{ right: aberto ? "0px" : "calc(50% - var(--alto) / 2)", WebkitMaskImage: "linear-gradient(90deg,transparent 0,#000 24%)", maskImage: "linear-gradient(90deg,transparent 0,#000 24%)" }} />
            ) : (
              <>
                <img src={x.img} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
                <span aria-hidden className={`absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent transition-opacity duration-700 ${aberto ? "opacity-100" : "opacity-0"}`} />
              </>
            )}

            {aberto ? (
              <div className={`relative z-10 h-full flex flex-col justify-center pl-9 2xl:pl-14 pr-6 ${tinta}`}>
                <div className="w-[430px] 2xl:w-[520px] shrink-0 animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: "380ms", animationFillMode: "backwards" }}>
                  <span className="text-[13px] font-bold uppercase tracking-[0.2em] opacity-75">{x.nome}</span>
                  <h2 className="mt-3 text-[40px] 2xl:text-[58px] font-bold leading-[1.02] tracking-tight" style={display}>{x.frase}</h2>
                  <button onClick={() => navigate(x.para)}
                    className={`mt-7 h-[52px] px-7 rounded-[6px] text-[15.5px] font-extrabold inline-flex items-center gap-2 active:scale-95 transition-transform ${x.claro ? "bg-[#1d130c] text-white" : "bg-white text-[#1d130c]"}`}>
                    {x.botao} <ArrowRight className="w-[18px] h-[18px]" />
                  </button>
                </div>

                {p && (
                  <button onClick={() => navigate(`/produto/${p.id}`)}
                    className="absolute left-9 2xl:left-14 bottom-6 flex items-center gap-2.5 max-w-[320px] rounded-full bg-white/95 text-[#1d130c] pl-1.5 pr-4 py-1.5 text-left shadow-lg animate-in fade-in duration-1000 hover:bg-white" style={{ animationDelay: "500ms", animationFillMode: "backwards" }}>
                    <img src={p.image_url!} alt="" className="w-11 h-11 shrink-0 rounded-full object-contain bg-white border border-[#eee3d5]" />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-semibold truncate">{p.title}</span>
                      <span className="block text-[14px] font-extrabold whitespace-nowrap">{kz(p.price)}</span>
                    </span>
                  </button>
                )}

                {anda && (
                  <span aria-hidden className="absolute left-0 right-0 bottom-0 h-1 bg-black/10">
                    <span key={x.id} className={`zg-enche block h-full ${x.claro ? "bg-[#1d130c]/70" : "bg-white/85"}`} style={{ animationDuration: `${ESPERA}ms` }} />
                  </span>
                )}
              </div>
            ) : (
              <button onClick={() => setActivo(i)} onFocus={() => setActivo(i)} aria-label={`Mostrar ${x.nome}`}
                className="absolute inset-0 z-10 flex items-end justify-center bg-gradient-to-t from-black/70 via-black/10 to-transparent pb-5 px-1">
                <span className="text-[14px] 2xl:text-[17px] font-extrabold text-white text-center leading-tight" style={display}>{x.nome}</span>
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
};

export default Capa;
