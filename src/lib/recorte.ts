import { supabase } from "@/integrations/supabase/client";

// ─────────────────────────────────────────────────────────────────────────
// Tirar o fundo de uma foto de produto, no próprio aparelho, sem serviços
// pagos. Serve para fundos lisos (o normal nas lojas): o fundo vai sendo
// apagado a partir das margens até encontrar o contorno do produto.
// ─────────────────────────────────────────────────────────────────────────

/** Suave, normal ou forte: quanto o corte se atreve a entrar. */
export const FORCAS = [
  { nome: "Suave", tolerancia: 6, passo: 3, folga: 2 },
  { nome: "Normal", tolerancia: 12, passo: 5, folga: 3 },
  { nome: "Forte", tolerancia: 24, passo: 8, folga: 2 },
];

export type Estado = "cortado" | "ja_vinha" | "dificil";
const LADO = 720;
const SAIDA = 480;

const tela = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

export const lerFoto = async (ficheiro: Blob): Promise<ImageData> => {
  let imagem: ImageBitmap;
  try { imagem = await createImageBitmap(ficheiro); } catch { throw new Error("Este ficheiro não é uma foto que dê para abrir."); }
  const k = Math.min(1, LADO / Math.max(imagem.width, imagem.height));
  const w = Math.max(1, Math.round(imagem.width * k));
  const h = Math.max(1, Math.round(imagem.height * k));
  const x = tela(w, h).getContext("2d", { willReadFrequently: true })!;
  x.drawImage(imagem, 0, 0, w, h);
  return x.getImageData(0, 0, w, h);
};

/** Abre a foto de um produto; se o site dela não deixar, pede-a ao servidor. */
export const abrirFoto = async (url: string, produtoId: string) => {
  try {
    const r = await fetch(url, { mode: "cors", cache: "reload" });
    if (!r.ok) throw new Error();
    return await lerFoto(await r.blob());
  } catch {
    const r = await supabase.functions.invoke("foto-produto", { body: { id: produtoId } });
    if (r.error || !(r.data instanceof Blob)) throw new Error("Não consegui abrir a foto deste produto.");
    return lerFoto(r.data);
  }
};

// Mínimo (ou máximo) numa janela quadrada: primeiro as linhas, depois as colunas.
const janela = (origem: Uint8ClampedArray, w: number, h: number, r: number, maior: boolean) => {
  const passar = (de: Uint8ClampedArray, linhas: number, comprimento: number, indice: (l: number, i: number) => number) => {
    const para = new Uint8ClampedArray(de.length);
    for (let l = 0; l < linhas; l++) {
      for (let i = 0; i < comprimento; i++) {
        let v = de[indice(l, i)];
        for (let k = Math.max(0, i - r); k <= Math.min(comprimento - 1, i + r); k++) {
          const u = de[indice(l, k)];
          if (maior ? u > v : u < v) v = u;
        }
        para[indice(l, i)] = v;
      }
    }
    return para;
  };
  const a = passar(origem, h, w, (l, i) => l * w + i);
  return passar(a, w, h, (l, i) => i * w + l);
};

const desfocar = (a: Uint8ClampedArray, w: number, h: number) => {
  const para = new Uint8ClampedArray(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let soma = 0, n = 0;
    for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++)
      for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) { soma += a[j * w + i]; n++; }
    para[y * w + x] = soma / n;
  }
  return para;
};

