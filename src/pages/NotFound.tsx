import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Compass, Search } from "lucide-react";
import Cartao from "@/components/home/Cartao";
import { useVitrine } from "@/components/home/dados";

const SAIDAS = [
  { para: "/", nome: "Início" }, { para: "/categorias", nome: "Categorias" }, { para: "/promocoes", nome: "Promoções" },
  { para: "/vendedores", nome: "Lojas" }, { para: "/ajuda", nome: "Ajuda" },
];

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [procura, setProcura] = useState("");
  const { data } = useVitrine();
  const sugestoes = [...(data?.products || [])].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).slice(0, 10);

  useEffect(() => {
    console.warn("Página não encontrada:", location.pathname);
  }, [location.pathname]);

  const procurar = (e: React.FormEvent) => {
    e.preventDefault();
    if (procura.trim()) navigate(`/pesquisa?q=${encodeURIComponent(procura.trim())}`);
  };

  return (
    <div className="pdp-body mx-auto max-w-[1240px] px-3 md:px-6 pt-4 pb-10">
      <div className="rounded-[6px] text-white text-center px-4 py-8" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>
        <Compass className="w-12 h-12 mx-auto opacity-90" />
        <h1 className="mt-2 text-[24px] md:text-[34px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Esta página não existe</h1>
        <p className="mt-1 text-[13.5px] text-white/85">O endereço pode ter mudado. Procura o que querias:</p>
        <form onSubmit={procurar} role="search" className="mx-auto mt-3 max-w-md flex items-center gap-2 h-12 pl-4 pr-1.5 rounded-[4px] bg-white">
          <Search className="w-4 h-4 text-[#8a6a4a]" />
          <input value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="O que procuras?" aria-label="Pesquisar" enterKeyHint="search" className="flex-1 min-w-0 bg-transparent text-[16px] text-[#2B1A10] focus:outline-none" />
          <button className="h-9 px-4 rounded-[4px] bg-[#F97316] text-white text-[13px] font-extrabold">Procurar</button>
        </form>
      </div>
      <nav aria-label="Ir para" className="mt-3 flex flex-wrap justify-center gap-2">
        {SAIDAS.map((s) => <Link key={s.para} to={s.para} className="h-10 px-4 rounded-[4px] border border-[#E5DACB] bg-white flex items-center text-[13.5px] font-bold text-[#3D1C08]">{s.nome}</Link>)}
      </nav>
      {sugestoes.length > 0 && (
        <section aria-label="Mais pedidos" className="mt-6">
          <h2 className="mb-2.5 text-[19px] font-extrabold text-[#2B1A10]">Mais pedidos</h2>
          <div className="flex gap-2.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0">
            {sugestoes.map((p) => <Cartao key={p.id} p={p} branco />)}
          </div>
        </section>
      )}
    </div>
  );
};

export default NotFound;
