// Os separadores da loja de origem («Mulher / Sapatos»), para a loja aparecer
// aqui arrumada da mesma maneira.

const semAcentos = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Colecções que são montras e não secções: novidades, descontos, «todos»…
const MONTRA = /\b(novidades?|novos?|novas?|new|arrivals?|todos?|todas|all|tudo|descontos?|promo\w*|saldos?|sale|outlet|ofertas?|special|prices?|best|sellers?|mais vendidos?|destaques?|featured|frontpage|home page|pagina inicial|signature|uncategorized|sem categoria)\b|\d{1,2}[/.]\d{1,2}|\b20\d\d\b/;

const GRUPOS: [RegExp, string][] = [
  [/^(mulher(es)?|feminino|senhora)\b/, "Mulher"],
  [/^(homem|homens|homen|masculino)\b/, "Homem"],
  [/^(criancas?|kids|infantil)\b/, "Criança"],
  [/^meninas?\b/, "Menina"],
  [/^meninos?\b/, "Menino"],
  [/^(bebes?|baby)\b/, "Bebé"],
  [/^unissexo\b/, "Unissexo"],
];

const arrumar = (texto: string) => {
  // Só se mexe nas maiúsculas quando o site escreve tudo em grande.
  const grande = texto === texto.toUpperCase();
  const t = texto.replace(/[｜|]/g, " e ").replace(/\//g, " e ").replace(/\s+/g, " ").replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, "");
  if (!grande) return t;
  const m = t.toLowerCase();
  return m.charAt(0).toUpperCase() + m.slice(1);
};

/** «MULHER-SAPATOS» → { grupo: «Mulher», tipo: «Sapatos» }. */
export const separar = (nome: string, marca: string) => {
  let t = nome.normalize("NFC").trim();
  if (marca.length >= 3) t = t.replace(new RegExp(marca.replace(/[^a-z0-9]/gi, ""), "ig"), " ").replace(/^[\s\-–—:|]+/, "").trim();
  const limpo = semAcentos(t);
  for (const [padrao, grupo] of GRUPOS) {
    const m = limpo.match(padrao);
    // Sem acentos o texto tem o mesmo comprimento, por isso corta-se no mesmo sítio.
    if (m) return { grupo, tipo: arrumar(t.slice(m[0].length)) };
  }
  return { grupo: "", tipo: arrumar(t) };
};

const juntar = (grupo: string, tipo: string) => [grupo, tipo].filter(Boolean).join(" / ");
const marcaDe = (dominio: string) => dominio.split(".")[0];

export interface Coleccao { id: string; nome: string; total?: number | null }

/** As colecções que servem de separador. */
export const coleccoesUteis = <T extends Coleccao>(linhas: T[]) => linhas.filter((l) => !MONTRA.test(semAcentos(l.nome)) && l.total !== 0);

/**
 * Cada produto fica na colecção mais fechada em que está: primeiro as que têm
 * grupo e tipo, depois as só com tipo, por fim as só com grupo.
 */
export const escolherSeccoes = (linhas: Coleccao[], membros: Record<string, string[]>, dominio: string) => {
  const marca = marcaDe(dominio);
  const tipos = new Map<string, { nivel: number; tamanho: number; grupo: string; tipo: string }>();
  // O grupo pode vir de uma colecção («Mulher») e o tipo de outra («Blazers»).
  const grupos = new Map<string, { tamanho: number; grupo: string }>();
  for (const l of linhas) {
    const ids = membros[l.id] || [];
    const { grupo, tipo } = separar(l.nome, marca);
    for (const ref of ids) {
      if (grupo) {
        const g = grupos.get(ref);
        if (!g || ids.length < g.tamanho) grupos.set(ref, { tamanho: ids.length, grupo });
      }
      if (!tipo) continue;
      const nivel = grupo ? 0 : 1;
      const v = tipos.get(ref);
      if (!v || nivel < v.nivel || (nivel === v.nivel && ids.length < v.tamanho)) tipos.set(ref, { nivel, tamanho: ids.length, grupo, tipo });
    }
  }
  const refs = new Set([...tipos.keys(), ...grupos.keys()]);
  return new Map([...refs].map((ref) => {
    const t = tipos.get(ref);
    return [ref, juntar(t?.grupo || grupos.get(ref)?.grupo || "", t?.tipo || "")] as [string, string];
  }));
};

/** Nas outras plataformas a categoria já vem no produto («Calçado / Sandálias»). */
export const seccaoDaCategoria = (categoria: string, dominio: string) => {
  const marca = marcaDe(dominio);
  const partes = categoria.split("/").map((p) => p.trim()).filter((p) => p && !MONTRA.test(semAcentos(p)));
  if (!partes.length) return "";
  const nomes = partes.map((p) => separar(p, marca));
  let grupo = nomes.find((n) => n.grupo)?.grupo || "";
  let tipos = nomes.map((n) => n.tipo).filter(Boolean);
  if (!grupo && tipos.length > 1) { grupo = tipos[0]; tipos = tipos.slice(1); }
  return juntar(grupo, tipos[tipos.length - 1] || "");
};
