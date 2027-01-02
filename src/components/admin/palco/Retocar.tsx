import { useCallback, useEffect, useRef, useState } from "react";
import { X, Loader2, Undo2, Upload } from "lucide-react";
import { toast } from "sonner";
import { FORCAS, abrirFoto, compor, cortar, exportar, guardarRecorte, lerFoto, type Estado } from "@/lib/recorte";

// Ver a foto sem fundo, acertar o corte com o dedo e guardar.

const PINCEIS = [9, 18, 34];

export interface ProdutoFoto { id: string; title: string; foto: string }

const Retocar = ({ produto, onGuardar, onFechar }: {
  produto: ProdutoFoto; onGuardar: (recorte: string) => Promise<void>; onFechar: () => void;
}) => {
  const tela = useRef<HTMLCanvasElement>(null);
  const foto = useRef<ImageData | null>(null);
  const alfa = useRef<Uint8ClampedArray | null>(null);
  const antes = useRef<Uint8ClampedArray[]>([]);
  const dedo = useRef<{ x: number; y: number } | null>(null);
  const [estado, setEstado] = useState<Estado | "a_abrir" | "erro">("a_abrir");
  const [forca, setForca] = useState(1);
  const [modo, setModo] = useState<"repor" | "apagar">("repor");
  const [pincel, setPincel] = useState(1);
  const [passos, setPassos] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");

  const desenhar = useCallback(() => {
    const c = tela.current;
    if (!c || !foto.current || !alfa.current) return;
    if (c.width !== foto.current.width || c.height !== foto.current.height) {
      c.width = foto.current.width;
      c.height = foto.current.height;
    }
    c.getContext("2d")!.putImageData(compor(foto.current, alfa.current), 0, 0);
  }, []);

  const usar = useCallback((f: ImageData, nivel: number) => {
    foto.current = f;
    const r = cortar(f, nivel);
    alfa.current = r.alfa;
    antes.current = [];
    setPassos(0);
    setEstado(r.estado);
    requestAnimationFrame(desenhar);
  }, [desenhar]);

  useEffect(() => {
    let vivo = true;
    abrirFoto(produto.foto, produto.id)
      .then((f) => vivo && usar(f, 1))
      .catch((e) => { if (vivo) { setAviso(e.message); setEstado("erro"); } });
    return () => { vivo = false; };
  }, [produto.id, produto.foto, usar]);

  const pintar = (x: number, y: number) => {
    const c = tela.current, f = foto.current, a = alfa.current;
    if (!c || !f || !a) return;
    const caixa = c.getBoundingClientRect();
    // A foto é mostrada com "contain": descontar as margens do quadro.
    const k = Math.min(caixa.width / f.width, caixa.height / f.height);
    const px = (x - caixa.left - (caixa.width - f.width * k) / 2) / k;
    const py = (y - caixa.top - (caixa.height - f.height * k) / 2) / k;
    const r = PINCEIS[pincel] / k;
    const de = dedo.current || { x: px, y: py };
    const n = Math.max(1, Math.ceil(Math.hypot(px - de.x, py - de.y) / (r / 2)));
    for (let s = 1; s <= n; s++) {
      const cx = de.x + ((px - de.x) * s) / n, cy = de.y + ((py - de.y) * s) / n;
      for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(f.height - 1, Math.ceil(cy + r)); j++) {
        for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(f.width - 1, Math.ceil(cx + r)); i++) {
          if ((i - cx) ** 2 + (j - cy) ** 2 > r * r) continue;
          const p = j * f.width + i;
          a[p] = modo === "repor" ? f.data[p * 4 + 3] : 0;
        }
      }
    }
    dedo.current = { x: px, y: py };
    desenhar();
  };

  const comecar = (e: React.PointerEvent) => {
    if (!alfa.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    antes.current = [...antes.current.slice(-9), alfa.current.slice()];
    setPassos(antes.current.length);
    dedo.current = null;
    pintar(e.clientX, e.clientY);
  };
  const anular = () => {
    const a = antes.current.pop();
    if (!a) return;
    alfa.current = a;
    setPassos(antes.current.length);
    desenhar();
  };

  const guardar = async (semFundo: boolean) => {
    setOcupado(true);
    try {
      let url = "";
      if (semFundo && foto.current && alfa.current) url = await guardarRecorte(produto.id, await exportar(foto.current, alfa.current));
      await onGuardar(url);
    } catch (e: any) {
      toast.error(e?.message || "Não consegui guardar.");
      setOcupado(false);
    }
  };

  const outra = async (f?: File | null) => {
    if (!f) return;
    try { usar(await lerFoto(f), forca); } catch (e: any) { toast.error(e.message); }
  };

  const pronto = estado !== "a_abrir" && estado !== "erro";
  const botao = (activo: boolean) => `h-10 rounded-[4px] border text-[13px] font-bold ${activo ? "bg-primary text-primary-foreground border-primary" : "border-border bg-background"}`;

  return (
    <div className="fixed inset-0 z-[130] bg-background overflow-y-auto">
      <div className="max-w-lg mx-auto px-3 pt-3 pb-6">
        <div className="flex items-start justify-between gap-3">
          <p className="font-bold text-sm line-clamp-2">{produto.title}</p>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="p-2 -m-2"><X className="w-5 h-5" /></button>
        </div>

        <div className="relative mt-2 rounded-[6px] h-[46vh] min-h-[250px] p-2" style={{ background: "#b30a22" }}>
          <canvas ref={tela} className={`w-full h-full object-contain select-none ${pronto ? "" : "hidden"}`} style={{ touchAction: "none" }}
            onPointerDown={comecar}
            onPointerMove={(e) => e.buttons > 0 && dedo.current && pintar(e.clientX, e.clientY)}
            onPointerUp={() => { dedo.current = null; }}
            onPointerCancel={() => { dedo.current = null; }} />
          {estado === "a_abrir" && <Loader2 className="absolute inset-0 m-auto w-7 h-7 animate-spin text-white" />}
          {estado === "erro" && <p className="absolute inset-0 m-auto h-fit px-6 text-center text-white text-sm font-bold">{aviso} Podes usar «Outra foto».</p>}
        </div>

        {estado === "dificil" && <p className="mt-2 text-[13px] font-semibold text-[#b30a22]">O fundo desta foto não é liso e não o consegui tirar. Usa o quadro branco, outra foto, ou apaga com o dedo.</p>}
        {pronto && <p className="mt-2 text-[12.5px] text-muted-foreground">Faltou um bocado do produto? Escolhe <b>Repor</b> e passa o dedo por cima. Ficou fundo a mais? Escolhe <b>Apagar</b>.</p>}

        <div className="mt-2 grid grid-cols-3 gap-2">
          {FORCAS.map((f, i) => (
            <button key={f.nome} type="button" disabled={!pronto || ocupado} className={botao(forca === i)}
              onClick={() => { setForca(i); if (foto.current) usar(foto.current, i); }}>Corte {f.nome.toLowerCase()}</button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <button type="button" className={botao(modo === "repor")} onClick={() => setModo("repor")}>Repor</button>
          <button type="button" className={botao(modo === "apagar")} onClick={() => setModo("apagar")}>Apagar</button>
          <button type="button" className={`${botao(false)} flex items-center justify-center gap-1.5 disabled:opacity-40`} onClick={anular} disabled={!passos}><Undo2 className="w-4 h-4" /> Anular</button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {["Pincel fino", "Pincel médio", "Pincel largo"].map((n, i) => (
            <button key={n} type="button" className={botao(pincel === i)} onClick={() => setPincel(i)}>{n.split(" ")[1]}</button>
          ))}
        </div>

        <label className="mt-2 h-10 flex items-center justify-center gap-2 rounded-[4px] border border-dashed border-border text-[13px] font-bold cursor-pointer">
          <Upload className="w-4 h-4" /> Outra foto (do telemóvel)
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { outra(e.target.files?.[0]); e.target.value = ""; }} />
        </label>

        <button type="button" disabled={!pronto || ocupado} onClick={() => guardar(true)} className="mt-3 w-full h-12 rounded-[4px] bg-primary text-primary-foreground text-[15px] font-extrabold disabled:opacity-50">
          {ocupado ? "A guardar..." : "Guardar sem fundo"}
        </button>
        <button type="button" disabled={ocupado} onClick={() => guardar(false)} className="mt-2 w-full h-11 rounded-[4px] border border-border text-[13.5px] font-bold">
          Deixar num quadro branco
        </button>
      </div>
    </div>
  );
};

export default Retocar;
