import { descrever, semelhanca, corPrincipal } from "@/lib/visual/descritor";
import { TIPOS, tipoDe } from "@/lib/visual/tipos";

// Pesquisa por foto feita no próprio aparelho:
//  1) compara cores, forma e contornos com as fotos dos produtos;
//  2) um modelo pequeno de reconhecimento diz que tipo de objecto é.
// A foto não é enviada para nenhum servidor.

const TF_URL = "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js";
const TF_SRI = "sha384-vE8hbVJ4lezako5rlvE7bY0BVzWlFhZncPlckrqNwcUQpVtgbENTgZ8TBbnPjZre";
const MODELO = "https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.50_224/model.json";

const abrirImagem = (src: string) =>
  new Promise<HTMLImageElement>((ok, falha) => {
    const img = new Image();
    if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => falha(new Error("imagem"));
    img.src = src;
  });

const tela = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, w, h);
  return [c, g] as const;
};

export async function impressao(src: string): Promise<Uint8Array> {
  const img = await abrirImagem(src);
  const k = 128 / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const [, g] = tela(w, h);
  g.drawImage(img, 0, 0, w, h);
  return descrever(g.getImageData(0, 0, w, h).data, w, h);
}

let indice: Promise<Map<string, Uint8Array>> | null = null;
const carregarIndice = () =>
  (indice ||= fetch("/teste/indice-visual.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((j: Record<string, string>) => new Map(Object.entries(j).map(([k, v]) => [k, Uint8Array.from(atob(v), (c) => c.charCodeAt(0))])))
    .catch(() => new Map<string, Uint8Array>()));

let modelo: Promise<any> | null = null;
const carregarModelo = () =>
  (modelo ||= new Promise<void>((ok, falha) => {
    if ((window as any).tf) return ok();
    const s = document.createElement("script");
    s.src = TF_URL; s.integrity = TF_SRI; s.crossOrigin = "anonymous"; s.async = true;
    s.onload = () => ok();
    s.onerror = () => { s.remove(); falha(new Error("tf")); };
    document.head.appendChild(s);
  })
    .then(() => (window as any).tf.loadLayersModel(MODELO))
    .catch((e) => { modelo = null; throw e; }));

// Probabilidade de cada tipo, juntando a foto inteira e o seu centro
async function reconhecer(src: string): Promise<Record<string, number>> {
  const [m, img] = await Promise.all([carregarModelo(), abrirImagem(src)]);
  const tf = (window as any).tf;
  const W = img.naturalWidth, H = img.naturalHeight;
  const soma = new Float32Array(1000);
  for (const zoom of [1, 0.7]) {
    const lado = Math.max(W, H) * zoom;
    const [c, g] = tela(224, 224);
    const k = 224 / lado;
    g.drawImage(img, (224 - W * k) / 2, (224 - H * k) / 2, W * k, H * k);
    const saida = tf.tidy(() => m.predict(tf.browser.fromPixels(c).toFloat().div(127.5).sub(1).expandDims(0)));
    const p = await saida.data();
    saida.dispose();
    for (let i = 0; i < 1000; i++) soma[i] += p[i] / 2;
  }
  const porTipo: Record<string, number> = {};
  TIPOS.forEach((t) => { porTipo[t.id] = t.ml.reduce((s, i) => s + soma[i], 0); });
  return porTipo;
}

export interface Alvo { id: string; title: string; image_url: string | null }
export interface Analise {
  notas: Map<string, number>;            // semelhança visual por produto
  cores: Map<string, number>;            // cor principal de cada produto
  tipos: { id: string; nome: string; forca: number }[]; // do mais ao menos provável
  reconheceu: boolean;                   // o modelo de reconhecimento respondeu
  impressao: Uint8Array;
}

const esperar = <T,>(p: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), ms))]);

export async function analisar(foto: string, produtos: Alvo[]): Promise<Analise> {
  const [q, idx] = await Promise.all([impressao(foto), carregarIndice()]);
  // Produtos publicados depois do índice são medidos na hora (até 60)
  const emFalta = produtos.filter((p) => p.image_url && !idx.has(p.image_url)).slice(0, 60);
  await Promise.all(emFalta.map((p) => impressao(p.image_url!).then((d) => { idx.set(p.image_url!, d); }).catch(() => {})));

  const notas = new Map<string, number>();
  const cores = new Map<string, number>();
  produtos.forEach((p) => {
    const d = p.image_url ? idx.get(p.image_url) : undefined;
    if (d) { notas.set(p.id, semelhanca(q, d)); cores.set(p.id, corPrincipal(d)); }
  });

  const ml = await esperar(reconhecer(foto), 15000);
  // Os vizinhos mais parecidos também votam no tipo
  const vizinhos = [...produtos].sort((a, b) => (notas.get(b.id) || 0) - (notas.get(a.id) || 0)).slice(0, 7);
  const votos: Record<string, number> = {};
  const pesoTotal = vizinhos.reduce((s, p) => s + (notas.get(p.id) || 0) ** 4, 0) || 1;
  vizinhos.forEach((p) => {
    const t = tipoDe(p.title);
    if (t) votos[t] = (votos[t] || 0) + (notas.get(p.id) || 0) ** 4 / pesoTotal;
  });
  // Foto praticamente igual à de um produto: manda esse
  const melhor = vizinhos[0];
  const igual = melhor && (notas.get(melhor.id) || 0) > 0.93 ? tipoDe(melhor.title) : "";

  const existentes = new Set(produtos.map((p) => tipoDe(p.title)));
  const tipos = TIPOS.filter((t) => existentes.has(t.id))
    .map((t) => ({ id: t.id, nome: t.nome, forca: (igual === t.id ? 2 : 0) + (ml ? 1.2 * (ml[t.id] || 0) + 0.5 * (votos[t.id] || 0) : votos[t.id] || 0) }))
    .filter((t) => t.forca > 0.04)
    .sort((a, b) => b.forca - a.forca)
    .slice(0, 5);

  return { notas, cores, tipos, reconheceu: !!ml, impressao: q };
}
