import { pedirContacto } from "@/components/auth/CompraRapida";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, Shuffle, ShoppingCart } from "lucide-react";
import { useAddToCart } from "@/hooks/useCartActions";
import { useAuth } from "@/contexts/AuthContext";
import { kz, type Cat, type P } from "@/components/home/dados";

// ─────────────────────────────────────────────────────────────────────────
// "Quanto tens no bolso?": a pessoa diz o valor e monta-se um conjunto de
// três coisas que cabem nele. Pode trocar uma a uma ou baralhar tudo.
// ─────────────────────────────────────────────────────────────────────────

const VALORES = [10000, 15000, 20000, 30000, 40000, 50000, 60000, 80000, 100000, 150000, 200000, 300000, 500000];
const CONJUNTOS = [
  { id: "visual", nome: "Visual novo", pecas: [["t-shirts-camisas", "casacos-hoodies"], ["calcado"], ["relogios", "malas-acessorios"]] },
  { id: "tech", nome: "Tecnologia", pecas: [["audio"], ["smartwatches", "acessorios-telemovel"], ["carregadores-cabos"]] },
  { id: "casa", nome: "Para casa", pecas: [["electrodomesticos"], ["cozinha"], ["casa", "cuidado-pessoal"]] },
  { id: "presente", nome: "Um presente", pecas: [["relogios"], ["malas-acessorios"], ["beleza-higiene", "roupa-interior"]] },
];

