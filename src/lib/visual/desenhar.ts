// Ler uma foto para um canvas, com os cuidados que o iPhone exige.
export const abrirImagem = async (src: string) => {
  const img = new Image();
  if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
  await new Promise<void>((ok, falha) => {
    img.onload = () => ok();
    img.onerror = () => falha(new Error("imagem"));
    img.src = src;
  });
  // No iPhone o "load" pode chegar antes de a foto estar pronta a desenhar
  await img.decode?.().catch(() => {});
  return img;
};

const tela = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  return [c, g] as const;
};

// [x, y, largura, altura] em pixéis da foto original
export type Caixa = [number, number, number, number];

// Desenha a foto sobre branco. Se o desenho sair vazio (acontece no iPhone),
// espera um pouco e tenta outra vez; nunca se analisa uma folha em branco.
export async function desenhar(img: HTMLImageElement, w: number, h: number, x: number, y: number, dw: number, dh: number, recorte?: Caixa) {
  const [c, g] = tela(w, h);
  for (let vez = 0; vez < 5; vez++) {
    g.clearRect(0, 0, w, h);
    if (recorte) g.drawImage(img, recorte[0], recorte[1], recorte[2], recorte[3], x, y, dw, dh);
    else g.drawImage(img, x, y, dw, dh);
    const px = g.getImageData(0, 0, w, h).data;
    let pintado = false;
    for (let i = 3; i < px.length && !pintado; i += 4) pintado = px[i] > 0;
    if (pintado) {
      g.globalCompositeOperation = "destination-over";
      g.fillStyle = "#fff";
      g.fillRect(0, 0, w, h);
      return [c, g] as const;
    }
    await new Promise((ok) => setTimeout(ok, 120 * (vez + 1)));
  }
  throw new Error("foto em branco");
}
