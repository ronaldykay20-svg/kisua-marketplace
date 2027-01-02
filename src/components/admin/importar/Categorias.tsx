import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { bd, botao, type LojaImportada } from "./comum";

// Depois de ler a loja, o administrador diz o que vende. O que fica de fora não é publicado.

interface Linha { categoria: string; total: number; escolhidos: number }

const nomeDoGrupo = (chave: string) => chave.split(" / ")[0] || "Sem categoria no site";

const Categorias = ({ loja, aplicar }: { loja: LojaImportada; aplicar: () => void }) => {
  const qc = useQueryClient();
  const [aberto, setAberto] = useState(!loja.categorias && !loja.publicada);
  const [mudadas, setMudadas] = useState<Set<string> | null>(null);
  const [aGuardar, setAGuardar] = useState(false);

  const { data, error, isFetching } = useQuery<Linha[]>({
    queryKey: ["importados_categorias", loja.id, loja.lida_em],
    enabled: aberto,
    queryFn: async () => {
      const { data, error } = await bd.rpc("zg_categorias_importadas", { p_loja: loja.id });
      if (error) throw error;
      return data;
    },
  });

  const grupos = useMemo(() => {
    const mapa = new Map<string, Linha[]>();
    for (const l of data ?? []) mapa.set(nomeDoGrupo(l.categoria), [...(mapa.get(nomeDoGrupo(l.categoria)) ?? []), l]);
    return [...mapa].sort((a, b) => a[0].localeCompare(b[0], "pt"));
  }, [data]);

  const guardadas = useMemo(
    () => new Set(loja.categorias ?? (data ?? []).filter((l) => l.escolhidos > 0).map((l) => l.categoria)),
    [loja.categorias, data],
  );
  const marcadas = mudadas ?? guardadas;
  const escolhidos = (data ?? []).filter((l) => marcadas.has(l.categoria)).reduce((n, l) => n + Number(l.total), 0);

  const marcar = (chaves: string[], sim: boolean) => {
    const novo = new Set(marcadas);
    for (const c of chaves) sim ? novo.add(c) : novo.delete(c);
    setMudadas(novo);
  };

  const guardar = async () => {
    setAGuardar(true);
    // As escolhidas que ainda não apareceram nesta leitura continuam escolhidas.
    const presentes = new Set((data ?? []).map((l) => l.categoria));
    const lista = [...new Set([...marcadas, ...(loja.categorias ?? []).filter((c) => !presentes.has(c))])];
    const { data: ficam, error } = await bd.rpc("zg_escolher_categorias", { p_loja: loja.id, p_categorias: lista });
    setAGuardar(false);
    if (error) return toast.error(error.message);
    toast.success(`Ficam ${ficam} produtos para vender`);
    setMudadas(null);
    setAberto(false);
    for (const chave of [["lojas_importadas"], ["produtos_importados", loja.id], ["importados_contas", loja.id], ["importados_categorias", loja.id]]) {
      qc.invalidateQueries({ queryKey: chave });
    }
    if (loja.publicada) aplicar();
  };

  const caixaDe = (chaves: string[], nome: string, total: number, dentro = false) => {
    const quantas = chaves.filter((c) => marcadas.has(c)).length;
    return (
      <label className={`flex items-center gap-2 py-2 pr-2.5 ${dentro ? "pl-8" : "pl-2.5"}`}>
        <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#F26A1B]" checked={quantas === chaves.length}
          ref={(el) => { if (el) el.indeterminate = quantas > 0 && quantas < chaves.length; }}
          onChange={(e) => marcar(chaves, e.target.checked)} />
        <span className={`min-w-0 flex-1 text-[12.5px] text-[#2B1A10] ${dentro ? "" : "font-bold"}`}>{nome}</span>
        <span className="shrink-0 text-[11px] text-[#7A6A5B]">{total}</span>
      </label>
    );
  };

  return (
    <div className={`rounded-[5px] border ${loja.categorias ? "border-[#EFE7DC]" : "border-[#F26A1B]"}`}>
      <button type="button" onClick={() => setAberto(!aberto)} className="flex w-full items-center justify-between gap-2 p-2.5 text-left">
        <span className="text-[13px] font-bold text-[#2B1A10]">
          O que vais vender
          <span className="block text-[11.5px] font-normal text-[#7A6A5B]">
            {loja.categorias ? `${loja.categorias.length} categorias escolhidas` : "Escolhe as categorias antes de publicar"}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition ${aberto ? "rotate-180" : ""}`} />
      </button>
      {aberto && (
        <div className="space-y-2 border-t border-[#F3ECE2] p-2.5">
          {isFetching && !data && <p className="flex items-center gap-1.5 text-xs text-[#7A6A5B]"><Loader2 className="h-4 w-4 animate-spin" /> A contar as categorias…</p>}
          {error && <p className="text-xs text-[#C62828]">{(error as any).message}</p>}
          {data && (
            <>
              <div className="flex gap-3 text-xs font-bold text-[#1D5FD1]">
                <button type="button" onClick={() => setMudadas(new Set(data.map((l) => l.categoria)))}>Marcar tudo</button>
                <button type="button" onClick={() => setMudadas(new Set())}>Desmarcar tudo</button>
              </div>
              <ul className="max-h-80 divide-y divide-[#EFE7DC] overflow-y-auto rounded-[5px] border border-[#E5DACB] bg-white">
                {grupos.map(([nome, linhas]) => (
                  <li key={nome}>
                    {caixaDe(linhas.map((l) => l.categoria), nome, linhas.reduce((n, l) => n + Number(l.total), 0))}
                    {linhas.length > 1 && linhas.map((l) => (
                      <div key={l.categoria}>{caixaDe([l.categoria], l.categoria.split(" / ")[1] ?? "Outros", Number(l.total), true)}</div>
                    ))}
                  </li>
                ))}
              </ul>
              <p className="text-[11.5px] text-[#7A6A5B]">
                O que ficar desmarcado não é publicado. Categorias novas que apareçam depois ficam desmarcadas até as marcares.
              </p>
              <button type="button" disabled={aGuardar} onClick={guardar} className={`${botao} w-full bg-[#2B1A10] text-white`}>
                {aGuardar && <Loader2 className="h-4 w-4 animate-spin" />} Ficar com {escolhidos} produtos
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Categorias;
