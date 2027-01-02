import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, ShoppingCart } from "lucide-react";
import { useComprar } from "@/components/home/Cartao";
import { kz, paginaLoja, semExemplo, type Cat, type Loja, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Os quadros grandes do mosaico (só no computador): uma oferta, uma colecção
// e uma loja, metidos no meio dos produtos para a lista ter ritmo.
// Cada um ocupa dois cartões de largura e dois de altura.
// ─────────────────────────────────────────────────────────────────────────

const display = { fontFamily: "'Space Grotesk', sans-serif" };

export type Quadro =
  | { tipo: "oferta"; p: P }
  | { tipo: "colecao"; cat: Cat; itens: P[] }
  | { tipo: "loja"; loja: Loja; itens: P[] };

const FUNDOS = ["linear-gradient(150deg,#5c0b14,#d62f3f)", "linear-gradient(150deg,#0d2438,#1f5f86)", "linear-gradient(150deg,#0f3d2e,#1f7a55)"];

// Enche os quadros com o que há: alterna os três tipos e não repete.
export function montarQuadros(products: P[], cats: Cat[], lojas: Loja[]): Quadro[] {
  const comFoto = products.filter((p) => p.image_url);
  const ofertas = [...comFoto].filter((p) => p.discount_percent).sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0));
  const colecoes = cats.filter((c) => c.parent_id)
    .map((cat) => ({ cat, itens: comFoto.filter((p) => p.category_id === cat.id) }))
    .filter((x) => x.itens.length >= 4).sort((a, b) => b.itens.length - a.itens.length);
  const deLojas = lojas
    .map((loja) => ({ loja, itens: comFoto.filter((p) => (loja.empresa ? p.company_id === loja.id : p.seller_id === loja.id)) }))
    .filter((x) => x.itens.length >= 3);
  const saida: Quadro[] = [];
  for (let i = 0; i < 12; i++) {
    const o = ofertas[i * 3];
    if (o) saida.push({ tipo: "oferta", p: o });
    const c = colecoes[i];
    if (c) saida.push({ tipo: "colecao", cat: c.cat, itens: c.itens.slice(0, 4) });
    const l = deLojas[i];
    if (l) saida.push({ tipo: "loja", loja: l.loja, itens: l.itens.slice(0, 3) });
  }
  return saida;
}

const Oferta = ({ p, n }: { p: P; n: number }) => {
  const navigate = useNavigate();
  const { comprar, ocupado, feito } = useComprar(p.id);
  return (
    <div data-produto className="absolute inset-0 flex flex-col p-5 text-white" style={{ background: FUNDOS[n % FUNDOS.length] }}>
      <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-white/75">Oferta em destaque</p>
      <button onClick={() => navigate(`/produto/${p.id}`)} aria-label={p.title} className="relative my-4 flex-1 min-h-0 rounded-[14px] overflow-hidden group"
        style={{ background: "radial-gradient(ellipse at 50% 45%, #fff 0%, #FFFDF9 55%, #F3E9DC 100%)" }}>
        <img src={p.image_url!} alt="" loading="lazy" className="absolute inset-[7%] w-[86%] h-[86%] object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-110" />
        <span className="absolute top-3 right-3 w-14 h-14 rounded-full bg-[#FFC24B] text-[#2B1A10] text-[17px] font-extrabold flex items-center justify-center rotate-12">-{p.discount_percent}%</span>
      </button>
      <p className="text-[17px] font-semibold leading-snug line-clamp-2">{p.title}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="min-w-0">
          {p.old_price && <span className="block text-[13.5px] text-white/60 line-through">{kz(p.old_price)}</span>}
          <span className="block text-[32px] font-extrabold leading-none whitespace-nowrap" style={display}>{kz(p.price)}</span>
        </p>
        <button onClick={comprar} disabled={ocupado} className="h-11 px-5 rounded-[6px] font-extrabold text-[14px] inline-flex items-center gap-2 active:scale-95 transition-transform" style={{ background: feito ? "#158A4A" : "#F97316" }}>
          {feito ? <><Check className="w-4 h-4" /> Já está</> : <><ShoppingCart className="w-4 h-4" /> Levar</>}
        </button>
      </div>
    </div>
  );
};

