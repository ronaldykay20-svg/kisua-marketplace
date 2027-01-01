import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Link2 } from "lucide-react";
import { toast } from "sonner";
import { bd, botao, caixa, rotulo, useCategorias, useLugares, type LojaImportada } from "./importar/comum";
import { lerEGuardar, MAXIMO } from "./importar/leitura";
import Cartao from "./importar/Cartao";

// Traz os produtos de outra loja para o Zangu com uma margem. Fica em rascunho
// (só o administrador vê) até o dono autorizar e se tocar em "Publicar".

const ImportarLojas = () => {
  const qc = useQueryClient();
  const [links, setLinks] = useState("");
  const [margem, setMargem] = useState("20");
  const [progresso, setProgresso] = useState<string | null>(null);
  const { data: categorias = [] } = useCategorias();
  const { data: lugares } = useLugares();

  const { data: lojas = [], error } = useQuery<LojaImportada[]>({
    queryKey: ["lojas_importadas"],
    queryFn: async () => {
      const { data, error } = await bd.from("lojas_importadas").select("*").order("criado_em", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const ler = async () => {
    setProgresso("A ler a loja…");
    try {
      const r = await lerEGuardar({
        links, margem: Math.min(500, Math.max(0, Number(margem) || 0)),
        categorias, municipios: lugares?.municipios ?? [], progresso: setProgresso,
      });
      toast.success(`${r.lidos} produtos lidos${r.ignorados ? `, ${r.ignorados} sem preço ou foto ficaram de fora` : ""}${r.completo ? "" : ". Não cheguei ao fim do catálogo"}`, { duration: 7000 });
      setLinks("");
      qc.invalidateQueries({ queryKey: ["produtos_importados", r.id] });
      qc.invalidateQueries({ queryKey: ["importados_contas", r.id] });
    } catch (e: any) {
      toast.error(e.message, { duration: 9000 });
    }
    qc.invalidateQueries({ queryKey: ["lojas_importadas"] });
    setProgresso(null);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-[5px] border border-[#EFE7DC] bg-white p-3">
        <h2 className="flex items-center gap-1.5 text-sm font-bold"><Link2 className="h-4 w-4" /> Importar uma loja</h2>
        <p className="text-xs text-[#7A6A5B]">
          Cola o link da loja. Se o site não deixar ler tudo, cola os links dos produtos, um por linha (até 50 de cada vez).
          Lê até {MAXIMO} produtos. Nada aparece no site antes de publicares.
        </p>
        <textarea className={caixa} rows={2} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="www.lojaexemplo.co.ao" autoCapitalize="none" />
        <div className="flex items-end gap-2">
          <label className="w-28">
            <span className={rotulo}>Margem (%)</span>
            <input type="number" inputMode="decimal" className={caixa} value={margem} onChange={(e) => setMargem(e.target.value)} />
          </label>
          <button type="button" onClick={ler} disabled={!!progresso || !links.trim() || !categorias.length || !lugares} className={`${botao} flex-1 bg-[#2B1A10] text-white`}>
            {progresso ? <><Loader2 className="h-4 w-4 animate-spin" /> {progresso}</> : "Ler loja"}
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-[#C62828]">Não foi possível abrir as lojas importadas.</p>}
      {lojas.map((l) => <Cartao key={l.id} loja={l} categorias={categorias} />)}
    </div>
  );
};

export default ImportarLojas;
