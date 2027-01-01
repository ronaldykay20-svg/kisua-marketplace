import type { Cat, P } from "@/components/home/dados";

// Pesquisa por palavras nos produtos já carregados: ignora acentos, aceita
// plurais e os nomes que as pessoas usam ("sapatilha", "fones", "tv").
export const semAcentos = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const VAZIAS = new Set(["de", "da", "do", "das", "dos", "para", "com", "um", "uma", "o", "a", "e", "em"]);
const GRUPOS: [string[], string[]][] = [
  [["sapatilha", "teni"], ["tenis", "sapatilha"]],
  [["chinelo", "chinela", "sandalia"], ["chinel", "sandalia"]],
  [["calcado"], ["calcado", "tenis", "sapatos", "chinel"]],
  [["telefone", "telemovel", "telemovei", "celular", "smartphone"], ["iphone", "galaxy", "telemove"]],
  [["fone", "auscultador", "auricular", "auriculare"], ["auricular", "auscultad", "headphones", "airpods", "earpods", "headset"]],
  [["tv", "televisor", "televisao"], ["tv"]],
  [["computador", "pc", "laptop"], ["portatil", "computador", "monitor"]],
  [["mala", "bolsa"], ["mala", "bolsa", "mochila"]],
  [["relogio"], ["relogio", "cronografo"]],
  [["roupa"], ["roupa", "t-shirt", "camis", "casaco", "calca", "vestido", "saia", "hoodie"]],
  [["controle"], ["comando"]],
];
const CORES = ["preto", "branco", "vermelho", "amarelo", "cinzento", "dourado", "prateado", "castanho"];

const raiz = (t: string) => {
  let r = t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
  const cor = CORES.find((c) => r === c || r === c.slice(0, -1) + "a");
  return cor ? cor.slice(0, -1) : r;
};

export const termos = (q: string) =>
  semAcentos(q).split(/\s+/).filter((t) => t && !VAZIAS.has(t)).map((t) => {
    const r = raiz(t);
    const grupo = GRUPOS.find(([nomes]) => nomes.includes(r) || nomes.includes(t));
    return grupo ? grupo[1] : [r];
  });

const pontos = (alvo: string, t: string) => {
  const inicio = alvo.startsWith(t) || alvo.includes(` ${t}`);
  // Palavras muito curtas só contam no início de uma palavra
  return inicio ? 3 : t.length > 3 && alvo.includes(t) ? 2 : 0;
};

export function procurar(produtos: P[], cats: Cat[], q: string): { lista: P[]; exacta: boolean } {
  const ts = termos(q);
  if (!ts.length) return { lista: produtos, exacta: true };
  const porId = new Map(cats.map((c) => [c.id, c]));
  const nomes = new Map(cats.map((c) => {
    const mae = c.parent_id ? porId.get(c.parent_id) : undefined;
    return [c.id, [semAcentos(c.name), mae ? semAcentos(mae.name) : ""]];
  }));
  const todas: { p: P; n: number }[] = [], algumas: { p: P; n: number }[] = [];
  produtos.forEach((p) => {
    const titulo = semAcentos(p.title);
    const [cat, mae] = (p.category_id && nomes.get(p.category_id)) || ["", ""];
    const notas = ts.map((alternativas) => Math.max(...alternativas.map((t) =>
      pontos(titulo, t) || (pontos(cat, t) ? 1 : 0) || (pontos(mae, t) ? 0.8 : 0))));
    const n = notas.reduce((a, b) => a + b, 0) + (p.sales_count || 0) / 10000;
    if (notas.every((x) => x > 0)) todas.push({ p, n });
    else if (notas.some((x) => x >= 2)) algumas.push({ p, n });
  });
  const ordenar = (v: { p: P; n: number }[]) => v.sort((a, b) => b.n - a.n).map((x) => x.p);
  return todas.length ? { lista: ordenar(todas), exacta: true } : { lista: ordenar(algumas), exacta: false };
}