/** A transparência de cada ponto: 0 é fundo, 255 é produto. */
export const cortar = (foto: ImageData, forca = 1): { alfa: Uint8ClampedArray; estado: Estado } => {
  const { width: w, height: h, data: d } = foto;
  const { tolerancia, passo, folga } = FORCAS[forca];
  const total = w * h;
  const margem: number[] = [];
  for (let x = 0; x < w; x++) margem.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) margem.push(y * w, y * w + w - 1);

  const inteiro = () => new Uint8ClampedArray(total).fill(255);
  if (margem.filter((i) => d[i * 4 + 3] < 16).length > margem.length * 0.5) {
    const alfa = new Uint8ClampedArray(total);
    for (let i = 0; i < total; i++) alfa[i] = d[i * 4 + 3];
    return { alfa, estado: "ja_vinha" };
  }

  const cor = [0, 1, 2].map((c) => {
    const v = margem.map((i) => d[i * 4 + c]).sort((a, b) => a - b);
    return v[v.length >> 1];
  });
  const parecido = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    if (Math.abs(d[p] - cor[0]) <= tolerancia && Math.abs(d[p + 1] - cor[1]) <= tolerancia && Math.abs(d[p + 2] - cor[2]) <= tolerancia) parecido[i] = 255;
  }
  if (margem.filter((i) => parecido[i]).length < margem.length * 0.8) return { alfa: inteiro(), estado: "dificil" };

  // Encolher o que se parece com o fundo fecha as frestas por onde o corte
  // entraria no produto.
  const nucleo = janela(parecido, w, h, folga, false);
  const fundo = new Uint8ClampedArray(total);
  const fila = new Int32Array(total);
  let fim = 0;
  for (const i of margem) if (!fundo[i] && parecido[i]) { fundo[i] = 255; fila[fim++] = i; }
  const tentar = (de: number, para: number) => {
    if (fundo[para] || !nucleo[para]) return;
    const a = de * 4, b = para * 4;
    if (Math.abs(d[a] - d[b]) > passo || Math.abs(d[a + 1] - d[b + 1]) > passo || Math.abs(d[a + 2] - d[b + 2]) > passo) return;
    fundo[para] = 255;
    fila[fim++] = para;
  };
  for (let k = 0; k < fim; k++) {
    const i = fila[k];
    const x = i % w;
    if (x > 0) tentar(i, i - 1);
    if (x < w - 1) tentar(i, i + 1);
    if (i >= w) tentar(i, i - w);
    if (i < total - w) tentar(i, i + w);
  }

  const alargado = janela(fundo, w, h, folga, true);
  let alfa = new Uint8ClampedArray(total);
  let apagados = 0;
  for (let i = 0; i < total; i++) {
    const fora = alargado[i] && parecido[i];
    if (fora) apagados++;
    alfa[i] = fora ? 0 : 255;
  }
  if (apagados < total * 0.02) return { alfa: inteiro(), estado: "dificil" };
  alfa = desfocar(janela(alfa, w, h, 1, false), w, h);
  return { alfa, estado: "cortado" };
};

export const compor = (foto: ImageData, alfa: Uint8ClampedArray) => {
  const dados = new Uint8ClampedArray(foto.data);
  for (let i = 0; i < alfa.length; i++) dados[i * 4 + 3] = alfa[i];
  return new ImageData(dados, foto.width, foto.height);
};

/** A foto pronta a guardar: sem as margens vazias e no máximo com 480 px. */
export const exportar = async (foto: ImageData, alfa: Uint8ClampedArray): Promise<Blob> => {
  const { width: w, height: h } = foto;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (alfa[y * w + x] <= 20) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < 0) throw new Error("A foto ficou vazia. Usa «Repor» ou um corte mais suave.");
  const cheia = tela(w, h);
  cheia.getContext("2d")!.putImageData(compor(foto, alfa), 0, 0);
  const lw = x1 - x0 + 1, lh = y1 - y0 + 1;
  const k = Math.min(1, SAIDA / Math.max(lw, lh));
  const saida = tela(Math.max(1, Math.round(lw * k)), Math.max(1, Math.round(lh * k)));
  saida.getContext("2d")!.drawImage(cheia, x0, y0, lw, lh, 0, 0, saida.width, saida.height);
  const blob = await new Promise<Blob | null>((ok) => saida.toBlob(ok, "image/webp", 0.9));
  if (!blob) throw new Error("Este navegador não conseguiu preparar a foto.");
  return blob;
};

export const guardarRecorte = async (produtoId: string, blob: Blob) => {
  const ext = blob.type === "image/webp" ? "webp" : "png";
  const caminho = `palco/${produtoId}-${Date.now()}.${ext}`;
  const r = await supabase.storage.from("banners").upload(caminho, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (r.error) throw new Error("Não consegui guardar a foto.");
  return supabase.storage.from("banners").getPublicUrl(caminho).data.publicUrl;
};
