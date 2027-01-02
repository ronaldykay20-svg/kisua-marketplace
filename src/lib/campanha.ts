// O banner de cor com produto recortado na página inicial. O administrador
// escolhe os produtos, a cor e o texto de cima.
export const CHAVE_CAMPANHA = "home_campanha";
export const LUGARES_CAMPANHA = 6;

export const CORES = [
  { id: "vermelho", nome: "Vermelho", claro: "#e0263f", medio: "#b30a22", escuro: "#63040f" },
  { id: "azul", nome: "Azul", claro: "#2b6fdb", medio: "#10489f", escuro: "#06214f" },
  { id: "verde", nome: "Verde", claro: "#17976a", medio: "#0b6140", escuro: "#04301f" },
  { id: "roxo", nome: "Roxo", claro: "#8a4fd3", medio: "#5a2aa0", escuro: "#2a0f55" },
  { id: "laranja", nome: "Laranja", claro: "#f28c22", medio: "#c75a08", escuro: "#6e2d03" },
  { id: "preto", nome: "Preto", claro: "#474c56", medio: "#1d2027", escuro: "#08090c" },
];
export const corDe = (id?: string) => CORES.find((c) => c.id === id) || CORES[0];

export interface Faixa { id: string; cor: string; titulo?: string }

export function lerCampanha(texto?: string | null): Faixa[] {
  try {
    const x = JSON.parse(texto || "[]");
    return Array.isArray(x) ? x.filter((f) => f && typeof f.id === "string").slice(0, LUGARES_CAMPANHA) : [];
  } catch {
    return [];
  }
}
