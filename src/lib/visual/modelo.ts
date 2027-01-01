// Reconhecimento de formas no próprio aparelho: DINOv2 pequeno (Meta, licença
// Apache 2.0, livre para uso comercial) a correr com o ONNX Runtime.
// A foto nunca sai do telemóvel; o modelo descarrega uma vez e fica guardado.

const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const ORT_SRI = "sha384-epp8GDQUoLKx5qHa6SoDHKv7fSHILsEYk4uEsHdPRBztXEIVWCe/lhhrQJUBMZcf";
const REVISAO = "c2bb04a51fab207c420665f1946016107bffc701";

export const LADO = 224;
export const DIM = 384;

let ficheiro = "model_uint8.onnx";
let sessao: Promise<any> | null = null;

export const definirModelo = (nome: string) => { ficheiro = nome; sessao = null; };

// Quanto já se descarregou do modelo (0 a 1), para mostrar na página
let descarregado = 0;
const ouvintes = new Set<(p: number) => void>();
const avisar = (p: number) => { descarregado = p; ouvintes.forEach((f) => f(p)); };
export const aoDescarregar = (f: (p: number) => void) => {
  ouvintes.add(f);
  f(descarregado);
  return () => { ouvintes.delete(f); };
};

const carregarOrt = () =>
  new Promise<void>((ok, falha) => {
    if ((window as any).ort) return ok();
    const s = document.createElement("script");
    s.src = ORT + "ort.wasm.min.js"; s.integrity = ORT_SRI; s.crossOrigin = "anonymous"; s.async = true;
    s.onload = () => ok();
    s.onerror = () => { s.remove(); falha(new Error("ort")); };
    document.head.appendChild(s);
  });

async function descarregar(url: string): Promise<Uint8Array> {
  let guardados: Cache | null = null;
  try {
    guardados = await caches.open("zg-visao-1");
    const ja = await guardados.match(url);
    if (ja) { avisar(1); return new Uint8Array(await ja.arrayBuffer()); }
  } catch { /* sem armazenamento: descarrega outra vez */ }
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error("modelo");
  const total = Number(r.headers.get("content-length")) || 22_500_000;
  const leitor = r.body.getReader();
  const partes: Uint8Array[] = [];
  let lido = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    partes.push(value);
    lido += value.length;
    avisar(Math.min(0.99, lido / total));
  }
  const tudo = new Uint8Array(lido);
  let p = 0;
  for (const parte of partes) { tudo.set(parte, p); p += parte.length; }
  guardados?.put(url, new Response(tudo.slice())).catch(() => {});
  avisar(1);
  return tudo;
}

export const carregarModelo = () =>
  (sessao ||= (async () => {
    await carregarOrt();
    const ort = (window as any).ort;
    ort.env.wasm.wasmPaths = ORT;
    ort.env.wasm.numThreads = 1;
    const bytes = await descarregar(`https://huggingface.co/Xenova/dinov2-small/resolve/${REVISAO}/onnx/${ficheiro}`);
    return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
  })().catch((e) => { sessao = null; throw e; }));

// O "código visual" de um quadro de 224×224 já desenhado
export async function vector(quadro: HTMLCanvasElement): Promise<Float32Array> {
  const s = await carregarModelo();
  const ort = (window as any).ort;
  const px = quadro.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, LADO, LADO).data;
  const n = LADO * LADO;
  const dados = new Float32Array(3 * n);
  const media = [0.485, 0.456, 0.406], desvio = [0.229, 0.224, 0.225];
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 3; c++) dados[c * n + i] = (px[i * 4 + c] / 255 - media[c]) / desvio[c];
  // Deixa o ecrã respirar entre fotos
  await new Promise((ok) => setTimeout(ok, 16));
  const saida = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", dados, [1, 3, LADO, LADO]) });
  return normalizar((saida[s.outputNames[0]].data as Float32Array).slice(0, DIM));
}

export const normalizar = (v: Float32Array) => {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  const k = 1 / (Math.sqrt(s) || 1);
  for (let i = 0; i < v.length; i++) v[i] *= k;
  return v;
};

// Para o índice dos produtos: um byte por número
export const comprimir = (v: Float32Array) => {
  let m = 0;
  for (let i = 0; i < v.length; i++) m = Math.max(m, Math.abs(v[i]));
  const b = new Uint8Array(v.length);
  for (let i = 0; i < v.length; i++) b[i] = (Math.round((v[i] / (m || 1)) * 127) + 256) & 255;
  return btoa(String.fromCharCode(...b));
};
export const expandir = (texto: string) => {
  const b = atob(texto);
  const v = new Float32Array(b.length);
  for (let i = 0; i < b.length; i++) { const x = b.charCodeAt(i); v[i] = x > 127 ? x - 256 : x; }
  return normalizar(v);
};
