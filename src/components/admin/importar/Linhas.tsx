import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { botao, caixa, type Linha } from "./comum";
import { verLinhas } from "./leitura";

// Escolher só algumas linhas da loja (ex.: sandálias e chinelos).

const semAcentos = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const Linhas = ({ link, jaEscolhidas, confirmar, fechar }: {
  link: string;
  jaEscolhidas: Linha[];
  confirmar: (linhas: Linha[], plataforma: string) => void;
  fechar: () => void;
}) => {
  const [marcadas, setMarcadas] = useState(() => new Map(jaEscolhidas.map((l) => [l.id, l])));
  const [busca, setBusca] = useState("");
  const { data, error, isFetching } = useQuery({
    queryKey: ["linhas_da_loja", link],
    queryFn: () => verLinhas(link),
    retry: false,
    staleTime: 5 * 60_000,
  });
  const linhas = useMemo(() => {
    const termo = semAcentos(busca.trim());
    return (data?.linhas ?? []).filter((l) => !termo || semAcentos(l.nome).includes(termo));
  }, [data, busca]);

  const alternar = (l: Linha) => {
    const novo = new Map(marcadas);
    if (!novo.delete(l.id)) novo.set(l.id, l);
    setMarcadas(novo);
  };

  return (
    <div className="space-y-2 rounded-[5px] bg-[#FAF7F4] p-2.5">
      {isFetching && !data && <p className="flex items-center gap-1.5 text-xs text-[#7A6A5B]"><Loader2 className="h-4 w-4 animate-spin" /> A ver as categorias da loja… pode demorar um pouco</p>}
      {error && <p className="text-xs text-[#C62828]">{(error as Error).message}</p>}
      {data && (
        <>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[#7A6A5B]" />
            <input className={`${caixa} pl-8`} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={`Procurar em ${data.linhas.length} categorias (ex.: sandália)`} />
          </div>
          <ul className="max-h-64 divide-y divide-[#EFE7DC] overflow-y-auto rounded-[5px] border border-[#E5DACB] bg-white">
            {linhas.map((l) => (
              <li key={l.id}>
                <label className="flex items-center gap-2 px-2.5 py-2">
                  <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#F26A1B]" checked={marcadas.has(l.id)} onChange={() => alternar(l)} />
                  <span className="min-w-0 flex-1 text-[12.5px] text-[#2B1A10]">{l.nome}</span>
                  {l.total != null && <span className="shrink-0 text-[11px] text-[#7A6A5B]">{l.total}</span>}
                </label>
              </li>
            ))}
            {!linhas.length && <li className="px-2.5 py-3 text-xs text-[#7A6A5B]">Nenhuma categoria com esse nome.</li>}
          </ul>
        </>
      )}
      <div className="flex gap-2">
        {data && (
          <button type="button" disabled={!marcadas.size} onClick={() => confirmar([...marcadas.values()], data.plataforma)} className={`${botao} flex-1 bg-[#2B1A10] text-white`}>
            Ler {marcadas.size === 1 ? "1 categoria" : `${marcadas.size} categorias`}
          </button>
        )}
        <button type="button" onClick={fechar} className={`${botao} text-[#7A6A5B]`}>Cancelar</button>
      </div>
    </div>
  );
};

export default Linhas;
