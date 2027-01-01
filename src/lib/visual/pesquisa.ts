import { descrever, semelhanca, corPrincipal, mascara, fundoLiso } from "./descritor";
import { TIPOS, tipoDe } from "./tipos";
import { abrirImagem, desenhar, type Caixa } from "./desenhar";
import { LADO, carregarModelo, vector, expandir } from "./modelo";

// Pesquisa por foto feita no próprio aparelho:
//  1) separa o objecto do fundo e olha para ele inteiro e de perto;
//  2) um modelo de visão compara a forma com a das fotos dos produtos;
//  3) os produtos mais parecidos dizem de que tipo é; a cor afina a ordem.
// A foto não é enviada para nenhum servidor.

const pequena = async (img: HTMLImageElement, max: number) => {
  const k = max / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const [, g] = await desenhar(img, w, h, 0, 0, w, h);
  return { px: g.getImageData(0, 0, w, h).data, w, h, k };
};

export async function impressao(src: string): Promise<Uint8Array> {
  const { px, w, h } = await pequena(await abrirImagem(src), 128);
  return descrever(px, w, h);
}

// Onde está o objecto, quando o fundo é liso
async function ondeEsta(img: HTMLImageElement): Promise<Caixa | null> {
  const { px, w, h, k } = await pequena(img, 192);
  if (!fundoLiso(px, w, h)) return null;
  const m = mascara(px, w, h);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 <= x0 || y1 <= y0) return null;
  const folga = Math.max(x1 - x0, y1 - y0) * 0.06;
  const a = Math.max(0, x0 - folga), b = Math.max(0, y0 - folga);
  return [a / k, b / k, (Math.min(w, x1 + 1 + folga) - a) / k, (Math.min(h, y1 + 1 + folga) - b) / k];
}

// Um quadro quadrado com o recorte inteiro lá dentro, sobre branco
async function quadro(img: HTMLImageElement, r: Caixa) {
  const k = LADO / Math.max(r[2], r[3]);
  const dw = r[2] * k, dh = r[3] * k;
  const [c] = await desenhar(img, LADO, LADO, (LADO - dw) / 2, (LADO - dh) / 2, dw, dh, r);
  return c;
}

const inteira = (img: HTMLImageElement): Caixa => [0, 0, img.naturalWidth, img.naturalHeight];
const centro = (img: HTMLImageElement, parte: number): Caixa => {
  const lado = Math.min(img.naturalWidth, img.naturalHeight) * parte;
  return [(img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado];
};

export async function vectorDoProduto(src: string) {
  const img = await abrirImagem(src);
  return vector(await quadro(img, (await ondeEsta(img)) || inteira(img)));
}

// A foto do utilizador é vista de várias maneiras: com fundo cheio de coisas,
// o que interessa costuma estar ao centro
export async function vectoresDaFoto(src: string) {
  const img = await abrirImagem(src);
  const caixa = await ondeEsta(img);
  const recortes = caixa ? [caixa, centro(img, 0.8)] : [inteira(img), centro(img, 0.78), centro(img, 0.52)];
  const out: Float32Array[] = [];
  for (const r of recortes) out.push(await vector(await quadro(img, r)));
  return out;
}

const lerIndice = <T,>(url: string, ler: (v: string) => T) => {
  let p: Promise<Map<string, T>> | null = null;
  return () =>
    (p ||= fetch(url)
      .then((r) => (r.ok ? r.json() : {}))
      .then((j: Record<string, string>) => new Map(Object.entries(j).map(([k, v]) => [k, ler(v)])))
      .catch(() => { p = null; return new Map<string, T>(); }));
};
const indiceCor = lerIndice<Uint8Array>("/teste/indice-visual.json", (v) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0)));
const indiceForma = lerIndice("/teste/indice-forma.json", expandir);

export interface Alvo { id: string; title: string; image_url: string | null }
export interface Analise {
  notas: Map<string, number>;            // semelhança por produto
  cores: Map<string, number>;            // cor principal de cada produto
  tipos: { id: string; nome: string; forca: number }[]; // do mais ao menos provável
  reconheceu: boolean;                   // o modelo de reconhecimento respondeu
  certo: boolean;                        // há um palpite que chegue para filtrar
  firme: boolean;                        // as provas chegam para o afirmar
  impressao: Uint8Array;
}

