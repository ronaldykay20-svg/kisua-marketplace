import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Images, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { casarFotos, type Leitura } from "@/lib/lojaDeFicheiro";
import { botao, caixa, rotulo, kz, precoZangu, type Categoria, type LojaImportada } from "./comum";
import { abrirFolha, descarregarModelo, guardarDeFicheiro } from "./ficheiro";

// Cria (ou actualiza) uma loja com o ficheiro que o fornecedor enviou.

const DeFicheiro = ({ loja, categorias, feito }: { loja?: LojaImportada; categorias: Categoria[]; feito?: () => void }) => {
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const [margem, setMargem] = useState("20");
  const [moeda, setMoeda] = useState("AOA");
  const [cambio, setCambio] = useState("");
  const [completo, setCompleto] = useState(false);
  const [folha, setFolha] = useState<(Leitura & { ficheiro: string }) | null>(null);
  const [fotos, setFotos] = useState<File[]>([]);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const casadas = useMemo(() => casarFotos(folha?.produtos ?? [], fotos.map((f) => f.name)), [folha, fotos]);
  const produtos = folha?.produtos ?? [];
  const semFoto = produtos.filter((p) => !p.links.length && !casadas.deCada.has(p.ref));

  const moedaLoja = loja?.moeda ?? moeda;
  const cambioLoja = loja ? Number(loja.cambio) : moeda === "AOA" ? 1 : Number(cambio.replace(",", ".")) || 0;
  const margemLoja = loja ? Number(loja.margem) : Math.min(500, Math.max(0, Number(margem) || 0));
  const faltaCambio = !loja && moeda !== "AOA" && !(cambioLoja > 0);

  const abrir = async (ficheiro?: File) => {
    if (!ficheiro) return;
    try {
      setFolha({ ...(await abrirFolha(ficheiro)), ficheiro: ficheiro.name });
    } catch (e: any) {
      setFolha(null);
      toast.error(`Não consegui abrir o ficheiro: ${e.message}`);
    }
  };

  const guardar = async () => {
    setOcupado("Um momento…");
    try {
      const r = await guardarDeFicheiro({
        nome: loja?.nome ?? nome, produtos, fotos, margem: margemLoja, moeda: moedaLoja, cambio: cambioLoja || 1,
        completo, loja, categorias, progresso: setOcupado,
      });
      toast.success([
        loja ? `${r.actualizados} actualizados e ${r.novos} novos.` : `Loja criada em rascunho com ${r.novos} produtos.`,
        r.escondidos ? `${r.escondidos} não vinham no ficheiro e ficam escondidos.` : "",
        r.semFoto ? `${r.semFoto} sem foto.` : "",
        r.falhadas ? `${r.falhadas} fotos não carregaram.` : "",
        loja?.publicada ? "Toca em «Aplicar no site»." : "",
      ].filter(Boolean).join(" "), { duration: 12000 });
      setFolha(null);
      setFotos([]);
      setNome("");
      feito?.();
    } catch (e: any) {
      toast.error(e.message, { duration: 10000 });
    }
    setOcupado(null);
    for (const chave of [["lojas_importadas"], ...(loja ? [["produtos_importados", loja.id], ["importados_contas", loja.id]] : [])]) {
      qc.invalidateQueries({ queryKey: chave });
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-[#7A6A5B]">
        {loja
          ? "Escolhe o ficheiro novo. Os preços e o stock são actualizados; o que não vier preenchido fica como está."
          : "Para quando o fornecedor te envia a lista dos produtos em Excel ou CSV. Nada aparece no site antes de publicares."}
      </p>
      <button type="button" onClick={descarregarModelo} className="flex items-center gap-1 text-xs font-bold text-[#1D5FD1]">
        <Download className="h-3.5 w-3.5" /> Descarregar o modelo para enviar ao fornecedor
      </button>

      {!loja && (
        <label className="block">
          <span className={rotulo}>Nome da loja</span>
          <input className={caixa} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Produtos Oraimo" />
        </label>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <label className={`${botao} min-w-0 cursor-pointer border border-dashed border-[#2B1A10] py-3 text-[#2B1A10]`}>
          <FileSpreadsheet className="h-4 w-4 shrink-0" /> <span className="truncate">{folha ? folha.ficheiro : "1. Ficheiro dos produtos"}</span>
          <input type="file" accept=".xlsx,.xls,.csv,.ods,.txt,.tsv" className="hidden" disabled={!!ocupado}
            onChange={(e) => { abrir(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <label className={`${botao} cursor-pointer border border-dashed border-[#E5DACB] py-3 text-[#2B1A10]`}>
          <Images className="h-4 w-4 shrink-0" /> {fotos.length ? `${fotos.length} fotos escolhidas` : "2. Fotos (se vierem à parte)"}
          <input type="file" accept="image/*" multiple className="hidden" disabled={!!ocupado}
            onChange={(e) => { const novas = [...(e.target.files ?? [])]; setFotos((antes) => [...antes.filter((a) => !novas.some((n) => n.name === a.name)), ...novas]); e.target.value = ""; }} />
        </label>
      </div>

      {folha && (
        <div className="space-y-1.5 rounded-[5px] bg-[#FAF7F4] p-2.5 text-xs text-[#2B1A10]">
          {produtos.length > 0 && (
            <p>
              <b>{produtos.length}</b> produtos · {produtos.length - semFoto.length} com foto
              {semFoto.length > 0 && <b className="text-[#B4530A]"> · {semFoto.length} sem foto</b>}
            </p>
          )}
          <ul className="space-y-1">
            {produtos.slice(0, 4).map((p) => (
              <li key={p.ref} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">{p.titulo}</span>
                <span className="shrink-0 text-[#7A6A5B]">
                  {moedaLoja === "AOA" ? kz(p.preco) : `${p.preco} ${moedaLoja}`}
                  {cambioLoja > 0 && <> → <b className="text-[#2B1A10]">{kz(precoZangu(p.preco, cambioLoja, margemLoja))}</b></>}
                </span>
              </li>
            ))}
            {produtos.length > 4 && <li className="text-[#7A6A5B]">e mais {produtos.length - 4}</li>}
          </ul>
          {semFoto.length > 0 && (
            <p className="text-[#B4530A]">
              Sem foto não vão para o site. Dá à foto o nome do produto ou da referência, ou junta-a depois em «Editar» → «Produtos».
            </p>
          )}
          {casadas.semDono.length > 0 && produtos.length > 0 && (
            <p className="text-[#B4530A]">
              {casadas.semDono.length} fotos não ligam a nenhum produto: {casadas.semDono.slice(0, 4).join(", ")}{casadas.semDono.length > 4 ? "…" : ""}
            </p>
          )}
          {folha.ignoradas.length > 0 && <p className="text-[#7A6A5B]">Colunas que não usei: {folha.ignoradas.join(", ")}.</p>}
          {folha.erros.length > 0 && (
            <ul className="space-y-0.5 text-[#C62828]">
              {folha.erros.slice(0, 6).map((e) => <li key={e}>{e}</li>)}
              {folha.erros.length > 6 && <li>e mais {folha.erros.length - 6}</li>}
            </ul>
          )}
        </div>
      )}

      {!loja && (
        <div className="flex gap-2">
          <label className="w-24">
            <span className={rotulo}>Margem (%)</span>
            <input type="number" inputMode="decimal" className={caixa} value={margem} onChange={(e) => setMargem(e.target.value)} />
          </label>
          <label className="flex-1">
            <span className={rotulo}>Preços do ficheiro em</span>
            <select className={caixa} value={moeda} onChange={(e) => setMoeda(e.target.value)}>
              <option value="AOA">Kwanzas</option>
              <option value="USD">Dólares</option>
              <option value="EUR">Euros</option>
            </select>
          </label>
          {moeda !== "AOA" && (
            <label className="w-28">
              <span className={rotulo}>1 {moeda} em Kz</span>
              <input inputMode="decimal" className={caixa} value={cambio} onChange={(e) => setCambio(e.target.value)} />
            </label>
          )}
        </div>
      )}

      {loja && (
        <label className="flex items-start gap-2 text-xs text-[#2B1A10]">
          <input type="checkbox" checked={completo} onChange={(e) => setCompleto(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#F26A1B]" />
          Este ficheiro traz o catálogo todo: esconder os produtos que não vierem.
        </label>
      )}

      <button type="button" onClick={guardar} disabled={!!ocupado || !produtos.length || !categorias.length || faltaCambio || (!loja && !nome.trim())}
        className={`${botao} w-full bg-[#2B1A10] text-white`}>
        {ocupado ? <><Loader2 className="h-4 w-4 animate-spin" /> {ocupado}</> : loja ? "Actualizar a loja" : "Criar loja em rascunho"}
      </button>
      {ocupado && <p className="text-xs text-[#7A6A5B]">Não feches esta página enquanto as fotos carregam.</p>}
    </div>
  );
};

export default DeFicheiro;
