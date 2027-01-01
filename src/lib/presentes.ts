// Presentes que surgem no ecrã. A configuração fica numa linha de
// site_settings e é mudada pelo administrador no painel.
export const CHAVE_PRESENTES = "home_presentes";

export interface ConfigPresentes {
  caixa: boolean;    // caixa de presente que fica a flutuar
  janela: boolean;   // janela que aparece sozinha
  chuva: boolean;    // presentes a cair quando a página inicial abre
  espera: number;    // segundos até a janela aparecer
  titulo: string;
  mensagem: string;
  cupao: string;
  botao: string;
  ligacao: string;
}

export const PRESENTES_PADRAO: ConfigPresentes = {
  caixa: true,
  janela: true,
  chuva: true,
  espera: 6,
  titulo: "Tens um presente!",
  mensagem: "Abre a caixa e vê os produtos com o preço mais baixo.",
  cupao: "",
  botao: "Ver promoções",
  ligacao: "/promocoes",
};

export function lerPresentes(valor: unknown): ConfigPresentes {
  if (typeof valor !== "string" || !valor) return PRESENTES_PADRAO;
  try {
    return { ...PRESENTES_PADRAO, ...JSON.parse(valor) };
  } catch {
    return PRESENTES_PADRAO;
  }
}
