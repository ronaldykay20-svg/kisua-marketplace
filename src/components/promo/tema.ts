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
  // Os botões de ordenar e de categoria.
  ordem: { background: "linear-gradient(160deg,#6a2504,#3f1603)", borderColor: "#ff7a1a", color: "#fff" },
  activo: { background: "linear-gradient(150deg,#ff5f0d,#c81f00)", borderColor: "#ff9a4d", color: "#fff" },
  inactivo: { background: "linear-gradient(180deg,#fbf0e3,#f4e3cf)", borderColor: "#dcc5a8", color: "#3f1c05" },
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
  ordem: { background: "linear-gradient(160deg,#0b4a2a,#052a17)", borderColor: "#2a9d62", color: "#fff" },
  activo: { background: "linear-gradient(150deg,#1ba35a,#0b5a31)", borderColor: "#6fd3a0", color: "#fff" },
  inactivo: { background: "linear-gradient(180deg,#fbf0e3,#f4e3cf)", borderColor: "#dcc5a8", color: "#06351d" },
};

export type Tema = typeof VERMELHO;
