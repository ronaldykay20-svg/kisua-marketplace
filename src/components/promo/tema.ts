// As cores de cada página de ofertas: vermelho nas promoções, verde na entrega grátis.
export const VERMELHO = {
  heroi: "linear-gradient(135deg,#6d0010 0%,#c20a26 48%,#ff2e3f 100%)",
  barra: "linear-gradient(100deg,#b00018,#ec1b34)",
  faixa: "#4d000b",
  pagina: "#fff0f1",
  forte: "#d0021b",
  escuro: "#7a0010",
  borda: "#ffd0d4",
  suave: "#fff6f6",
  azulejos: ["#b00018", "#e0112b", "#7a0010", "#f0433a"],
};

export const VERDE_TEMA: typeof VERMELHO = {
  heroi: "linear-gradient(135deg,#06351d 0%,#0f6b3a 48%,#27a567 100%)",
  barra: "linear-gradient(100deg,#0b5a31,#158a4a)",
  faixa: "#052a17",
  pagina: "#eef8f2",
  forte: "#0f7a41",
  escuro: "#06351d",
  borda: "#c7e8d5",
  suave: "#f4fbf7",
  azulejos: ["#0b5a31", "#158a4a", "#06351d", "#2a9d62"],
};

export type Tema = typeof VERMELHO;
