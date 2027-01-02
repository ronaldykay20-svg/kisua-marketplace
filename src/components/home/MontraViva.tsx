import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Camera, Check, ShoppingCart, Truck, Banknote } from "lucide-react";
import BotaoFoto from "@/components/BotaoFoto";
import { useComprar } from "@/components/home/Cartao";
import { useDadosBanner } from "@/components/home/cartoesBanner";
import { DEPARTAMENTOS } from "@/lib/departamentos";
import { semMovimento } from "@/lib/movimento";
import { kz, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Montra viva (só no computador): o ecrã em duas partes. À direita estão os
// produtos; o que se aponta com o rato aparece em grande à esquerda, como na
// montra de uma loja. Parado, a montra vai passando sozinha. Os primeiros de
// cada departamento são os que o Adm escolheu para o destaque.
// ─────────────────────────────────────────────────────────────────────────

const display = { fontFamily: "'Space Grotesk', sans-serif" };
const ESPERA = 5000;
const LUGARES = 11; // mais o quadrado da fotografia: três filas de quatro

const FRASES: Record<string, string> = {
  electronicos: "A tecnologia que procuras, num só lugar",
  moda: "Roupa e acessórios para todos os dias",
  "dep-casa": "Cozinha mais rápida, casa mais prática",
  "dep-relogios": "Um relógio para cada ocasião",
  "dep-beleza": "Cuida de ti sem sair de casa",
  "dep-ferramentas": "Tudo pronto para a obra",
  promocoes: "Os preços que baixaram agora",
};

interface Aba { id: string; nome: string; fundo: string; para: string; itens: P[] }

// Um de cada categoria à vez, para a montra não mostrar só a mesma coisa
const variar = (itens: P[]) => {
  const mapa = new Map<string, P[]>();
  [...itens].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).forEach((p) => {
    const k = p.category_id || "";
    const g = mapa.get(k);
    if (g) g.push(p); else mapa.set(k, [p]);
  });
  const grupos = [...mapa.values()];
  const saida: P[] = [];
  for (let i = 0; saida.length < itens.length; i++) grupos.forEach((g) => { if (g[i]) saida.push(g[i]); });
  return saida;
};

const Levar = ({ p }: { p: P }) => {
  const { comprar, ocupado, feito } = useComprar(p.id);
  return (
    <button onClick={comprar} disabled={ocupado} className="h-12 px-6 rounded-[6px] text-[15px] font-extrabold text-white inline-flex items-center gap-2 active:scale-95 transition-transform"
      style={{ background: feito ? "#158A4A" : "#F97316" }}>
      {feito ? <><Check className="w-[18px] h-[18px]" /> No carrinho</> : <><ShoppingCart className="w-[18px] h-[18px]" /> Levar</>}
    </button>
  );
};

