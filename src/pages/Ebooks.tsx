import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, Search } from "lucide-react";
import { TEMAS_EBOOK, useEbooks } from "@/lib/digitais";
import CartaoEbook from "@/components/ebook/CartaoEbook";

const serifa = { fontFamily: "Georgia, 'Times New Roman', serif" };
const POR_VEZ = 24;

// A livraria: só e-books, por tema e com procura.
const Ebooks = () => {
  const { data, isLoading, isError, refetch } = useEbooks();
  const [params, setParams] = useSearchParams();
  const tema = TEMAS_EBOOK.find((t) => t.id === params.get("tema"));
  const [texto, setTexto] = useState("");
  const [quantos, setQuantos] = useState(POR_VEZ);
  const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const lista = (data || []).filter((p) => (!tema || tema.re.test(p.title)) && sem(p.title).includes(sem(texto.trim())));

  return (
    <div className="pdp-body min-h-screen bg-[#fbf8f2] pb-24">
      <header className="text-white" style={{ background: "radial-gradient(110% 100% at 15% 0%,#2a4066 0%,#17263d 50%,#0d1626 100%)" }}>
        <div className="mx-auto max-w-[1200px] px-4 pb-5 pt-3">
          <h1 className="mt-2 text-[30px] font-bold leading-tight md:text-[42px]" style={serifa}>Livraria digital</h1>
          <p className="text-[13.5px] text-white/70">{data ? `${data.length} e-books · ` : ""}sem entrega nem frete</p>
          <label className="mt-4 flex h-11 items-center gap-2 rounded-[4px] bg-white px-3 md:max-w-[520px]">
            <Search className="h-4 w-4 shrink-0 text-gray-400" />
            <input value={texto} onChange={(e) => { setTexto(e.target.value); setQuantos(POR_VEZ); }} placeholder="Procurar um livro" className="min-w-0 flex-1 bg-transparent text-base text-[#14100c] outline-none" />
          </label>
          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto scrollbar-hide px-4">
            {[{ id: "", nome: "Todos" }, ...TEMAS_EBOOK].map((t) => {
              const activo = (tema?.id || "") === t.id;
              return (
                <button key={t.id} onClick={() => { setParams(t.id ? { tema: t.id } : {}, { replace: true }); setQuantos(POR_VEZ); }}
                  className={`h-9 shrink-0 rounded-[4px] px-3.5 text-[13px] font-bold ${activo ? "bg-[#f1c66b] text-[#17263d]" : "bg-white/12 text-white"}`}>{t.nome}</button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1200px] px-3 pt-5">
        {isError ? (
          <div className="py-12 text-center">
            <p className="text-[14px] text-[#5d4c40]">Não consegui carregar os livros.</p>
            <button onClick={() => refetch()} className="mt-3 h-11 rounded-[4px] bg-[#17263d] px-5 text-[14px] font-bold text-white">Tentar de novo</button>
          </div>
        ) : isLoading ? <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin text-[#17263d]" />
        : !lista.length ? <p className="py-12 text-center text-[14px] text-[#5d4c40]">Nenhum livro com esse nome.</p>
        : (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 md:gap-x-5">
              {lista.slice(0, quantos).map((p) => <CartaoEbook key={p.id} p={p} />)}
            </div>
            {lista.length > quantos && (
              <button onClick={() => setQuantos((q) => q + POR_VEZ)} className="mx-auto mt-8 flex h-12 w-full items-center justify-center rounded-[4px] bg-[#17263d] text-[14.5px] font-extrabold text-white md:w-[360px]">Mostrar mais ({lista.length - quantos})</button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Ebooks;