const N_COR = 13;
const mesmasCores = (a: Uint8Array, b: Uint8Array) => {
  let min = 0, sa = 0, sb = 0;
  for (let i = 0; i < N_COR; i++) { min += Math.min(a[i], b[i]); sa += a[i]; sb += b[i]; }
  return min / (Math.max(sa, sb) || 1);
};
const produto = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

export async function analisar(foto: string, produtos: Alvo[]): Promise<Analise> {
  const [q, cor, forma] = await Promise.all([impressao(foto), indiceCor(), indiceForma()]);

  let vistas: Float32Array[] | null = null;
  try {
    await carregarModelo();
    vistas = await vectoresDaFoto(foto);
  } catch { /* sem o modelo, compara-se só a cor e os contornos */ }

  // Produtos publicados depois dos índices são medidos na hora
  const semCor = produtos.filter((p) => p.image_url && !cor.has(p.image_url)).slice(0, 60);
  await Promise.all(semCor.map((p) => impressao(p.image_url!).then((d) => { cor.set(p.image_url!, d); }).catch(() => {})));
  if (vistas) {
    for (const p of produtos.filter((x) => x.image_url && !forma.has(x.image_url)).slice(0, 40)) {
      try { forma.set(p.image_url!, await vectorDoProduto(p.image_url!)); } catch { /* foto que não abre */ }
    }
  }

  const notas = new Map<string, number>();
  const cores = new Map<string, number>();
  const parecenca = new Map<string, number>(); // só a forma, sem o ajuste da cor
  produtos.forEach((p) => {
    const d = p.image_url ? cor.get(p.image_url) : undefined;
    const f = p.image_url ? forma.get(p.image_url) : undefined;
    if (d) cores.set(p.id, corPrincipal(d));
    if (vistas) {
      if (!f) return;
      const s = Math.max(...vistas.map((v) => produto(v, f)));
      parecenca.set(p.id, s);
      notas.set(p.id, s + (d ? 0.06 * mesmasCores(q, d) : 0));
    } else if (d) notas.set(p.id, semelhanca(q, d));
  });

  // Os produtos mais parecidos votam no tipo; quanto mais parecidos, mais pesam
  const vizinhos = [...produtos].filter((p) => notas.has(p.id)).sort((a, b) => notas.get(b.id)! - notas.get(a.id)!).slice(0, 9);
  const melhor = vizinhos.length ? notas.get(vizinhos[0].id)! : 0;
  const votos: Record<string, number> = {};
  let total = 0;
  vizinhos.forEach((p) => {
    const peso = Math.exp((notas.get(p.id)! - melhor) * (vistas ? 14 : 25));
    total += peso;
    const t = tipoDe(p.title);
    if (t) votos[t] = (votos[t] || 0) + peso;
  });

  const tipos = TIPOS.filter((t) => votos[t.id])
    .map((t) => ({ id: t.id, nome: t.nome, forca: votos[t.id] / (total || 1) }))
    .sort((a, b) => b.forca - a.forca)
    .slice(0, 5);

  const forte = vizinhos.length ? (vistas ? Math.max(...vizinhos.map((p) => parecenca.get(p.id) || 0)) : melhor) : 0;
  const voto = tipos[0]?.forca || 0;
  // Só se filtra quando as provas chegam; com dúvida mostram-se os mais parecidos.
  // Limites medidos com 96 fotos de ensaio na loja de teste.
  const certo = vistas
    ? (voto >= 0.93 && forte >= 0.65) || (voto >= 0.6 && forte >= 0.83)
    : voto >= 0.34 && forte >= 0.7;
  const firme = certo && (vistas ? forte >= 0.75 : (voto >= 0.6 && forte >= 0.75) || forte >= 0.93);
  return { notas, cores, tipos, certo, firme, reconheceu: !!vistas, impressao: q };
}