const MontraViva = ({ porDep, products, ofertas }: { porDep: Map<string, P[]>; products: P[]; ofertas: P[] }) => {
  const navigate = useNavigate();
  const { data: banner } = useDadosBanner();

  const abas = useMemo<Aba[]>(() => {
    const porId = new Map(products.map((p) => [p.id, p]));
    const escolhidosDe = (id: string) => (banner?.escolhas[id] || [])
      .map((e) => (e?.t === "p" ? porId.get(e.id) || (banner?.escolhidos.find((x) => x.id === e.id) as unknown as P | undefined) : undefined))
      .filter(Boolean) as P[];
    const juntar = (primeiros: P[], resto: P[]) => {
      const usados = new Set<string>();
      return [...primeiros, ...resto].filter((p) => {
        const chave = p.image_url || p.id;
        if (!p.image_url || usados.has(chave)) return false;
        usados.add(chave);
        return true;
      }).slice(0, LUGARES);
    };
    const deps = DEPARTAMENTOS.map((d) => ({ id: d.slug, nome: d.nome, fundo: d.fundo, para: `/departamento/${d.slug}`, itens: juntar(escolhidosDe(d.slug), variar(porDep.get(d.slug) || [])) }));
    const promo: Aba = {
      id: "promocoes", nome: "Promoções", fundo: "linear-gradient(120deg,#5c0b14,#d62f3f)", para: "/promocoes",
      itens: juntar(escolhidosDe("promocoes"), [...ofertas].sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0))),
    };
    return [...deps, promo].filter((a) => a.itens.length >= 3);
  }, [porDep, products, ofertas, banner]);

  const [pos, setPos] = useState({ aba: 0, item: 0 });
  const [parado, setParado] = useState(false);
  const [aVista, setAVista] = useState(true);
  const caixa = useRef<HTMLElement>(null);
  const foto = useRef<HTMLImageElement>(null);
  const anda = !parado && aVista && !semMovimento();

  const aba = abas[pos.aba] || abas[0];
  const p = aba?.itens[pos.item] || aba?.itens[0];
  // Filas completas: 3, 7 ou 11 produtos mais o quadrado da fotografia
  const quantos = aba ? Math.max(3, Math.floor((aba.itens.length + 1) / 4) * 4 - 1) : 0;
  const itens = aba?.itens.slice(0, quantos) || [];

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setAVista(e.isIntersecting), { threshold: 0.3 });
    o.observe(el);
    return () => o.disconnect();
  }, [!!aba]);

  useEffect(() => {
    if (!anda || !abas.length) return;
    const t = window.setTimeout(() => {
      setPos((x) => (x.item + 1 < Math.min(itens.length, 4) ? { aba: x.aba, item: x.item + 1 } : { aba: (x.aba + 1) % abas.length, item: 0 }));
    }, ESPERA);
    return () => window.clearTimeout(t);
  }, [anda, pos, abas.length, itens.length]);

  if (!aba || !p) return <div className="h-[560px] rounded-[10px] bg-[#f4ede4]" />;

  // A fotografia inclina-se um pouco atrás do rato
  const inclinar = (e: React.MouseEvent<HTMLElement>) => {
    const el = foto.current;
    if (!el || semMovimento()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 10}deg) scale(1.04)`;
  };
  const endireitar = () => { if (foto.current) foto.current.style.transform = ""; };

  const antes = p.old_price && p.old_price > p.price ? p.old_price : null;
  const desconto = antes ? Math.round((1 - p.price / antes) * 100) : p.discount_percent;
  const abrir = () => navigate(`/produto/${p.id}`);

  return (
    <section ref={caixa} aria-label="Montra viva" className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-4"
      onMouseEnter={() => setParado(true)} onMouseLeave={() => setParado(false)}>

      {/* O palco */}
      <div data-produto className="relative rounded-[10px] overflow-hidden text-white grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] min-h-[520px]"
        style={{ background: aba.fundo }} onMouseMove={inclinar} onMouseLeave={endireitar}>
        <span aria-hidden className="absolute -left-24 -top-24 w-[420px] h-[420px] rounded-full bg-white/[0.07]" />
        <span aria-hidden className="absolute right-[38%] -bottom-40 w-[360px] h-[360px] rounded-full bg-black/10" />

        <div className="relative z-10 flex flex-col justify-center pl-8 2xl:pl-12 pr-2 py-8 min-w-0">
          <span className="text-[13px] font-bold uppercase tracking-[0.18em] text-white/70">{aba.nome}</span>
          <h2 className="mt-2 text-[30px] 2xl:text-[40px] font-bold leading-[1.08]" style={display}>{FRASES[aba.id]}</h2>

          <div key={p.id} className="mt-7 animate-in fade-in slide-in-from-left-3 duration-500">
            <p className="text-[17px] 2xl:text-[19px] font-semibold leading-snug text-white/90 line-clamp-2">{p.title}</p>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
              <span className="text-[38px] 2xl:text-[48px] font-extrabold leading-none whitespace-nowrap" style={display}>{kz(p.price)}</span>
              {antes && <span className="text-[16px] text-white/60 line-through whitespace-nowrap">{kz(antes)}</span>}
              {!!desconto && <span className="px-2 py-1 rounded-[4px] bg-[#FFC24B] text-[#2B1A10] text-[13px] font-extrabold">-{desconto}%</span>}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[13.5px] font-semibold text-white/80">
              {p.zonaGratis ? <><Truck className="w-4 h-4" /> Entrega grátis {p.zonaGratis.charAt(0).toLowerCase() + p.zonaGratis.slice(1)}</> : <><Banknote className="w-4 h-4" /> Pague na entrega</>}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Levar key={p.id} p={p} />
            <button onClick={abrir} className="h-12 px-6 rounded-[6px] bg-white text-[#2B1A10] text-[15px] font-extrabold inline-flex items-center gap-2 active:scale-95 transition-transform">
              Ver produto <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* A janela em arco, como numa montra */}
        <button onClick={abrir} aria-label={p.title} className="relative z-10 m-5 2xl:m-7 rounded-t-[999px] rounded-b-[14px] overflow-hidden shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)]"
          style={{ background: "radial-gradient(ellipse at 50% 42%, #FFFFFF 0%, #FFFDF9 45%, #F3E9DC 100%)" }}>
          <span aria-hidden className="absolute left-[18%] right-[18%] bottom-[9%] h-5 rounded-[50%] bg-black/15 blur-md" />
          <span key={p.id} className="absolute inset-x-[9%] top-[14%] bottom-[10%] animate-in fade-in zoom-in-90 duration-500">
            <img ref={foto} src={p.image_url || "/placeholder.svg"} alt={p.title} className="w-full h-full object-contain mix-blend-multiply transition-transform duration-200 ease-out" />
          </span>
        </button>

        <span aria-hidden className="absolute left-0 right-0 bottom-0 h-1 bg-white/15">
          {anda && <span key={`${aba.id}-${p.id}`} className="zg-enche block h-full bg-white/80" style={{ animationDuration: `${ESPERA}ms` }} />}
        </span>
      </div>

      {/* Os produtos para apontar */}
      <div className="rounded-[10px] border border-[#EFE7DC] bg-white p-4 flex flex-col min-w-0">
        <p className="text-[21px] font-extrabold leading-tight text-[#14100c]" style={display}>Aponta e vê em grande</p>
        <div role="tablist" className="mt-2.5 flex flex-wrap gap-1.5">
          {abas.map((a, i) => (
            <button key={a.id} role="tab" aria-selected={a.id === aba.id} onClick={() => setPos({ aba: i, item: 0 })}
              className={`h-8 px-3 rounded-full text-[12.5px] font-bold border transition-colors ${a.id === aba.id ? "bg-[#2B1A10] border-[#2B1A10] text-white" : "bg-white border-[#E5DACB] text-[#4a2812] hover:bg-[#FFF6EC]"}`}>
              {a.nome}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 flex-1 auto-rows-fr">
          {itens.map((x, i) => (
            <button key={x.id} onMouseEnter={() => setPos((v) => ({ ...v, item: i }))} onFocus={() => setPos((v) => ({ ...v, item: i }))}
              onClick={() => navigate(`/produto/${x.id}`)} aria-label={`${x.title}, ${kz(x.price)}`}
              className={`flex flex-col min-w-0 rounded-[8px] bg-[#F7F4EF] p-1.5 ring-2 transition-all ${x.id === p.id ? "ring-[#F97316] -translate-y-0.5 shadow-md" : "ring-transparent"}`}>
              <span className="relative block flex-1 min-h-[72px]">
                <img src={x.image_url || "/placeholder.svg"} alt="" className="absolute inset-0 w-full h-full object-contain mix-blend-multiply" />
              </span>
              <span className="mt-1 block text-[12px] 2xl:text-[13px] font-extrabold text-[#14100c] whitespace-nowrap overflow-hidden">{kz(x.price)}</span>
            </button>
          ))}
          <BotaoFoto className="flex flex-col items-center justify-center gap-1.5 rounded-[8px] bg-[#2B1A10] p-2 text-center text-white text-[12px] font-bold leading-tight">
            <span className="w-9 h-9 rounded-full bg-[#E8531F] flex items-center justify-center"><Camera className="w-[18px] h-[18px]" /></span>
            Procurar por foto
          </BotaoFoto>
        </div>

        <button onClick={() => navigate(aba.para)} className="mt-3 self-start text-[13.5px] font-bold underline underline-offset-4 text-[#0053E2] inline-flex items-center gap-1">
          Ver tudo em {aba.nome} <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};

export default MontraViva;
