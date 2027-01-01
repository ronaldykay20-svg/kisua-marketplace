// "Impressão visual" de uma foto: cores, forma e contornos do objecto.
// Serve para comparar a foto do utilizador com as fotos dos produtos sem
// enviar nada para fora. É uma função pura (só recebe pixéis), para o índice
// dos produtos poder ser gerado com exactamente o mesmo código.

export const NOMES_COR = ["preto", "cinzento-escuro", "cinzento", "branco", "vermelho", "laranja", "castanho", "amarelo", "verde", "azul-claro", "azul", "roxo", "rosa"] as const;
export const AMOSTRA_COR = ["#17120f", "#55504c", "#a9a5a1", "#f5f3ef", "#d62f2f", "#ef7d1a", "#7b4a24", "#f2c80f", "#2f9e4f", "#35b6c9", "#2456c9", "#7d3fc0", "#e5609a"];

const N_COR = 13, N_MAPA = 48, LADO_FORMA = 12, N_BORDAS = 96;
export const TAMANHO = N_COR + N_MAPA + LADO_FORMA * LADO_FORMA + N_BORDAS + 1;

const classeDeCor = (r: number, g: number, b: number) => {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const v = max / 255, s = max ? d / max : 0;
  if (v < 0.23) return 0;
  if (s < 0.2) return v > 0.8 ? 3 : v > 0.52 ? 2 : 1;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 345) return 4;
  if (h < 45) return v < 0.62 ? 6 : 5;
  if (h < 68) return v < 0.5 ? 6 : 7;
  if (h < 165) return 8;
  if (h < 200) return 9;
  if (h < 258) return 10;
  if (h < 292) return 11;
  return 12;
};

const mediana = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];

// Separa o objecto do fundo. Devolve 1 nos pixéis que são objecto.
export const mascara = (px: Uint8ClampedArray, w: number, h: number) => {
  const borda: number[] = [];
  for (let x = 0; x < w; x++) borda.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) borda.push(y * w, y * w + w - 1);
  const fundo = [0, 1, 2].map((c) => mediana(borda.map((i) => px[i * 4 + c])));
  const dist = (i: number) => Math.hypot(px[i * 4] - fundo[0], px[i * 4 + 1] - fundo[1], px[i * 4 + 2] - fundo[2]);
  const liso = borda.filter((i) => dist(i) < 32).length / borda.length > 0.62;
  const m = new Uint8Array(w * h);
  if (liso) {
    // Enche o fundo a partir das bordas; o que ficar por encher é objecto
    const limite = fundo[0] + fundo[1] + fundo[2] > 660 ? 14 : 30;
    const fora = new Uint8Array(w * h);
    const fila: number[] = [];
    const junta = (i: number) => { if (!fora[i] && dist(i) <= limite) { fora[i] = 1; fila.push(i); } };
    borda.forEach(junta);
    while (fila.length) {
      const i = fila.pop()!;
      const x = i % w;
      if (x > 0) junta(i - 1);
      if (x < w - 1) junta(i + 1);
      if (i >= w) junta(i - w);
      if (i < w * (h - 1)) junta(i + w);
    }
    for (let i = 0; i < m.length; i++) m[i] = fora[i] ? 0 : 1;
  } else {
    // Fundo com coisas: fica o centro da fotografia
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x - w / 2) / (w * 0.4), dy = (y - h / 2) / (h * 0.4);
      if (dx * dx + dy * dy <= 1 && dist(y * w + x) > 18) m[y * w + x] = 1;
    }
  }
  let n = 0;
  for (let i = 0; i < m.length; i++) n += m[i];
  if (n < m.length * 0.02) m.fill(1);
  return m;
};

// O fundo é liso (estúdio, parede, mesa de uma só cor)?
export const fundoLiso = (px: Uint8ClampedArray, w: number, h: number) => {
  const borda: number[] = [];
  for (let x = 0; x < w; x++) borda.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) borda.push(y * w, y * w + w - 1);
  const fundo = [0, 1, 2].map((c) => mediana(borda.map((i) => px[i * 4 + c])));
  return borda.filter((i) => Math.hypot(px[i * 4] - fundo[0], px[i * 4 + 1] - fundo[1], px[i * 4 + 2] - fundo[2]) < 32).length / borda.length > 0.62;
};

