import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigationType, useSearchParams } from "react-router-dom";
import CartaoPromo from "@/components/promo/CartaoPromo";
import FaixaCupoes from "@/components/promo/FaixaCupoes";
import { Peca } from "@/components/promo/pecas";
import Palco from "@/components/promo/Palco";
import Relogio from "@/components/promo/Relogio";
import Rio from "@/components/promo/Rio";
import Sorteio from "@/components/promo/Sorteio";
import { desconto, poupanca, restam } from "@/components/promo/precos";
import { recorteDe } from "@/components/promo/recortes";
import { useSiteSetting } from "@/hooks/useSiteSettings";
import { CHAVE_PALCO, LUGARES, lerPalco } from "@/lib/palco";
import { VERDE_TEMA, VERMELHO, type Tema } from "@/components/promo/tema";
import { useFotosExtra } from "@/components/home/fotos";
import { kz, useOfertas, useProdutos, type Cat, type Oferta } from "@/components/home/dados";
import { useCupoes } from "@/hooks/useCupoes";

// Promoções e campanhas: a mesma página, com o que muda em cada uma.

export type Modo = "promocoes" | "ofertas-relampago" | "frete-gratis";

const MODOS: Record<Modo, { titulo: string; tema: Tema; tipo: "desconto" | "frete"; filtro: (p: Oferta) => boolean }> = {
  promocoes: { titulo: "Promoções", tema: VERMELHO, tipo: "desconto", filtro: (p) => desconto(p) > 0 },
  "ofertas-relampago": { titulo: "Relâmpago", tema: VERMELHO, tipo: "desconto", filtro: (p) => desconto(p) >= 15 },
  "frete-gratis": { titulo: "Entrega grátis", tema: VERDE_TEMA, tipo: "frete", filtro: (p) => !!p.zonaGratis },
};

const ATALHOS = [
  { id: "forte", icone: "percentagem", grande: "20%+", nome: "de desconto", filtro: (p: Oferta) => desconto(p) >= 20 },
  { id: "barato", icone: "carteira", grande: "10 mil", nome: "Kz ou menos", filtro: (p: Oferta) => p.price <= 10000 },
  { id: "gratis", icone: "local", grande: "Grátis", nome: "a entrega", filtro: (p: Oferta) => !!p.zonaGratis },
  { id: "ultimas", icone: "caixa", grande: "Últimas", nome: "unidades", filtro: (p: Oferta) => !!restam(p) },
];

const ORDENS = {
  desconto: { nome: "Maior desconto", ordem: (a: Oferta, b: Oferta) => desconto(b) - desconto(a) || poupanca(b) - poupanca(a) },
  poupanca: { nome: "Poupas mais", ordem: (a: Oferta, b: Oferta) => poupanca(b) - poupanca(a) },
  vendidos: { nome: "Mais vendidos", ordem: (a: Oferta, b: Oferta) => (b.sales_count || 0) - (a.sales_count || 0) },
  barato: { nome: "Mais baratos", ordem: (a: Oferta, b: Oferta) => a.price - b.price },
};
type Ordem = keyof typeof ORDENS;

const POR_VEZ = 24;
const GRELHA = "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-8 gap-2 md:gap-3";
// Onde a pessoa ia, para voltar ao mesmo sítio depois de ver um produto.
const memoria = new Map<string, { y: number; quantos: number }>();

// A categoria de topo de cada produto, para filtrar sem listas enormes.
const raiz = (cats: Cat[], id?: string | null) => {
  let c = cats.find((x) => x.id === id);
  for (let i = 0; c?.parent_id && i < 4; i++) c = cats.find((x) => x.id === c!.parent_id) || c;
  return c;
};