const Colecao = ({ cat, itens }: { cat: Cat; itens: P[] }) => {
  const navigate = useNavigate();
  const desde = Math.min(...itens.map((p) => Number(p.price)));
  return (
    <div className="absolute inset-0 flex flex-col p-5 bg-[#F6EDE0] text-[#2B1A10]">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[26px] font-bold leading-tight truncate" style={display}>{cat.name}</p>
          <p className="text-[14px] font-semibold opacity-75">Desde {kz(desde)}</p>
        </div>
        <button onClick={() => navigate(`/categoria/${cat.slug}`)} className="flex-shrink-0 h-10 px-4 rounded-[6px] bg-[#2B1A10] text-white text-[13px] font-bold inline-flex items-center gap-1.5">
          Ver tudo <ArrowRight className="w-4 h-4" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 grid-rows-2 gap-2.5 flex-1 min-h-0">
        {itens.map((p) => (
          <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} title={p.title} className="relative min-h-0 rounded-[10px] bg-white overflow-hidden group">
            <img src={p.image_url!} alt={p.title} loading="lazy" className="absolute inset-x-3 top-3 bottom-8 w-[calc(100%-24px)] h-[calc(100%-44px)] object-contain transition-transform duration-500 group-hover:scale-110" />
            <span className="absolute left-2.5 bottom-2 text-[14px] font-extrabold">{kz(p.price)}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

const DeLoja = ({ loja, itens }: { loja: Loja; itens: P[] }) => {
  const navigate = useNavigate();
  const nome = semExemplo(loja.name);
  return (
    <div className="absolute inset-0 flex flex-col bg-[#2B1A10] text-white">
      <button onClick={() => navigate(paginaLoja(loja))} className="relative block h-[38%] w-full overflow-hidden" aria-label={`Visitar ${nome}`}>
        <span className="absolute inset-0" style={{ background: "linear-gradient(120deg,#4a2812,#c8642a)" }} />
        {loja.cover_url && <img src={loja.cover_url} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
        <span className="absolute inset-0 bg-gradient-to-t from-[#2B1A10] via-transparent to-transparent" />
      </button>
      <div className="flex-1 min-h-0 flex flex-col px-5 pb-5 -mt-8 relative">
        <span className="w-16 h-16 rounded-full border-[3px] border-white bg-white overflow-hidden flex items-center justify-center text-[22px] font-extrabold text-[#2B1A10]">
          {loja.logo_url ? <img src={loja.logo_url} alt="" className="w-full h-full object-cover" /> : nome.charAt(0)}
        </span>
        <p className="mt-2 text-[24px] font-bold leading-tight truncate" style={display}>{nome}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 flex-1 min-h-0">
          {itens.map((p) => (
            <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} title={p.title} className="flex flex-col min-h-0 rounded-[10px] bg-white p-2 text-[#2B1A10]">
              <span className="relative block flex-1 min-h-0">
                <img src={p.image_url!} alt={p.title} loading="lazy" className="absolute inset-0 w-full h-full object-contain" />
              </span>
              <span className="mt-1 text-[13px] font-extrabold whitespace-nowrap overflow-hidden">{kz(p.price)}</span>
            </button>
          ))}
        </div>
        <button onClick={() => navigate(paginaLoja(loja))} className="mt-3 h-11 w-full rounded-[6px] bg-white text-[#2B1A10] text-[14px] font-extrabold inline-flex items-center justify-center gap-2">
          Visitar a loja <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const QuadroGrande = ({ q, n }: { q: Quadro; n: number }) =>
  q.tipo === "oferta" ? <Oferta p={q.p} n={Math.floor(n / 3)} />
  : q.tipo === "colecao" ? <Colecao cat={q.cat} itens={q.itens} />
  : <DeLoja loja={q.loja} itens={q.itens} />;
