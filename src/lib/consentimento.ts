// A escolha de cookies do visitante, num só sítio. Tudo o que não é
// essencial pergunta aqui antes de guardar ou de mostrar alguma coisa.
import { useSyncExternalStore } from "react";

const CHAVE = "zg_cookie_consent";
const VERSAO = 2; // sobe quando as categorias mudam, para voltar a perguntar

export type Categoria = "personalizacao" | "analytics" | "marketing";

export interface Escolhas {
  necessary: true;
  personalizacao: boolean;
  analytics: boolean;
  marketing: boolean;
}

export const SO_NECESSARIO: Escolhas = { necessary: true, personalizacao: false, analytics: false, marketing: false };
export const TUDO: Escolhas = { necessary: true, personalizacao: true, analytics: true, marketing: true };

// O que se apaga quando uma categoria é recusada
const GUARDADOS: Record<Categoria, { local: string[]; sessao: string[] }> = {
  personalizacao: { local: ["recent_viewed_products", "recent_search_queries", "recent_viewed_categories", "historias_vistas"], sessao: [] },
  analytics: { local: ["zg_session_id"], sessao: ["kw_session_id"] },
  marketing: { local: [], sessao: [] },
};

let cache: { cru: string | null; valor: Escolhas | null } = { cru: null, valor: null };
let memoria: string | null = null; // para navegadores que não deixam guardar

const cru = (): string | null => {
  try { return localStorage.getItem(CHAVE) ?? memoria; } catch { return memoria; }
};

// null = ainda não escolheu (ou escolheu numa versão antiga)
export const lerEscolhas = (): Escolhas | null => {
  const texto = cru();
  if (texto === cache.cru) return cache.valor;
  let valor: Escolhas | null = null;
  try {
    const o = texto ? JSON.parse(texto) : null;
    if (o && o.v === VERSAO) {
      valor = { necessary: true, personalizacao: !!o.personalizacao, analytics: !!o.analytics, marketing: !!o.marketing };
    }
  } catch { /* guardado estragado: volta a perguntar */ }
  cache = { cru: texto, valor };
  return valor;
};

export const podeUsar = (c: Categoria) => !!lerEscolhas()?.[c];

const limpar = (e: Escolhas) => {
  (Object.keys(GUARDADOS) as Categoria[]).filter((c) => !e[c]).forEach((c) => {
    try { GUARDADOS[c].local.forEach((k) => localStorage.removeItem(k)); } catch { /* sem armazenamento */ }
    try { GUARDADOS[c].sessao.forEach((k) => sessionStorage.removeItem(k)); } catch { /* sem armazenamento */ }
  });
};

const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

export const guardarEscolhas = (e: Escolhas) => {
  const texto = JSON.stringify({ ...e, necessary: true, v: VERSAO, decidedAt: new Date().toISOString() });
  memoria = texto;
  try { localStorage.setItem(CHAVE, texto); } catch { /* fica só em memória */ }
  limpar(e);
  avisar();
};

const subscrever = (f: () => void) => {
  ouvintes.add(f);
  window.addEventListener("storage", f); // escolha feita noutro separador
  return () => { ouvintes.delete(f); window.removeEventListener("storage", f); };
};

export const useEscolhas = () => useSyncExternalStore(subscrever, lerEscolhas, () => null);

// Abre a janela de escolhas a partir de qualquer página
export const ABRIR_COOKIES = "zangu:cookies";
export const abrirCookies = () => window.dispatchEvent(new CustomEvent(ABRIR_COOKIES));

export const CATEGORIAS: { id: Categoria | "necessary"; nome: string; texto: string }[] = [
  { id: "necessary", nome: "Necessários", texto: "Manter a sessão iniciada, o carrinho, os endereços e esta escolha. Sem isto o site não funciona." },
  { id: "personalizacao", nome: "Personalização", texto: "Lembrar o que viste e pesquisaste, para te mostrar produtos parecidos e continuares de onde paraste." },
  { id: "analytics", nome: "Estatísticas", texto: "Contar visitas e toques, para sabermos o que melhorar no site." },
  { id: "marketing", nome: "Ofertas", texto: "Deixar abrir sozinhas as janelas de presentes, cupões e lembretes do carrinho." },
];
