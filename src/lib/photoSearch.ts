import { abrirImagem, desenhar } from "@/lib/visual/desenhar";

// Prepara uma foto tirada/escolhida pelo utilizador para a pesquisa visual:
// reduz para 1000 px e converte para JPEG em base64, para seguir no `state`
// do react-router (nunca na query string). O iPhone não grava WebP: saía um
// PNG várias vezes maior. Se a foto não se conseguir desenhar, dá erro em vez
// de seguir uma imagem em branco.
export async function fileToImageSearchPayload(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await abrirImagem(url);
    const k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const [c] = await desenhar(img, w, h, 0, 0, w, h);
    const base64 = c.toDataURL("image/jpeg", 0.85).split(",")[1] || "";
    if (!base64) throw new Error("Imagem vazia após conversão");
    return { base64, mimeType: "image/jpeg" };
  } finally {
    URL.revokeObjectURL(url);
  }
}
