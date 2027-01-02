import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown } from "lucide-react";
import { kz, type Cat, type P } from "@/components/home/dados";
import type { Departamento } from "@/lib/departamentos";

// ─────────────────────────────────────────────────────────────────────────
// A sala do departamento (só no computador): em vez de uma faixa, entra-se
// numa loja por dentro. Cada subcategoria é um nicho em arco, iluminado, com
// a peça pousada na prateleira. Com poucas subcategorias, os nichos que
// faltam mostram as peças mais vendidas, para a parede nunca ficar vazia.
// ─────────────────────────────────────────────────────────────────────────

const display = { fontFamily: "'Space Grotesk', sans-serif" };
const ALTURAS = [352, 408, 372, 428, 362, 396, 340]; // alturas desencontradas, como numa parede a sério
const MAXIMO = 7;
const MINIMO = 6;

interface Nicho { id: string; nome: string; img: string; nota: string; para: string }

// a mesma fotografia guardada em sítios diferentes conta como uma só
const ficheiro = (u: string) => u.split("?")[0].split("/").pop()!.replace(/\.[a-z0-9]+$/i, "").toLowerCase();

const porVendas = (l: P[]) => [...l].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));

const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

const Sala = ({ dep, subs, products, nLojas }: { dep: Departamento; subs: Cat[]; products: P[]; nLojas: number }) => {
  const navigate = useNavigate();

  const nichos = useMemo<Nicho[]>(() => {
    const usadas = new Set<string>();
    const deSubs: Nicho[] = [];
    for (const c of subs) {
      const meus = products.filter((p) => p.category_id === c.id);
      const img = c.image_url || porVendas(meus).find((p) => p.image_url)?.image_url;
      if (!img || !meus.length || deSubs.length >= MAXIMO) continue;
      usadas.add(ficheiro(img));
      deSubs.push({ id: c.id, nome: c.name, img, nota: `desde ${kz(Math.min(...meus.map((p) => p.price)))}`, para: `/categoria/${c.slug}` });
    }
    const resto: Nicho[] = [];
    for (const p of porVendas(products)) {
      if (deSubs.length + resto.length >= MINIMO) break;
      if (!p.image_url || usadas.has(ficheiro(p.image_url))) continue;
      usadas.add(ficheiro(p.image_url));
      resto.push({ id: p.id, nome: p.title, img: p.image_url, nota: kz(p.price), para: `/produto/${p.id}` });
    }
    return [...deSubs, ...resto];
  }, [subs, products]);

  return (
    <header className="relative overflow-hidden rounded-[10px] text-white [--e:0.84] 2xl:[--e:1]" style={{ background: dep.fundo }}>
      {/* parede com ripas e chão */}
      <span aria-hidden className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg, rgba(255,255,255,0.045) 0 2px, transparent 2px 44px)" }} />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[78px] border-t border-white/20 bg-gradient-to-b from-black/25 to-black/55" />

      <div className="relative flex items-end gap-6 2xl:gap-9 pl-9 2xl:pl-12 pr-6 pt-8">
        <div className="w-[230px] 2xl:w-[320px] shrink-0 self-center pb-10">
          <p className="text-[12.5px] font-bold uppercase tracking-[0.22em] text-white/65">Estás na secção</p>
          <h1 className="mt-2 text-[42px] 2xl:text-[60px] font-bold leading-[0.98] tracking-tight" style={display}>{dep.nome}</h1>
          <p className="mt-3 text-[15px] text-white/80">{products.length} produtos · {nLojas} {nLojas === 1 ? "loja" : "lojas"}</p>
          <button onClick={() => irPara("lojas-dep")} className="mt-7 h-12 px-6 rounded-[6px] bg-white text-[#1d130c] text-[15px] font-extrabold inline-flex items-center gap-2 active:scale-95 transition-transform">
            Ver as lojas <ArrowDown className="w-[18px] h-[18px]" />
          </button>
          <button onClick={() => irPara("produtos-dep")} className="mt-3 block text-[14px] font-bold underline underline-offset-4 text-white/90">Ver todos os produtos</button>
        </div>

        <div className="flex-1 min-w-0 flex items-end justify-between gap-2.5 2xl:gap-4">
          {nichos.map((n, i) => (
            <button key={n.id} onClick={() => navigate(n.para)}
              className="group flex-1 min-w-0 max-w-[250px] flex flex-col items-center animate-in fade-in slide-in-from-bottom-8 duration-700"
              style={{ animationDelay: `${i * 90}ms`, animationFillMode: "backwards" }}>
              <span className="relative block w-full overflow-hidden rounded-t-[999px] rounded-b-[3px]"
                style={{
                  height: `calc(${ALTURAS[i % ALTURAS.length]}px * var(--e))`,
                  background: "radial-gradient(ellipse at 50% 44%, #FFFFFF 0%, #FBF3E6 52%, #E2CBA6 100%)",
                  boxShadow: "inset 0 22px 34px -16px rgba(70,35,5,0.55), 0 0 0 3px rgba(255,216,150,0.5), 0 26px 44px -20px rgba(0,0,0,0.7)",
                }}>
                <span aria-hidden className="absolute left-[16%] right-[16%] -top-6 h-[62%] rounded-full bg-white/80 blur-2xl opacity-70 group-hover:opacity-100 transition-opacity duration-500" />
                <span aria-hidden className="absolute left-[20%] right-[20%] bottom-[30px] h-3 rounded-[50%] bg-black/30 blur-[6px] transition-transform duration-500 group-hover:scale-75" />
                <img src={n.img} alt="" draggable={false}
                  className="absolute left-[9%] bottom-[36px] w-[82%] h-[56%] object-contain object-bottom mix-blend-multiply transition-transform duration-500 ease-out group-hover:-translate-y-3 group-hover:scale-[1.07]" />
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-[30px] border-t-2 border-[#F4DFBB]" style={{ background: "linear-gradient(180deg,#C9A677,#8A6238)" }} />
              </span>
              <span className="h-[78px] w-full flex flex-col items-center justify-center text-center px-1">
                <span className="block max-w-full text-[13px] 2xl:text-[15px] font-extrabold leading-tight line-clamp-2 group-hover:underline underline-offset-4">{n.nome}</span>
                <span className="block mt-0.5 text-[12px] 2xl:text-[12.5px] text-white/70 whitespace-nowrap">{n.nota}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};

export default Sala;
