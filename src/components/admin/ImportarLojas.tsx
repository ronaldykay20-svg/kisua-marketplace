import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Link2 } from "lucide-react";
import { toast } from "sonner";
import { bd, botao, caixa, rotulo, useCategorias, type Linha, type LojaImportada } from "./importar/comum";
import { comecarLeitura, useLeituras } from "./importar/leitura";
import Andamento from "./importar/Andamento";
import Cartao from "./importar/Cartao";
import Linhas from "./importar/Linhas";
import DeFicheiro from "./importar/DeFicheiro";

// Traz os produtos de outra loja para o Zangu com uma margem. Fica em rascunho
// (só o administrador vê) até o dono autorizar e se tocar em "Publicar".

const ImportarLojas = () => {
  const qc = useQueryClient();
  const [links, setLinks] = useState("");
  const [margem, setMargem] = useState("20");
  const [aEnviar, setAEnviar] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [aEscolher, setAEscolher] = useState<string | null>(null);
  const [modo, setModo] = useState<"link" | "ficheiro">("link");
  const { data: categorias = [] } = useCategorias();
  const { data: leituras = [] } = useLeituras();

  const { data: lojas = [], error } = useQuery<LojaImportada[]>({
    queryKey: ["lojas_importadas"],
    queryFn: async () => {
      const { data, error } = await bd.from("lojas_importadas").select("*").order("criado_em", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const primeiroLink = links.trim().split(/[\s,]+/)[0] ?? "";
  const dominioDoLink = primeiroLink.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split("/")[0].toLowerCase();

  // A loja nova é criada pelo servidor: quando aparece, vai-se buscar.
  useEffect(() => {
    if (leituras.some((l) => l.loja_id && !lojas.some((x) => x.id === l.loja_id))) qc.invalidateQueries({ queryKey: ["lojas_importadas"] });
  }, [leituras]); // eslint-disable-line react-hooks/exhaustive-deps

  // Uma loja nova ainda não tem cartão: mostra-se a leitura aqui em cima.
  const semCartao = leituras.filter((l) => l.estado === "a_ler" || (l.estado === "falhou" && !l.vista))
    .filter((l) => !lojas.some((loja) => loja.id === l.loja_id))
    // Várias tentativas no mesmo site dão um só aviso: o da mais recente.
    .filter((l, i, todas) => todas.findIndex((o) => o.nome === l.nome) === i);

  const ler = async (linhas: Linha[] = [], plataforma?: string) => {
    setAEscolher(null);
    setAEnviar(true);
    try {
      const antiga = lojas.find((l) => l.dominio === dominioDoLink);
      if (leituras.some((l) => l.estado === "a_ler" && l.nome === (antiga?.nome ?? dominioDoLink))) throw new Error("Esta loja já está a ser lida.");
      await comecarLeitura(antiga?.nome ?? dominioDoLink, {
        links, linhas: linhas.map(({ id, nome, total }) => ({ id, nome, total })), plataforma,
        filtro: filtro.trim() || null, margem: Math.min(500, Math.max(0, Number(margem) || 0)),
      }, antiga?.id);
      toast.success("A ler no servidor. Podes sair desta página: o sino avisa-te quando acabar.", { duration: 9000 });
      setLinks("");
      setFiltro("");
    } catch (e: any) {
      toast.error(e.message, { duration: 9000 });
    }
    qc.invalidateQueries({ queryKey: ["importacoes"] });
    setAEnviar(false);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-[5px] border border-[#EFE7DC] bg-white p-3">
        <h2 className="flex items-center gap-1.5 text-sm font-bold"><Link2 className="h-4 w-4" /> Importar uma loja</h2>
        <div className="grid grid-cols-2 gap-1.5">
          {([["link", "Pelo link do site"], ["ficheiro", "Por ficheiro"]] as const).map(([chave, nome]) => (
            <button key={chave} type="button" aria-pressed={modo === chave} onClick={() => setModo(chave)}
              className={`rounded-[5px] py-1.5 text-xs font-bold ${modo === chave ? "bg-[#2B1A10] text-white" : "bg-[#F6F1EA] text-[#7A6A5B]"}`}>
              {nome}
            </button>
          ))}
        </div>
        {modo === "ficheiro" && <DeFicheiro categorias={categorias} />}
        {modo === "link" && <>
        <p className="text-xs text-[#7A6A5B]">
          Cola o link da loja. Se o site não deixar ler tudo, cola os links dos produtos, um por linha (até 50 de cada vez).
          A leitura corre no servidor: podes fechar a página, e o sino avisa-te quando acabar. Nada aparece no site antes de publicares.
        </p>
        <textarea className={caixa} rows={2} value={links} onChange={(e) => { setLinks(e.target.value); setAEscolher(null); }} placeholder="www.lojaexemplo.co.ao" autoCapitalize="none" />
        <label className="block">
          <span className={rotulo}>Só produtos com estas palavras (opcional)</span>
          <input className={caixa} value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="sandália, chinelo" autoCapitalize="none" />
        </label>
        <div className="flex items-end gap-2">
          <label className="w-28">
            <span className={rotulo}>Margem (%)</span>
            <input type="number" inputMode="decimal" className={caixa} value={margem} onChange={(e) => setMargem(e.target.value)} />
          </label>
          {aEnviar ? (
            <button type="button" disabled className={`${botao} flex-1 bg-[#2B1A10] text-white`}><Loader2 className="h-4 w-4 animate-spin" /> Um momento…</button>
          ) : (
            <>
              <button type="button" onClick={() => setAEscolher(primeiroLink)} disabled={!primeiroLink || !categorias.length} className={`${botao} flex-1 border border-[#2B1A10] text-[#2B1A10]`}>
                Escolher categorias
              </button>
              <button type="button" onClick={() => ler()} disabled={!primeiroLink || !categorias.length} className={`${botao} flex-1 bg-[#2B1A10] text-white`}>
                {filtro.trim() ? "Ler com as palavras" : "Ler tudo"}
              </button>
            </>
          )}
        </div>
        {aEscolher && (
          <Linhas key={aEscolher} link={aEscolher} jaEscolhidas={lojas.find((l) => l.dominio === dominioDoLink)?.linhas ?? []}
            confirmar={ler} fechar={() => setAEscolher(null)} />
        )}
        </>}
      </div>

      {semCartao.map((l) => <Andamento key={l.id} leitura={l} />)}
      {error && <p className="text-xs text-[#C62828]">Não foi possível abrir as lojas importadas.</p>}
      {lojas.map((l) => <Cartao key={l.id} loja={l} categorias={categorias} leitura={leituras.find((x) => x.loja_id === l.id)} />)}
    </div>
  );
};

export default ImportarLojas;
