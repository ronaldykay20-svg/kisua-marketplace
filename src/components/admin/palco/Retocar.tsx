import { useCallback, useEffect, useRef, useState } from "react";
import { X, Loader2, Undo2, Upload, Pointer } from "lucide-react";
import { toast } from "sonner";
import { FORCAS, abrirFoto, compor, cortar, exportar, guardarRecorte, lerFoto, type Estado } from "@/lib/recorte";
import { reconhecer, type Toque } from "@/lib/reconhecer";

// Ver a foto sem fundo, acertar o corte com o dedo e guardar.

const PINCEIS = [9, 18, 34];

export interface ProdutoFoto { id: string; title: string; foto: string }

const Retocar = ({ produto, onGuardar, onFechar }: {
  produto: ProdutoFoto; onGuardar: (recorte: string) => Promise<void>; onFechar: () => void;
}) => {
  const tela = useRef<HTMLCanvasElement>(null);
  const foto = useRef<ImageData | null>(null);
  const alfa = useRef<Uint8ClampedArray | null>(null);
  const antes = useRef<{ alfa: Uint8ClampedArray; toques: Toque[] }[]>([]);
  const dedo = useRef<{ x: number; y: number } | null>(null);
  const [estado, setEstado] = useState<Estado | "a_abrir" | "erro">("a_abrir");
  const [forca, setForca] = useState(1);
  const [modo, setModo] = useState<"tocar" | "repor" | "apagar">("repor");
  const [eProduto, setEProduto] = useState(true);
  const toques = useRef<Toque[]>([]);
  const aTocar = useRef(false);
  const [aPensar, setAPensar] = useState(false);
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
    // Ao tocar, o que foi retirado vê-se ao de leve, para se saber onde tocar.
    const ver = aTocar.current ? alfa.current.map((a) => a + (255 - a) * 0.3) : alfa.current;
    const x = c.getContext("2d")!;
    x.putImageData(compor(foto.current, ver), 0, 0);
    if (!aTocar.current) return;
    for (const t of toques.current) {
      x.beginPath();
      x.arc(t.x * c.width, t.y * c.height, Math.max(c.width, c.height) * 0.013, 0, Math.PI * 2);
      x.fillStyle = t.produto ? "#22c55e" : "#111";
      x.fill();
      x.lineWidth = 3;
      x.strokeStyle = "#fff";
      x.stroke();
    }
  }, []);

  const mudarModo = useCallback((novo: "tocar" | "repor" | "apagar") => {
    setModo(novo);
    aTocar.current = novo === "tocar";
    desenhar();
  }, [desenhar]);

  const usar = useCallback((f: ImageData, nivel: number) => {
    foto.current = f;
    const r = cortar(f, nivel);
    alfa.current = r.alfa;
    antes.current = [];
    toques.current = [];
    setPassos(0);
    setEstado(r.estado);
    // Quando o corte sozinho não consegue, fica logo pronto para tocar.
    aTocar.current = r.estado === "dificil";
    setModo(r.estado === "dificil" ? "tocar" : "repor");
    requestAnimationFrame(desenhar);
  }, [desenhar]);

  useEffect(() => {
    let vivo = true;
    abrirFoto(produto.foto, produto.id)
      .then((f) => vivo && usar(f, 1))
      .catch((e) => { if (vivo) { setAviso(e.message); setEstado("erro"); } });
    return () => { vivo = false; };
  }, [produto.id, produto.foto, usar]);

  // Onde o dedo caiu, em pontos da foto (ela é mostrada com "contain").
  const naFoto = (x: number, y: number) => {
    const c = tela.current!, f = foto.current!;
    const caixa = c.getBoundingClientRect();
    const k = Math.min(caixa.width / f.width, caixa.height / f.height);
    return { k, px: (x - caixa.left - (caixa.width - f.width * k) / 2) / k, py: (y - caixa.top - (caixa.height - f.height * k) / 2) / k };
  };
  const guardarPasso = () => {
    antes.current = [...antes.current.slice(-9), { alfa: alfa.current!.slice(), toques: toques.current }];
    setPassos(antes.current.length);
  };

  const tocar = async (x: number, y: number) => {
    const f = foto.current;
    if (!f || !alfa.current || aPensar) return;
    const { px, py } = naFoto(x, y);
    if (px < 0 || py < 0 || px >= f.width || py >= f.height) return;
    const lista = [...toques.current, { x: px / f.width, y: py / f.height, produto: eProduto }];
    if (!lista.some((t) => t.produto)) { toast.error("Toca primeiro em cima do produto."); return; }
    setAPensar(true);
    try {
      const novo = await reconhecer(f, lista);
      if (foto.current !== f) return;
      guardarPasso();
      toques.current = lista;
      alfa.current = novo;
      setEstado("cortado");
      desenhar();
    } catch {
      toast.error("Não consegui ligar o reconhecedor. Verifica a internet ou usa o pincel.");
    } finally {
      setAPensar(false);
    }
  };

  const pintar = (x: number, y: number) => {
    const c = tela.current, f = foto.current, a = alfa.current;
    if (!c || !f || !a) return;
    const { k, px, py } = naFoto(x, y);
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
    if (modo === "tocar") { tocar(e.clientX, e.clientY); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    guardarPasso();
    dedo.current = null;
    pintar(e.clientX, e.clientY);
  };
  const anular = () => {
    const a = antes.current.pop();
    if (!a) return;
    alfa.current = a.alfa;
    toques.current = a.toques;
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
  const botao = (activo: boolean) => `h-10 rounded-[8px] text-[13px] font-bold ${activo ? "bg-primary text-primary-foreground" : "bg-muted"}`;

  return (
    <div className="fixed inset-0 z-[130] bg-background overflow-y-auto">
      <div className="max-w-lg mx-auto px-3 pt-3 pb-6">
        <div className="flex items-start justify-between gap-3">
          <p className="font-bold text-sm line-clamp-2">{produto.title}</p>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="p-2 -m-2"><X className="w-5 h-5" /></button>
        </div>

        <div className="relative mt-2 rounded-[6px] h-[46vh] min-h-[250px] p-2" style={{ background: "#b30a22" }}>
          <canvas ref={tela} role="img" aria-label="Foto do produto: toca nele" className={`w-full h-full object-contain select-none ${pronto ? "" : "hidden"}`} style={{ touchAction: "none" }}
            onPointerDown={comecar}
            onPointerMove={(e) => e.buttons > 0 && dedo.current && pintar(e.clientX, e.clientY)}
            onPointerUp={() => { dedo.current = null; }}
            onPointerCancel={() => { dedo.current = null; }} />
          {aPensar && (
            <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-2 rounded-[8px] bg-black/75 px-3 py-2 text-[12.5px] font-bold text-white">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" /> A reconhecer... da primeira vez demora mais.
            </span>
          )}
          {estado === "a_abrir" && <Loader2 className="absolute inset-0 m-auto w-7 h-7 animate-spin text-white" />}
          {estado === "erro" && <p className="absolute inset-0 m-auto h-fit px-6 text-center text-white text-sm font-bold">{aviso} Podes usar «Outra foto».</p>}
        </div>

        {estado === "dificil" && <p className="mt-2 text-[13px] font-semibold text-[#b30a22]">O corte sozinho não conseguiu nesta foto. Toca em cima do produto.</p>}
        {pronto && (
          <>
            <button type="button" disabled={ocupado} aria-pressed={modo === "tocar"} onClick={() => mudarModo(modo === "tocar" ? "repor" : "tocar")}
              className={`mt-2 w-full h-12 flex items-center justify-center gap-2 text-[15px] ${botao(modo === "tocar")}`}>
              <Pointer className="w-5 h-5" /> Tocar no produto
            </button>
            {modo === "tocar" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" className={botao(eProduto)} onClick={() => setEProduto(true)}>Isto é o produto</button>
                <button type="button" className={botao(!eProduto)} onClick={() => setEProduto(false)}>Isto não é</button>
              </div>
            )}
            <p className="mt-2 text-[12.5px] text-muted-foreground">
              {modo === "tocar"
                ? "Toca no produto e ele é seleccionado. Faltou uma parte? Toca nela também. Apanhou o que não devia? Escolhe «Isto não é» e toca aí."
                : <>Faltou um bocado? Escolhe <b>Repor</b> e passa o dedo por cima. Ficou fundo a mais? Escolhe <b>Apagar</b>.</>}
            </p>
          </>
        )}

        <div className="mt-2 grid grid-cols-3 gap-2">
          {FORCAS.map((f, i) => (
            <button key={f.nome} type="button" disabled={!pronto || ocupado} className={botao(forca === i)}
              onClick={() => { setForca(i); if (foto.current) usar(foto.current, i); }}>Corte {f.nome.toLowerCase()}</button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <button type="button" className={botao(modo === "repor")} onClick={() => mudarModo("repor")}>Repor</button>
          <button type="button" className={botao(modo === "apagar")} onClick={() => mudarModo("apagar")}>Apagar</button>
          <button type="button" className={`${botao(false)} flex items-center justify-center gap-1.5 disabled:opacity-40`} onClick={anular} disabled={!passos}><Undo2 className="w-4 h-4" /> Anular</button>
        </div>
        <div className={`mt-2 grid grid-cols-3 gap-2 ${modo === "tocar" ? "hidden" : ""}`}>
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