// Os produtos do palco: o que a pessoa tocou (se veio de uma faixa), depois os
// melhores descontos, de categorias diferentes, e de preferência sem fundo.
const escolherDestaques = (todos: Oferta[], cats: Cat[], tocado: string | null, meus: Oferta[]) => {
  const bons = [...todos].sort((a, b) => Number(!!recorteDe(b)) - Number(!!recorteDe(a)) || desconto(b) - desconto(a) || poupanca(b) - poupanca(a));
  const vistas = new Set<string>();
  const primeiros = bons.filter((p) => {
    const k = raiz(cats, p.category_id)?.id || "";
    if (vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
  const escolhido = todos.find((p) => p.id === tocado);
  // Os do painel vêm antes; o site completa os lugares que faltarem.
  const lista = [...(escolhido ? [escolhido] : []), ...meus, ...primeiros, ...bons];
  return lista.filter((p, i) => lista.findIndex((x) => x.id === p.id) === i).slice(0, LUGARES);
};

export const Montra = ({ modo }: { modo: Modo }) => {
  const m = MODOS[modo];
  const tema = m.tema;
  const { data, isLoading, isError, refetch } = useOfertas(m.tipo);
  const { data: cupoes = [] } = useCupoes();
  const guardado = useSiteSetting(CHAVE_PALCO);
  const palco = useMemo(() => lerPalco(guardado.data), [guardado.data]);
  const meus = useProdutos(modo === "promocoes" ? palco.escolhidos : []);
  const { key } = useLocation();
  const voltou = useNavigationType() === "POP";
  const [params, setParams] = useSearchParams();
  const cat = params.get("cat") || "";
  const so = params.get("so") || "";
  const tocado = params.get("produto");
  const pedida = params.get("ordem") as Ordem;
  const ordem: Ordem = ORDENS[pedida] ? pedida : modo === "frete-gratis" ? "vendidos" : "desconto";
  const [quantos, setQuantos] = useState(() => (voltou && memoria.get(key)?.quantos) || POR_VEZ);
  const [sorteio, setSorteio] = useState(false);
  const ancora = useRef<HTMLDivElement>(null);
  const fundo = useRef<HTMLDivElement>(null);

  const cats = data?.cats || [];
  const comRecorte = useCallback((p: Oferta) => (p.id in palco.recortes ? { ...p, recorte: palco.recortes[p.id] } : p), [palco]);
  const todos = useMemo(() => (data?.produtos || []).filter(m.filtro).map(comRecorte), [data, m, comRecorte]);
  const destaques = useMemo(() => escolherDestaques(todos, data?.cats || [], tocado, (meus.data || []).map(comRecorte)), [todos, data, tocado, meus.data, comRecorte]);
  const vendidos = useMemo(() => [...todos].sort(ORDENS.vendidos.ordem), [todos]);
  const atalhos = useMemo(
    () => ATALHOS.map((a) => ({ ...a, n: todos.filter(a.filtro).length })).filter((a) => a.n > 0 && a.n < todos.length),
    [todos],
  );

  const atalho = ATALHOS.find((a) => a.id === so);
  const doAtalho = atalho ? todos.filter(atalho.filtro) : todos;
  const contagem = new Map<string, { nome: string; n: number }>();
  doAtalho.forEach((p) => {
    const r = raiz(cats, p.category_id);
    if (r) contagem.set(r.id, { nome: r.name, n: (contagem.get(r.id)?.n || 0) + 1 });
  });
  const categorias = [...contagem.entries()].sort((a, b) => b[1].n - a[1].n);
  const lista = doAtalho.filter((p) => !cat || raiz(cats, p.category_id)?.id === cat).sort(ORDENS[ordem].ordem);
  const filtrado = !!(cat || atalho);
  const levados = vendidos.filter((p) => (p.sales_count || 0) > 0).slice(0, 8);
  const outras = lista.length < 8 ? todos.filter((p) => !lista.includes(p)).sort(ORDENS.desconto.ordem).slice(0, 16) : [];
  const extras = useFotosExtra([...levados.map((p) => p.id), ...lista.slice(0, quantos).map((p) => p.id)]);

  const maior = Math.max(0, ...todos.map(desconto));
  const maisPoupa = Math.max(0, ...todos.map(poupanca));
  const fim = todos.map((p) => p.promotion_ends_at).filter((d): d is string => !!d && new Date(d).getTime() > Date.now()).sort()[0];
  const gratis = todos.filter((p) => p.zonaGratis).length;
  const aAcabar = todos.filter((p) => restam(p)).length;

  const mudar = (novo: Record<string, string>) => {
    const p = new URLSearchParams(params);
    Object.entries(novo).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
    setQuantos(POR_VEZ);
  };
  const aosResultados = () => requestAnimationFrame(() => ancora.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const fechar = useCallback(() => setSorteio(false), []);
  const guardar = () => memoria.set(key, { y: window.scrollY, quantos });

  // Voltou atrás: vai para onde estava.
  const reposto = useRef(false);
  useEffect(() => {
    if (reposto.current || !todos.length) return;
    reposto.current = true;
    const m = voltou && memoria.get(key);
    if (m) setTimeout(() => window.scrollTo(0, m.y), 80);
  }, [todos, voltou, key]);

  // Ao chegar perto do fim, mostra mais.
  useEffect(() => {
    const el = fundo.current;
    if (!el || quantos >= lista.length) return;
    const o = new IntersectionObserver(([e]) => e.isIntersecting && setQuantos((q) => q + POR_VEZ), { rootMargin: "700px" });
    o.observe(el);
    return () => o.disconnect();
  }, [quantos, lista.length]);

  const noticias = [
    maior > 0 && `Até -${maior}% de desconto`,
    "Pague na entrega",
    gratis > 0 && modo !== "frete-gratis" && `${gratis} ofertas com entrega grátis`,
    ...cupoes.slice(0, 2).map((c) => `Cupão ${c.code}: ${c.discount_type === "percent" ? `${c.discount_value}%` : kz(c.discount_value)}`),
    aAcabar > 0 && `${aAcabar} ofertas nas últimas unidades`,
  ].filter(Boolean) as string[];

  const cabeca = (
    <div>
      <p className="text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-white/75">Zangu · a valer agora</p>
      <h1 className="text-[36px] md:text-[54px] xl:text-[68px] font-black leading-[0.95]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{m.titulo}</h1>
      <p className="mt-1 text-[14px] md:text-[17px] font-bold">
        {m.tipo === "frete"
          ? `${todos.length} produtos em que não pagas o transporte nas zonas indicadas`
          : <>Até <span className="text-[#ffe45c] text-[20px] md:text-[26px] font-black">-{maior}%</span> em {todos.length} produtos</>}
      </p>
      {m.tipo !== "frete" && maisPoupa > 0 && <p className="hidden lg:block text-[14px] text-white/85">Poupas até {kz(maisPoupa)} num só produto.</p>}
      {fim && m.tipo !== "frete" && <Relogio fim={fim} tema={tema} />}
    </div>
  );

  const botaoBranco = "min-h-[72px] md:min-h-[64px] rounded-[9px] border flex flex-col md:flex-row items-center justify-center gap-1 md:gap-3 px-1 py-1.5 text-center text-[11.5px] md:text-[15px] font-extrabold leading-tight active:scale-95 transition-transform";
  const iconeBotao = "w-9 h-9 md:w-11 md:h-11";

  // Espera pelas escolhas do painel, para o palco não trocar à vista.
  if (isLoading || guardado.isLoading || meus.isLoading) {
    return (
      <div className="pdp-body pb-10" style={{ background: tema.pagina }}>
        <div className="h-[520px] lg:h-[460px] animate-pulse" style={{ background: tema.heroi }} />
        <div className={`${GRELHA} px-3 md:px-6 pt-3 animate-pulse`}>{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="aspect-[3/5] rounded-[5px] bg-white" />)}</div>
      </div>
    );
  }
  if (isError || !todos.length) {
    return (
      <div className="pdp-body px-3 py-16 text-center" style={{ background: tema.pagina }}>
        <p className="text-[17px] font-black" style={{ color: tema.escuro }}>{isError ? "Não conseguimos carregar as ofertas" : "Não há ofertas neste momento"}</p>
        {isError
          ? <button type="button" onClick={() => refetch()} className="mt-3 h-11 px-6 rounded-[4px] text-white text-[14px] font-extrabold" style={{ background: tema.barra }}>Tentar de novo</button>
          : <Link to="/categorias" className="mt-3 inline-flex h-11 px-6 items-center rounded-[4px] text-white text-[14px] font-extrabold" style={{ background: tema.barra }}>Ver todos os produtos</Link>}
      </div>
    );
  }

  return (
    <div onClickCapture={guardar} className="pdp-body pb-12" style={{ background: tema.pagina }}>
      <header className="relative overflow-hidden text-white" style={{ background: tema.heroi }}>
        <span aria-hidden className="zg-luz absolute -top-24 right-[-20%] w-[80%] h-[420px] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(255,150,110,0.45), transparent)" }} />
        <div className="relative mx-auto max-w-[1920px] px-3 md:px-6 pt-4 pb-3 md:py-6">
          <Palco lista={destaques} tema={tema} maior={maior} escolhido={tocado} cabeca={cabeca} />
        </div>
        <span aria-hidden className="absolute left-0 bottom-0 z-10 h-9 w-12 flex items-center justify-center" style={{ background: tema.faixa }}><Peca nome="megafone" className="w-8 h-8" /></span>
        <div className="zg-faixa relative" style={{ background: tema.faixa }}>
          <div className="zg-correr flex w-max py-2" style={{ animationDuration: `${noticias.length * 7}s` }}>
            {[0, 1].map((copia) => (
              <div key={copia} aria-hidden={copia ? true : undefined} className="flex">
                {[...noticias, ...noticias].map((t, i) => (
                  <span key={i} className="flex items-center whitespace-nowrap text-[13px] font-extrabold">
                    <span className="px-4">{t}</span><span aria-hidden className="w-1.5 h-1.5 rounded-full bg-[#ffe45c]" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1920px] px-3 md:px-6">
        <nav aria-label="Mais ofertas" className="mt-3 grid grid-cols-4 gap-2">
          <button type="button" onClick={() => setSorteio(true)} className={botaoBranco} style={{ background: tema.inactivo.background, borderColor: tema.activo.borderColor, color: tema.inactivo.color }}>
            <Peca nome="presente" className={iconeBotao} />Sortear oferta
          </button>
          <Link to="/cupoes" className={botaoBranco} style={tema.inactivo}><Peca nome="etiqueta" className={iconeBotao} />Cupões</Link>
          <Link to={modo === "ofertas-relampago" ? "/promocoes" : "/campanha/ofertas-relampago"} className={botaoBranco} style={tema.inactivo}>
            <Peca nome={modo === "ofertas-relampago" ? "saco" : "raio"} className={iconeBotao} />{modo === "ofertas-relampago" ? "Promoções" : "Relâmpago"}
          </Link>
          <Link to={modo === "frete-gratis" ? "/promocoes" : "/campanha/frete-gratis"} className={botaoBranco} style={tema.inactivo}>
            <Peca nome={modo === "frete-gratis" ? "saco" : "camiao"} className={iconeBotao} />{modo === "frete-gratis" ? "Promoções" : "Entrega grátis"}
          </Link>
        </nav>

        {!filtrado && <Rio lista={vendidos.slice(0, 28)} tema={tema} />}

        {atalhos.length > 0 && (
          <div className={`mt-3 grid grid-cols-2 gap-2 md:gap-3 ${["md:grid-cols-1", "md:grid-cols-2", "md:grid-cols-3", "md:grid-cols-4"][atalhos.length - 1]}`}>
            {atalhos.map((a, k) => {
              const activo = so === a.id;
              return (
                <button key={a.id} type="button" aria-pressed={activo} onClick={() => { mudar({ so: activo ? "" : a.id, cat: "" }); if (!activo) aosResultados(); }}
                  className={`relative h-[112px] md:h-[150px] overflow-hidden rounded-[10px] border p-2.5 md:p-4 text-left active:scale-[0.98] transition-transform ${activo ? "ring-4 ring-[#ff7a1a]" : ""} ${atalhos.length % 2 && k === atalhos.length - 1 ? "col-span-2 md:col-span-1" : ""}`}
                  style={tema.inactivo}>
                  <Peca nome={a.icone} className={`absolute right-1 bottom-1 w-[46%] max-w-[118px] h-[84%] object-right-bottom drop-shadow-[0_8px_8px_rgba(90,40,0,0.22)]`} />
                  <span className="relative block text-[25px] md:text-[38px] font-black leading-none" style={{ fontFamily: "'Space Grotesk', sans-serif", color: tema.forte }}>{a.grande}</span>
                  <span className="relative block max-w-[62%] text-[12.5px] md:text-[15px] font-bold leading-tight">{a.nome}</span>
                  <span className="absolute left-2.5 bottom-2.5 md:left-4 md:bottom-4 rounded-[5px] px-2 py-0.5 text-[11.5px] font-black text-white" style={{ background: tema.activo.background }}>{activo ? "A mostrar ✓" : `${a.n} ofertas`}</span>
                </button>
              );
            })}
          </div>
        )}

        <FaixaCupoes tema={tema} />

        {!filtrado && levados.length >= 4 && (
          <section className="mt-5">
            <h2 className="flex items-center gap-2 text-[20px] md:text-[24px] font-black" style={{ color: tema.escuro }}><Peca nome="subida" className="w-9 h-9 md:w-11 md:h-11" />Os que mais saem</h2>
            <div className="mt-2 flex gap-2 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 md:grid md:grid-cols-4 xl:grid-cols-8 md:gap-3">
              {levados.map((p, i) => (
                <div key={p.id} className="w-[172px] flex-shrink-0 md:w-auto flex"><CartaoPromo p={p} tema={tema} extras={extras[p.id]} lugar={i + 1} /></div>
              ))}
            </div>
          </section>
        )}

        <div ref={ancora} className="scroll-mt-[96px] md:scroll-mt-[112px]" />
        <h2 className="mt-5 flex items-center gap-2 text-[20px] md:text-[24px] font-black" style={{ color: tema.escuro }}>
          <Peca nome="percentagem" className="w-9 h-9 md:w-11 md:h-11" />
          {atalho ? `${atalho.grande} ${atalho.nome}` : "Todas as ofertas"}
          <span className="min-w-[34px] rounded-[8px] border-2 border-[#ecd9c2] px-1.5 py-0.5 text-center text-[14px] font-black leading-tight text-white" style={{ background: tema.activo.background }}>{lista.length}</span>
        </h2>
        <div className="sticky top-[calc(96px+env(safe-area-inset-top))] md:top-[112px] z-30 -mx-3 px-3 md:-mx-6 md:px-6 py-2" style={{ background: tema.pagina }}>
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
            <select aria-label="Ordenar" value={ordem} onChange={(e) => mudar({ ordem: e.target.value })}
              className="flex-shrink-0 h-10 rounded-[8px] border-2 px-2 text-[13px] font-extrabold outline-none" style={tema.ordem}>
              {(Object.keys(ORDENS) as Ordem[]).filter((o) => m.tipo !== "frete" || o === "vendidos" || o === "barato").map((o) => <option key={o} value={o}>{ORDENS[o].nome}</option>)}
            </select>
            {[["", { nome: "Tudo", n: doAtalho.length }] as const, ...categorias].map(([id, c]) => {
              const activo = cat === id;
              return (
                <button key={id || "tudo"} type="button" aria-pressed={activo} onClick={() => mudar({ cat: activo ? "" : id })}
                  className="flex-shrink-0 h-10 px-3.5 rounded-[8px] border text-[13px] font-extrabold whitespace-nowrap"
                  style={activo ? tema.activo : tema.inactivo}>
                  {c.nome} <span className="opacity-60">{c.n}</span>
                </button>
              );
            })}
            {filtrado && <button type="button" onClick={() => mudar({ cat: "", so: "" })} className="flex-shrink-0 h-10 px-3 text-[13px] font-extrabold text-[#0053E2] whitespace-nowrap">Limpar</button>}
          </div>
        </div>

        {lista.length ? (
          <div className={GRELHA}>
            {lista.slice(0, quantos).map((p) => <CartaoPromo key={p.id} p={p} tema={tema} extras={extras[p.id]} />)}
          </div>
        ) : (
          <p className="rounded-[5px] bg-white px-4 py-8 text-center text-[14px] font-bold text-[#2B1A10]">
            Não há ofertas com esta escolha. <button type="button" onClick={() => mudar({ cat: "", so: "" })} className="font-extrabold text-[#0053E2]">Ver todas</button>
          </p>
        )}
        <div ref={fundo} aria-hidden className="h-1" />

        {outras.length > 0 && (
          <section className="mt-6">
            <h2 className="text-[20px] font-black" style={{ color: tema.escuro }}>Mais ofertas para ti</h2>
            <div className={`mt-2 ${GRELHA}`}>{outras.map((p) => <CartaoPromo key={p.id} p={p} tema={tema} />)}</div>
          </section>
        )}
      </div>

      {sorteio && <Sorteio lista={todos} tema={tema} onFechar={fechar} />}
    </div>
  );
};

const Promocoes = () => <Montra modo="promocoes" />;

export default Promocoes;