const sorte = (semente: number) => () => {
  semente = (semente + 0x6d2b79f5) | 0;
  let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const soma = (v: P[]) => v.reduce((s, p) => s + Number(p.price), 0);

const Bolso = ({ products, cats }: { products: P[]; cats: Cat[] }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const add = useAddToCart();
  const [i, setI] = useState(5);
  const [tema, setTema] = useState(0);
  const [volta, setVolta] = useState(1);
  const [trocas, setTrocas] = useState<Record<number, P>>({});
  const valor = VALORES[i];

  const listas = useMemo(() => CONJUNTOS[tema].pecas.map((slugs) => {
    const ids = new Set(cats.filter((c) => slugs.includes(c.slug)).map((c) => c.id));
    return products.filter((p) => p.category_id && ids.has(p.category_id)).sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  }).filter((l) => l.length), [products, cats, tema]);

  const base = useMemo(() => {
    if (!listas.length) return [] as P[];
    const r = sorte(volta * 97 + tema * 13 + i);
    const cabem: P[][] = [];
    for (let n = 0; n < 500; n++) {
      // Sorteia entre o que ainda deixa espaço para as outras peças
      let resto = valor;
      const conj: P[] = [];
      for (let k = 0; k < listas.length; k++) {
        const minimoDosOutros = listas.slice(k + 1).reduce((s, l) => s + Number(l[0].price), 0);
        const pode = listas[k].filter((p) => p.price <= resto - minimoDosOutros);
        if (!pode.length) break;
        const p = pode[Math.floor(r() * pode.length)];
        conj.push(p);
        resto -= Number(p.price);
      }
      if (conj.length === listas.length) cabem.push(conj);
    }
    if (!cabem.length) return listas.map((l) => l[0]);
    // Dos que aproveitam melhor o dinheiro, escolhe um ao calhas
    cabem.sort((a, b) => soma(b) - soma(a));
    const bons = cabem.slice(0, Math.max(1, Math.ceil(cabem.length * 0.25)));
    return bons[Math.floor(r() * bons.length)];
  }, [listas, valor, volta]);

  const conjunto = base.map((p, k) => trocas[k] || p);
  if (conjunto.length < 2) return null;
  const total = soma(conjunto);
  const cabe = total <= valor;

  const limpar = () => setTrocas({});
  const trocar = (k: number) => {
    const limite = Math.max(valor - (total - Number(conjunto[k].price)), Number(conjunto[k].price));
    const pode = listas[k].filter((p) => p.price <= limite);
    if (pode.length < 2) return;
    const onde = pode.findIndex((p) => p.id === conjunto[k].id);
    setTrocas({ ...trocas, [k]: pode[(onde + 1 + Math.floor(Math.random() * Math.min(5, pode.length - 1))) % pode.length] });
  };
  const juntarTudo = async () => {
    for (const p of conjunto) await add.mutateAsync({ productId: p.id, quantity: 1 }).catch(() => {});
  };
  const levar = () => (user ? juntarTudo() : pedirContacto(navigate, juntarTudo));

  return (
    <section aria-label="Quanto tens no bolso" className="rounded-lg p-3.5 md:p-6 text-white" style={{ background: "linear-gradient(160deg,#2B1A10 0%,#4a2812 55%,#7a3b12 100%)" }}>
      <h2 className="text-[23px] md:text-[32px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Quanto tens no bolso?</h2>
      <p className="mt-1 text-[13.5px] md:text-[15px] leading-snug text-white/80">Diz o valor e juntamos um conjunto que cabe nele.</p>

      <div className="md:flex md:gap-8 md:items-start md:mt-2">
        <div className="md:w-[340px] md:flex-shrink-0">
          <p className="mt-3 text-[34px] md:text-[42px] font-extrabold leading-none text-[#FFC24B]">{kz(valor)}</p>
          <input type="range" min={0} max={VALORES.length - 1} value={i} aria-label="Valor que tens" aria-valuetext={kz(valor)}
            onChange={(e) => { setI(Number(e.target.value)); limpar(); }} className="w-full h-9 accent-[#F97316] cursor-pointer" />
          <div className="flex gap-2 overflow-x-auto scrollbar-hide md:flex-wrap">
            {CONJUNTOS.map((c, k) => (
              <button key={c.id} onClick={() => { setTema(k); limpar(); }} aria-pressed={tema === k}
                className="flex-shrink-0 h-9 px-3.5 rounded-[4px] text-[13px] font-bold border whitespace-nowrap"
                style={tema === k ? { background: "#fff", color: "#2B1A10", borderColor: "#fff" } : { borderColor: "rgba(255,255,255,0.4)" }}>{c.nome}</button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-w-0 xl:flex xl:gap-8">
          <div className="mt-3 md:mt-2 grid grid-cols-3 gap-2 md:gap-3 md:max-w-[620px] xl:max-w-none xl:flex-1 xl:min-w-0">
            {conjunto.map((p, k) => (
              <div key={`${k}-${p.id}`} className="min-w-0 rounded-md bg-white text-[#1a1a1a] overflow-hidden animate-in fade-in zoom-in-95 duration-300">
                <button onClick={() => navigate(`/produto/${p.id}`)} className="block w-full text-left">
                  <img src={p.image_url || "/placeholder.svg"} alt={p.title} className="w-full aspect-square md:aspect-auto md:h-[210px] object-contain p-1.5" />
                  <span className="block px-1.5 text-[14px] md:text-[17px] font-extrabold leading-tight whitespace-nowrap">{kz(p.price)}</span>
                  <span className="block px-1.5 pb-1.5 text-[11.5px] md:text-[13px] text-gray-500 truncate">{p.title}</span>
                </button>
                <button onClick={() => trocar(k)} aria-label={`Trocar ${p.title}`} className="w-full h-8 flex items-center justify-center gap-1 text-[12px] font-bold border-t border-[#EFE7DB]" style={{ color: "#0053E2" }}>
                  <RefreshCw className="w-3.5 h-3.5" />Trocar
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 md:max-w-[620px] xl:mt-2 xl:w-[300px] xl:flex-shrink-0 xl:flex xl:flex-col xl:justify-center">
            <div className="h-2.5 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (total / valor) * 100)}%`, background: cabe ? "#4ADE80" : "#F97316" }} />
            </div>
            <p className="mt-1.5 flex justify-between gap-2 text-[13px]">
              <span className="font-extrabold">Tudo: {kz(total)}</span>
              <span className={cabe ? "text-[#86EFAC]" : "text-[#FFC24B]"}>{cabe ? `sobram ${kz(valor - total)}` : `faltam ${kz(total - valor)}`}</span>
            </p>
            <div className="mt-2.5 flex gap-2 xl:mt-4 xl:flex-col">
              <button onClick={levar} disabled={add.isPending} className="flex-1 xl:flex-none h-11 xl:h-12 rounded-[4px] bg-[#F97316] font-extrabold text-[14.5px] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform">
                <ShoppingCart className="w-4 h-4" />Levar os {conjunto.length}
              </button>
              <button onClick={() => { setVolta(volta + 1); limpar(); }} className="h-11 px-4 rounded-[4px] border border-white/50 font-bold text-[14px] flex items-center justify-center gap-2">
                <Shuffle className="w-4 h-4" />Baralhar
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Bolso;
