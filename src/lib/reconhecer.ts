// ─────────────────────────────────────────────────────────────────────────
// «Tocar no produto»: o reconhecedor do Google (MediaPipe, licença Apache 2.0)
// corre no próprio aparelho. Não há serviço pago nem chave, e a foto não sai
// daqui. O motor e o modelo descarregam-se da primeira vez e o navegador
// guarda-os.
// ─────────────────────────────────────────────────────────────────────────

const VERSAO = "1.5.0";
const MOTOR = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSAO}/wasm`;
const MODELO = "https://storage.googleapis.com/mediapipe-models/interactive_segmenter_v2/magic_touch/int8/1/interactive_segmentation.task";

/** Um toque na foto, em fracções da largura e da altura. */
export interface Toque { x: number; y: number; produto: boolean }

// Os valores de BrushMode: a biblioteca declara-os mas não os exporta.
const PINTAR = { sim: 1, nao: 2 };

const ligar = async () => {
  const mp = await import("@mediapipe/tasks-vision");
  const ficheiros = await mp.FilesetResolver.forVisionTasks(MOTOR);
  const motor = await mp.InteractiveSegmenter.createFromOptions(ficheiros, { baseOptions: { modelAssetPath: MODELO, delegate: "CPU" } });
  return motor;
};

let ligado: ReturnType<typeof ligar> | null = null;
let posta: ImageData | null = null;

/** A transparência de cada ponto da foto, a partir dos toques. */
export const reconhecer = async (foto: ImageData, toques: Toque[]): Promise<Uint8ClampedArray> => {
  ligado ??= ligar().catch((e) => { ligado = null; throw e; });
  const motor = await ligado;
  // A parte pesada faz-se uma vez por foto; cada toque depois é rápido.
  if (posta !== foto) { motor.setImage(foto); posta = foto; }
  const mascara = motor.segment(toques.map((t) => ({
    brushMode: t.produto ? PINTAR.sim : PINTAR.nao,
    point: [{ x: t.x, y: t.y }],
    isCompleted: true,
  })));
  const { width: mw, height: mh } = mascara;
  const certeza = mascara.getAsFloat32Array();
  const { width: w, height: h } = foto;
  const alfa = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    const my = Math.max(0, Math.min(mh - 1, ((y + 0.5) * mh) / h - 0.5));
    const y0 = Math.floor(my), y1 = Math.min(mh - 1, y0 + 1), fy = my - y0;
    for (let x = 0; x < w; x++) {
      const mx = Math.max(0, Math.min(mw - 1, ((x + 0.5) * mw) / w - 0.5));
      const x0 = Math.floor(mx), x1 = Math.min(mw - 1, x0 + 1), fx = mx - x0;
      const cima = certeza[y0 * mw + x0] * (1 - fx) + certeza[y0 * mw + x1] * fx;
      const baixo = certeza[y1 * mw + x0] * (1 - fx) + certeza[y1 * mw + x1] * fx;
      // Borda macia à volta da metade.
      alfa[y * w + x] = ((cima * (1 - fy) + baixo * fy - 0.3) / 0.4) * 255;
    }
  }
  mascara.close();
  return alfa;
};
