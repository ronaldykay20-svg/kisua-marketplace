import { useEffect, useRef, useState } from "react";
import { X, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { abrirFoto, cortar, exportar, guardarRecorte } from "@/lib/recorte";
import type { ProdutoFoto } from "./Retocar";

// Tirar o fundo a muitas ofertas de uma vez; o administrador só confirma.

interface Feito { produto: ProdutoFoto; blob: Blob | null; ver: string; usar: boolean }

const Lote = ({ produtos, faltam, onGuardar, onFechar }: {
  produtos: ProdutoFoto[]; faltam: number; onGuardar: (recortes: Record<string, string>) => Promise<void>; onFechar: () => void;
}) => {
  const [feitos, setFeitos] = useState<Feito[]>([]);
  const [acabou, setAcabou] = useState(false);
  const [aGuardar, setAGuardar] = useState(false);
  const enderecos = useRef<string[]>([]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      for (const p of produtos) {
        let blob: Blob | null = null;
        let falhou = false;
        try {
          const foto = await abrirFoto(p.foto, p.id);
          const r = cortar(foto);
          if (r.estado !== "dificil") blob = await exportar(foto, r.alfa);
        } catch { falhou = true; }
        if (!vivo) return;
        // Uma falha de ligação não conta: o produto volta na próxima vez.
        if (!falhou) {
          const ver = blob ? URL.createObjectURL(blob) : p.foto;
          if (blob) enderecos.current.push(ver);
          setFeitos((f) => [...f, { produto: p, blob, ver, usar: !!blob }]);
        }
        // Deixa o ecrã respirar entre fotos.
        await new Promise((ok) => setTimeout(ok, 30));
      }
      if (vivo) setAcabou(true);
    })();
    return () => { vivo = false; };
  }, [produtos]);

  useEffect(() => () => enderecos.current.forEach(URL.revokeObjectURL), []);

  const guardar = async () => {
    setAGuardar(true);
    const recortes: Record<string, string> = {};
    let falhas = 0;
    for (const f of feitos) {
      if (!f.usar || !f.blob) { recortes[f.produto.id] = ""; continue; }
      try { recortes[f.produto.id] = await guardarRecorte(f.produto.id, f.blob); } catch { falhas++; }
    }
    try {
      await onGuardar(recortes);
      if (falhas) toast.error(`${falhas} foto(s) não foram guardadas. Tenta outra vez.`);
    } catch (e: any) {
      toast.error(e?.message || "Não consegui guardar.");
      setAGuardar(false);
    }
  };

  const bons = feitos.filter((f) => f.usar).length;

  return (
    <div className="fixed inset-0 z-[130] bg-background overflow-y-auto">
      <div className="max-w-2xl mx-auto px-3 pb-28">
        <div className="sticky top-0 z-10 bg-background py-3 border-b border-border">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold text-sm">{acabou ? "Confere e guarda" : `A tirar o fundo... ${feitos.length} de ${produtos.length}`}</p>
            <button type="button" onClick={onFechar} aria-label="Fechar" className="p-2 -m-2"><X className="w-5 h-5" /></button>
          </div>
          <p className="text-[12.5px] text-muted-foreground">Toca numa foto que tenha ficado mal para ela ficar num quadro branco.</p>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-2">
          {feitos.map((f, k) => (
            <button key={f.produto.id} type="button" disabled={!f.blob || aGuardar} aria-pressed={f.usar}
              onClick={() => setFeitos((l) => l.map((x, i) => (i === k ? { ...x, usar: !x.usar } : x)))}
              className="relative min-w-0 rounded-[5px] p-1.5 text-left border border-border" style={{ background: f.usar ? "#b30a22" : "#fff" }}>
              <img src={f.ver} alt={f.produto.title} className="w-full aspect-square object-contain" />
              {f.usar && <Check className="absolute top-1 right-1 w-5 h-5 rounded-full bg-white text-[#b30a22] p-0.5" />}
              <span className={`block text-[10.5px] leading-tight line-clamp-2 ${f.usar ? "text-white" : "text-neutral-700"}`}>
                {f.blob ? f.produto.title : "Fundo difícil: quadro branco"}
              </span>
            </button>
          ))}
        </div>
        {!acabou && <Loader2 className="w-6 h-6 animate-spin mx-auto my-5" />}
        {acabou && !feitos.length && <p className="text-sm text-center text-muted-foreground py-8">Não consegui abrir as fotos. Verifica a internet e tenta outra vez.</p>}
      </div>
      {acabou && feitos.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 bg-background border-t border-border p-3">
          <button type="button" onClick={guardar} disabled={aGuardar} className="block w-full max-w-2xl mx-auto h-12 rounded-[4px] bg-primary text-primary-foreground text-[15px] font-extrabold disabled:opacity-50">
            {aGuardar ? "A guardar..." : `Guardar (${bons} sem fundo)`}
          </button>
          {faltam > 0 && <p className="text-center text-[12px] text-muted-foreground mt-1">Depois destas ficam {faltam}: carrega outra vez no botão.</p>}
        </div>
      )}
    </div>
  );
};

export default Lote;