export function descrever(px: Uint8ClampedArray, w: number, h: number): Uint8Array {
  const m = mascara(px, w, h);
  const linhas = new Array(h).fill(0), colunas = new Array(w).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { linhas[y]++; colunas[x]++; }
  const limites = (v: number[], minimo: number): [number, number] => {
    let a = v.findIndex((n) => n >= minimo), b = v.length - 1;
    while (b > 0 && v[b] < minimo) b--;
    return a < 0 || b <= a ? [0, v.length - 1] : [a, b];
  };
  const [x0, x1] = limites(colunas, Math.max(1, h * 0.015));
  const [y0, y1] = limites(linhas, Math.max(1, w * 0.015));
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;

  const out = new Uint8Array(TAMANHO);
  const cores = new Array(N_COR).fill(0);
  let total = 0;
  const mapa = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x;
    if (!m[i]) continue;
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    cores[classeDeCor(r, g, b)]++;
    total++;
    const c = mapa[Math.min(3, ((y - y0) * 4 / bh) | 0) * 4 + Math.min(3, ((x - x0) * 4 / bw) | 0)];
    c[0] += r; c[1] += g; c[2] += b; c[3]++;
  }
  cores.forEach((c, k) => { out[k] = total ? Math.round((c / total) * 255) : 0; });
  mapa.forEach((c, k) => { for (let j = 0; j < 3; j++) out[N_COR + k * 3 + j] = c[3] ? Math.round(c[j] / c[3]) : 255; });

  // Forma: o objecto centrado num quadrado
  const lado = Math.max(bw, bh), ox = x0 - (lado - bw) / 2, oy = y0 - (lado - bh) / 2;
  const amostra = (u: number, v: number) => {
    const x = Math.floor(ox + u * lado), y = Math.floor(oy + v * lado);
    return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
  };
  const base = N_COR + N_MAPA;
  for (let cy = 0; cy < LADO_FORMA; cy++) for (let cx = 0; cx < LADO_FORMA; cx++) {
    let s = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const i = amostra((cx + (a + 0.5) / 4) / LADO_FORMA, (cy + (b + 0.5) / 4) / LADO_FORMA);
      if (i >= 0 && m[i]) s++;
    }
    out[base + cy * LADO_FORMA + cx] = Math.round((s / 16) * 255);
  }

  // Contornos: direcção das arestas em 4x4 zonas
  const G = 32;
  const cinza = new Float32Array(G * G);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    let s = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const i = amostra((x + (a + 0.5) / 2) / G, (y + (b + 0.5) / 2) / G);
      s += i < 0 || !m[i] ? 255 : 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    }
    cinza[y * G + x] = s / 4;
  }
  const hist = new Array(N_BORDAS).fill(0);
  for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++) {
    const gx = cinza[y * G + x + 1] - cinza[y * G + x - 1];
    const gy = cinza[(y + 1) * G + x] - cinza[(y - 1) * G + x];
    const forca = Math.hypot(gx, gy);
    if (forca < 8) continue;
    const ang = (Math.atan2(gy, gx) + Math.PI) % Math.PI;
    hist[(((y * 4) / G) | 0) * 24 + (((x * 4) / G) | 0) * 6 + Math.min(5, (ang / Math.PI * 6) | 0)] += forca;
  }
  const norma = Math.hypot(...hist) || 1;
  hist.forEach((v, k) => { out[base + LADO_FORMA * LADO_FORMA + k] = Math.round((v / norma) * 255); });

  const prop = Math.max(-2, Math.min(2, Math.log2(bw / bh)));
  out[TAMANHO - 1] = Math.round(((prop + 2) / 4) * 255);
  return out;
}

// Quanto se parecem duas impressões: 1 é a mesma foto
export function semelhanca(a: Uint8Array, b: Uint8Array): number {
  let min = 0, sa = 0, sb = 0;
  for (let i = 0; i < N_COR; i++) { min += Math.min(a[i], b[i]); sa += a[i]; sb += b[i]; }
  const cor = min / (Math.max(sa, sb) || 1);
  let d = 0;
  for (let i = N_COR; i < N_COR + N_MAPA; i++) d += Math.abs(a[i] - b[i]);
  const mapa = Math.max(0, 1 - (d / N_MAPA / 255) * 2.5);
  const base = N_COR + N_MAPA;
  let fmin = 0, fmax = 0;
  for (let i = base; i < base + LADO_FORMA * LADO_FORMA; i++) { fmin += Math.min(a[i], b[i]); fmax += Math.max(a[i], b[i]); }
  const forma = fmin / (fmax || 1);
  let p = 0, na = 0, nb = 0;
  for (let i = base + LADO_FORMA * LADO_FORMA; i < TAMANHO - 1; i++) { p += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  const bordas = p / (Math.sqrt(na * nb) || 1);
  const prop = Math.max(0, 1 - (Math.abs(a[TAMANHO - 1] - b[TAMANHO - 1]) / 255) * 3);
  return 0.32 * cor + 0.12 * mapa + 0.2 * forma + 0.28 * bordas + 0.08 * prop;
}

// A cor do objecto (índice em NOMES_COR). Uma cor viva que ocupe pelo menos
// um quinto ganha ao preto e ao cinzento das sombras e das peças.
export const corPrincipal = (d: Uint8Array) => {
  let k = 0, viva = 4;
  for (let i = 1; i < N_COR; i++) if (d[i] > d[k]) k = i;
  for (let i = 5; i < N_COR; i++) if (d[i] > d[viva]) viva = i;
  return d[viva] >= 0.2 * 255 ? viva : k;
};
