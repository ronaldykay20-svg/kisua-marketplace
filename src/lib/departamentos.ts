// Departamentos do cabeçalho. Cada um é uma categoria-mãe na base de dados
// (categories.parent_id). Uma loja ou empresa aparece num departamento
// quando tem produtos activos numa das categorias dele — não há nada a
// ligar à mão.
export interface Departamento { slug: string; nome: string; fundo: string; imgs: string[] }

export const DEPARTAMENTOS: Departamento[] = [
  { slug: "electronicos", nome: "Electrónica", fundo: "linear-gradient(120deg,#0d2438,#1f5f86)", imgs: ["smart-tv-55-polegadas", "iphone-14-pro-max", "coluna-jbl-charge"] },
  { slug: "moda", nome: "Moda", fundo: "linear-gradient(120deg,#3a1d3d,#a8475f)", imgs: ["casaco-acolchoado-com-capuz", "vestido-preto-justo", "casaco-de-ganga-azul"] },
  { slug: "dep-casa", nome: "Casa e cozinha", fundo: "linear-gradient(120deg,#6e2718,#cf7436)", imgs: ["air-fryer-digital-com-pega-dourada", "liquidificadora-em-inox", "chaleira-electrica-vermelha"] },
  { slug: "dep-relogios", nome: "Relógios", fundo: "linear-gradient(120deg,#101014,#6b5630)", imgs: ["relogio-dourado-desportivo", "relogio-vermelho-desportivo", "relogio-azul-com-bracelete-em-pele"] },
  { slug: "dep-beleza", nome: "Beleza", fundo: "linear-gradient(120deg,#33163f,#9a4f93)", imgs: ["secador-de-cabelo-preto-e-vermelho", "perfume-bleu", "batom-vermelho"] },
  { slug: "dep-ferramentas", nome: "Ferramentas", fundo: "linear-gradient(120deg,#26262a,#b57412)", imgs: ["berbequim-dewalt-com-bateria", "mala-de-ferramentas-completa", "caixa-de-ferramentas"] },
];
