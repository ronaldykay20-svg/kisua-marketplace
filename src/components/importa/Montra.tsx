import { useState } from "react";
import { Link2 } from "lucide-react";
import { calcular, kz, LOJAS, usd, type ProdutoMontra, type Taxas } from "./comum";

// A montra do «Importa Connosco»: produtos de lojas de fora já com o preço todo em kwanzas.

const Montra = ({ itens, aCarregar, falhou, tentar, taxas, escolher }: {
  itens: ProdutoMontra[]; aCarregar: boolean; falhou: boolean; tentar: () => void; taxas: Taxas; escolher: (id: string) => void;
}) => {
  const [loja, setLoja] = useState("Todas");
  const lojas = LOJAS.filter((l) => itens.some((i) => i.loja === l));
  const vistos = loja === "Todas" ? itens : itens.filter((i) => i.loja === loja);
  const total = (m: ProdutoMontra) => calcular(taxas, Number(m.preco_usd), 1, taxas.frete_gratis ? 0 : Number(m.envio_usd ?? taxas.envio_usd)).total;
  const caixa = "rounded-[6px] bg-white px-4 py-8 text-center text-[13.5px] leading-snug text-[#6b5b4d]";

  return (
    <section aria-label="Montra de importação">
      <h2 className="text-[18px] font-extrabold text-[#14100c]">Montra de importação</h2>
      {lojas.length > 1 && (
        <div className="mt-2 flex gap-1.5 overflow-x-auto scrollbar-hide">
          {["Todas", ...lojas].map((l) => (
            <button key={l} aria-pressed={loja === l} onClick={() => setLoja(l)}
              className={`h-9 flex-shrink-0 rounded-[5px] px-3.5 text-[13px] font-bold ${loja === l ? "bg-[#14100c] text-white" : "bg-white text-[#2B1A10]"}`}>{l}</button>
          ))}
        </div>
      )}
      {aCarregar ? <div className="mt-2 h-40 animate-pulse rounded-[6px] bg-[#F1ECE5]" />
        : falhou ? <div className={`${caixa} mt-2`}>Não consegui abrir a montra. <button onClick={tentar} className="font-bold text-[#0053E2] underline">Tentar de novo</button></div>
        : !vistos.length ? <div className={`${caixa} mt-2`}>Ainda estamos a escolher os produtos. Entretanto, cola na caixa acima o link de qualquer um.</div>
        : (
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {vistos.map((m) => (
              <button key={m.id} onClick={() => escolher(m.id)} className="flex min-w-0 flex-col overflow-hidden rounded-[5px] bg-white text-left active:scale-[0.99]">
                <span className="flex aspect-square w-full items-center justify-center bg-white">
                  {m.imagem
                    ? <img src={m.imagem} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                    : <Link2 className="h-8 w-8 text-[#C9BBA8]" />}
                </span>
                <span className="flex flex-1 flex-col p-2">
                  <span className="text-[17px] font-extrabold leading-tight text-[#14100c] tabular-nums">{kz(total(m))}</span>
                  <span className="mt-1 text-[13px] leading-snug text-[#2B1A10] line-clamp-2">{m.titulo}</span>
                  <span className="mt-1 text-[11.5px] text-[#7A6A5B]">{m.loja} · {usd(Number(m.preco_usd))} lá fora</span>
                  <span className="mt-auto pt-1.5 text-[13px] font-extrabold text-[#0053E2]">Importar ›</span>
                </span>
              </button>
            ))}
          </div>
        )}
      {vistos.length > 0 && <p className="mt-2 text-[12px] text-[#7A6A5B]">Preço estimado para 1 unidade, já com envio, alfândega, comissão e entrega.</p>}
    </section>
  );
};

export default Montra;
