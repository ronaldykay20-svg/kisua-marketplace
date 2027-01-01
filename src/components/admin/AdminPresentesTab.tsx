import { useEffect, useState } from "react";
import { useSiteSetting, useUpdateSiteSetting } from "@/hooks/useSiteSettings";
import { JanelaPresente } from "@/components/Presentes";
import { CHAVE_PRESENTES, lerPresentes, type ConfigPresentes } from "@/lib/presentes";

// O administrador liga, desliga e escreve os presentes que surgem no ecrã.
const AdminPresentesTab = () => {
  const { data: valor, isFetched, isError } = useSiteSetting(CHAVE_PRESENTES);
  const guardar = useUpdateSiteSetting();
  const [c, setC] = useState<ConfigPresentes | null>(null);
  const [ver, setVer] = useState(false);

  useEffect(() => { if (isFetched && !isError) setC((atual) => atual ?? lerPresentes(valor)); }, [isFetched, isError, valor]);

  if (isError) return <p className="text-sm text-destructive">Não foi possível carregar as definições dos presentes. Recarrega a página.</p>;
  if (!c) return <p className="text-sm text-muted-foreground">A carregar…</p>;

  const mudar = <K extends keyof ConfigPresentes>(k: K, v: ConfigPresentes[K]) => setC({ ...c, [k]: v });
  const gravar = (novo: ConfigPresentes) => guardar.mutate({ key: CHAVE_PRESENTES, value: JSON.stringify(novo) });
  const interruptor = (k: "caixa" | "janela" | "chuva", titulo: string, ajuda: string) => (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 cursor-pointer">
      <span>
        <span className="block text-sm font-bold">{titulo}</span>
        <span className="block text-xs text-muted-foreground">{ajuda}</span>
      </span>
      <input type="checkbox" checked={c[k]} onChange={(e) => mudar(k, e.target.checked)} className="w-6 h-6 accent-[#F97316] flex-shrink-0" />
    </label>
  );
  const campo = (k: "titulo" | "mensagem" | "cupao" | "botao" | "ligacao", rotulo: string, ajuda?: string) => (
    <label className="block">
      <span className="block text-xs font-bold mb-1">{rotulo}</span>
      <input value={c[k]} onChange={(e) => mudar(k, e.target.value)} className="w-full h-11 rounded-md border border-border bg-card px-3 text-base" />
      {ajuda && <span className="block text-[11px] text-muted-foreground mt-1">{ajuda}</span>}
    </label>
  );

  return (
    <div className="space-y-3 max-w-xl">
      {interruptor("caixa", "Caixa de presente no ecrã", "Fica a flutuar na página inicial e nos departamentos.")}
      {interruptor("janela", "Janela que aparece sozinha", "Aparece uma vez por dia a cada visitante.")}
      {interruptor("chuva", "Presentes a cair", "Caem durante uns segundos quando a página inicial abre.")}
      <label className="block">
        <span className="block text-xs font-bold mb-1">Segundos até a janela aparecer</span>
        <input type="number" min={1} max={120} value={c.espera} onChange={(e) => mudar("espera", Number(e.target.value))} className="w-28 h-11 rounded-md border border-border bg-card px-3 text-base" />
      </label>
      {campo("titulo", "Título")}
      {campo("mensagem", "Mensagem")}
      {campo("cupao", "Código de cupão (opcional)", "Só escreve um código que exista no separador Cupons.")}
      {campo("botao", "Texto do botão")}
      {campo("ligacao", "Para onde leva o botão", "Por exemplo /promocoes ou /departamento/moda")}
      <div className="flex gap-2 pt-1">
        <button onClick={() => gravar(c)} disabled={guardar.isPending} className="h-11 px-5 rounded-md bg-primary text-primary-foreground text-sm font-bold disabled:opacity-60">
          {guardar.isPending ? "A guardar…" : "Guardar"}
        </button>
        <button onClick={() => setVer(true)} className="h-11 px-5 rounded-md border border-border text-sm font-bold">Ver como fica</button>
        <button onClick={() => { const novo = { ...c, caixa: false, janela: false, chuva: false }; setC(novo); gravar(novo); }} className="h-11 px-4 rounded-md text-sm font-bold text-destructive">
          Desligar tudo
        </button>
      </div>
      {ver && <JanelaPresente c={c} onFechar={() => setVer(false)} onIr={() => setVer(false)} />}
    </div>
  );
};

export default AdminPresentesTab;
