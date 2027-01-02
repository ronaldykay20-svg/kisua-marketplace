/** As fotos do imagedelivery.net vêm no tamanho original; pede-se só o tamanho que se mostra. */
export const leve = (url: string | null | undefined, w: number, h?: number) =>
  url && url.startsWith("https://imagedelivery.net/") && url.endsWith("/public")
    ? url.slice(0, -"public".length) + (h ? `w=${w},h=${h},fit=cover` : `w=${w},fit=scale-down`)
    : url || "";
