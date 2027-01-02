import type { Oferta } from "@/components/home/dados";

// Fotos sem fundo que já existem no site de demonstração. Os outros produtos
// aparecem num quadro branco, com a foto grande.
const HA = new Set([
  "air-fryer-digital-com-pega-dourada",
  "batom-vermelho",
  "berbequim-dewalt-com-bateria",
  "boxers-azuis",
  "caixa-de-ferramentas",
  "calcas-cargo-pretas",
  "cama-para-cao-ou-gato",
  "camara-canon-eos-com-lente",
  "capas-de-silicone-varias-cores",
  "casaco-acolchoado-com-capuz",
  "casaco-acolchoado-preto",
  "casaco-de-ganga-azul",
  "casaco-universitario-vermelho",
  "chaleira-electrica-vermelha",
  "coluna-jbl-charge",
  "comando-para-xbox",
  "estacao-de-energia-portatil",
  "headset-gamer-rgb",
  "hoodie-bege",
  "iphone-14-pro-max",
  "liquidificadora-em-inox",
  "mala-de-ferramentas-completa",
  "mochila-preta",
  "panela-em-inox-com-tampa",
  "perfume-bleu",
  "polo-preto",
  "portatil-fino-prateado",
  "power-bank-xiaomi",
  "relogio-azul-com-bracelete-em-pele",
  "relogio-dourado",
  "relogio-dourado-de-luxo",
  "relogio-dourado-desportivo",
  "relogio-vermelho-desportivo",
  "sapatos-pretos-classicos",
  "secador-de-cabelo-preto-e-vermelho",
  "smart-tv-55-polegadas",
  "smartwatch-com-bracelete-preta",
  "vestido-preto-justo",
  "vestido-vermelho",
  "vestido-vermelho-com-laco",
  "xbox-series-x",
]);

export const recorteDe = (p: Oferta) => {
  // O que o administrador guardou no painel manda; "" é «quadro branco».
  if (p.recorte !== undefined && p.recorte !== null) return p.recorte || null;
  const nome = (p.foto_grande || p.image_url || "").match(/\/teste\/produtos\/([a-z0-9-]+)\.webp/)?.[1];
  return nome && HA.has(nome) ? `/teste/recortes/${nome}.webp` : null;
};
