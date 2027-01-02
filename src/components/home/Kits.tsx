import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ShoppingCart } from "lucide-react";
import { pedirContacto } from "@/components/auth/CompraRapida";
import { useAddToCart } from "@/hooks/useCartActions";
import { useAuth } from "@/contexts/AuthContext";
import { voarParaCarrinho } from "@/lib/movimento";
import { kz, type Cat, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// Kits prontos (só no computador): quatro painéis altos. Parado, as três
// peças estão montadas como uma montagem; com o rato em cima, separam-se e
// cada uma mostra o nome e o preço. Um clique leva o kit inteiro.
// ─────────────────────────────────────────────────────────────────────────

const display = { fontFamily: "'Space Grotesk', sans-serif" };

// Cada peça: as categorias onde procurar e o que faz sentido no conjunto,
// por ordem de preferência. Sem nada que encaixe, o kit não aparece.
interface Peca { slugs: string[]; quer: RegExp[] }

const KITS: { id: string; nome: string; linha: string; fundo: string; tinta: string; pecas: Peca[] }[] = [
  { id: "visual", nome: "Visual novo", linha: "Casaco, ténis e relógio", fundo: "#E6F0E4", tinta: "#17402A", pecas: [
    { slugs: ["casacos-hoodies", "t-shirts-camisas"], quer: [/casaco/i, /hoodie|camisola/i, /t-shirt|camisa/i] },
    { slugs: ["calcado"], quer: [/t[eé]nis|sapatilha/i, /sapato|bota/i] },
    { slugs: ["relogios", "smartwatches"], quer: [/rel[oó]gio|smartwatch/i] },
  ] },
  { id: "estudo", nome: "Trabalho e estudo", linha: "Tablet, auscultadores e energia", fundo: "#E3ECF8", tinta: "#13294B", pecas: [
    { slugs: ["computadores"], quer: [/^tablet (preto )?\d/i, /^tablet/i, /^port[aá]til|^computador port[aá]til/i] },
    { slugs: ["audio"], quer: [/headphones/i, /^auscultador/i] },
    { slugs: ["carregadores-cabos", "acessorios-telemovel"], quer: [/power ?bank/i, /carregador/i] },
  ] },
  { id: "cozinha", nome: "Cozinha pronta", linha: "Para começar a cozinhar já hoje", fundo: "#FBE9DA", tinta: "#6E2718", pecas: [
    { slugs: ["electrodomesticos"], quer: [/air ?fryer/i, /liquidificadora/i, /chaleira/i] },
    { slugs: ["cozinha"], quer: [/conjunto de panelas/i, /panela|frigideira/i] },
    { slugs: ["cozinha", "casa"], quer: [/herm[eé]tic/i, /ch[aá]vena|faqueiro|pratos|talheres/i] },
  ] },
  { id: "sair", nome: "Sair a brilhar", linha: "Vestido, mala e perfume", fundo: "#F5E2ED", tinta: "#5A1B45", pecas: [
    { slugs: ["vestidos-saias"], quer: [/^vestido/i] },
    { slugs: ["malas-acessorios"], quer: [/carteira de m[aã]o/i, /mala de senhora/i, /bolsa tiracolo/i] },
    { slugs: ["beleza-higiene"], quer: [/perfume/i, /batom/i] },
  ] },
];

// Posições das três peças: montadas (montagem) e separadas (lista)
const MONTADO = [
  { left: "4%", top: "2%", width: "64%", height: "68%", transform: "rotate(-4deg)", zIndex: 1 },
  { left: "46%", top: "30%", width: "52%", height: "50%", transform: "rotate(5deg)", zIndex: 2 },
  { left: "14%", top: "62%", width: "44%", height: "37%", transform: "rotate(-1deg)", zIndex: 3 },
];
const SEPARADO = [0, 1, 2].map((k) => ({ left: "0%", top: `${k * 33.7}%`, width: "100%", height: "32%", transform: "rotate(0deg)", zIndex: 1 }));

interface Kit { id: string; nome: string; linha: string; fundo: string; tinta: string; itens: P[] }

const Painel = ({ kit }: { kit: Kit }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const add = useAddToCart();
  const [aberto, setAberto] = useState(false);
  const [estado, setEstado] = useState<"" | "a juntar" | "feito">("");
  const caixa = useRef<HTMLDivElement>(null);
  const total = kit.itens.reduce((s, p) => s + Number(p.price), 0);

  const juntar = async () => {
    setEstado("a juntar");
    caixa.current?.querySelectorAll("img").forEach((img, k) => window.setTimeout(() => voarParaCarrinho(img), k * 140));
    try {
      for (const p of kit.itens) await add.mutateAsync({ productId: p.id, quantity: 1 });
      setEstado("feito");
    } catch { setEstado(""); }
  };
  const levar = () => (user ? juntar() : pedirContacto(navigate, juntar));

  return (
    <article onMouseEnter={() => setAberto(true)} onMouseLeave={() => setAberto(false)}
      onFocus={() => setAberto(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAberto(false); }}
      className="flex flex-col rounded-[10px] p-5 min-w-0" style={{ background: kit.fundo, color: kit.tinta }}>
      <h3 className="text-[23px] font-bold leading-tight" style={display}>{kit.nome}</h3>
      <p className="mt-0.5 text-[13.5px] opacity-80">{kit.linha}</p>

      <div ref={caixa} className="relative mt-3 h-[330px]">
        {kit.itens.map((p, k) => (
          <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} aria-label={`${p.title}, ${kz(p.price)}`}
            className="absolute flex items-stretch overflow-hidden rounded-[10px] bg-white text-left shadow-[0_14px_28px_-14px_rgba(0,0,0,0.4)] transition-all duration-500 ease-out motion-reduce:transition-none"
            style={aberto ? SEPARADO[k] : MONTADO[k]}>
            <span className={`relative block flex-shrink-0 transition-all duration-500 ${aberto ? "w-[38%]" : "w-full"}`}>
              <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" className="absolute inset-2 w-[calc(100%-16px)] h-[calc(100%-16px)] object-contain" />
            </span>
            <span className={`min-w-0 flex-1 flex flex-col justify-center pr-2.5 transition-opacity duration-300 ${aberto ? "opacity-100 delay-150" : "opacity-0"}`}>
              <span className="text-[12.5px] leading-snug text-[#4b4540] line-clamp-2">{p.title}</span>
              <span className="mt-1 text-[16px] font-extrabold leading-none text-[#14100c] whitespace-nowrap">{kz(p.price)}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold opacity-75">As 3 peças</p>
          <p className="text-[24px] font-extrabold leading-none whitespace-nowrap" style={display}>{kz(total)}</p>
        </div>
        <button onClick={levar} disabled={estado === "a juntar"}
          className="h-11 px-4 rounded-[6px] text-[14px] font-extrabold text-white inline-flex items-center gap-2 whitespace-nowrap active:scale-95 transition-transform disabled:opacity-60"
          style={{ background: estado === "feito" ? "#158A4A" : kit.tinta }}>
          {estado === "feito" ? <><Check className="w-4 h-4" /> No carrinho</> : <><ShoppingCart className="w-4 h-4" /> Levar o kit</>}
        </button>
      </div>
    </article>
  );
};

const Kits = ({ products, cats }: { products: P[]; cats: Cat[] }) => {
  const kits = useMemo<Kit[]>(() => {
    const usados = new Set<string>();
    return KITS.map((k) => {
      const itens: P[] = [];
      k.pecas.forEach(({ slugs, quer }) => {
        const ids = new Set(cats.filter((c) => slugs.includes(c.slug)).map((c) => c.id));
        const lista = products.filter((p) => p.category_id && ids.has(p.category_id) && p.image_url
          && (p.stock === undefined || p.stock === null || p.stock > 0) && !usados.has(p.id) && !usados.has(p.image_url))
          .sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0) || a.id.localeCompare(b.id));
        let escolhido: P | undefined;
        for (const r of quer) { escolhido = lista.find((p) => r.test(p.title)); if (escolhido) break; }
        if (escolhido) { usados.add(escolhido.id); usados.add(escolhido.image_url!); itens.push(escolhido); }
      });
      return { ...k, itens };
    }).filter((k) => k.itens.length === 3);
  }, [products, cats]);

  if (kits.length < 2) return null;

  return (
    <section aria-label="Kits prontos">
      <div className="flex items-baseline gap-3 mb-3">
        <h2 className="text-[24px] font-extrabold text-[#14100c]" style={display}>Kits prontos</h2>
        <p className="text-[14px] text-gray-500">Passa o rato para veres as peças. Um clique leva o conjunto todo.</p>
      </div>
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${kits.length}, minmax(0, 1fr))` }}>
        {kits.map((k) => <Painel key={k.id} kit={k} />)}
      </div>
    </section>
  );
};

export default Kits;
