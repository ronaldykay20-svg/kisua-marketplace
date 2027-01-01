import { lazy, type ComponentType } from "react";

// Cada actualização do site muda o nome dos ficheiros das páginas. Quem já
// tinha o site aberto pede o ficheiro antigo, que já não existe. Nesse caso
// (ou se a rede falhar a meio) recarrega-se uma vez, sem mostrar erro.
const CHAVE = "zg-recarregou";

const recarregarUmaVez = () => {
  if (!navigator.onLine) return false;
  try {
    // Trava para não ficar a recarregar sem parar.
    if (Date.now() - Number(sessionStorage.getItem(CHAVE) || 0) < 20000) return false;
    sessionStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
};

export const paginaLazy = <T extends ComponentType<any>>(carregar: () => Promise<{ default: T }>) =>
  lazy(() =>
    carregar().catch((erro) => {
      // Fica a rodar até a página voltar.
      if (recarregarUmaVez()) return new Promise<{ default: T }>(() => {});
      throw erro;
    }),
  );
