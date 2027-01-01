// Tipos de produto que a pesquisa por foto sabe nomear. "re" reconhece o
// tipo pelo título do produto; "ml" são as classes do modelo de
// reconhecimento (ImageNet) que apontam para esse tipo.
export interface Tipo { id: string; nome: string; re: RegExp; ml: number[] }

export const TIPOS: Tipo[] = [
  { id: "sapatilha", nome: "Sapatilhas", re: /ténis/i, ml: [770] },
  { id: "chinelo", nome: "Chinelos", re: /chinel/i, ml: [502, 774] },
  { id: "sapato", nome: "Sapatos", re: /sapatos/i, ml: [514, 630] },
  { id: "smartwatch", nome: "Smartwatches", re: /smartwatch|pulseira (de actividade|inteligente)/i, ml: [531] },
  { id: "relogio", nome: "Relógios", re: /^relógio|cronógrafo/i, ml: [409, 426, 531, 635, 685, 826, 892] },
  { id: "telemovel", nome: "Telemóveis", re: /^iphone|galaxy/i, ml: [487, 528, 590, 605] },
  { id: "auriculares", nome: "Auriculares", re: /auricular|auscultad|headphones|airpods|headset|earpods/i, ml: [823] },
  { id: "coluna", nome: "Colunas", re: /^coluna/i, ml: [482, 632, 754] },
  { id: "consola", nome: "Consolas", re: /playstation 5|xbox series/i, ml: [] },
  { id: "comando", nome: "Comandos", re: /^comando/i, ml: [613, 761] },
  { id: "teclado", nome: "Teclados", re: /teclado/i, ml: [508, 810, 878] },
  { id: "rato", nome: "Ratos", re: /^rato/i, ml: [673] },
  { id: "computador", nome: "Portáteis e tablets", re: /^portátil (fino|15)|^tablet/i, ml: [527, 590, 620, 681] },
  { id: "ecra", nome: "TVs e projectores", re: /smart tv|monitor curvo|projector/i, ml: [548, 598, 664, 745, 782, 851] },
  { id: "camara", nome: "Câmaras", re: /câmara|gopro|drone/i, ml: [622, 732, 759, 872] },
  { id: "carregador", nome: "Carregadores e cabos", re: /carregador|^cabo|adaptador|power bank|extensão/i, ml: [464, 592, 600, 662, 844] },
  { id: "oculos", nome: "Óculos", re: /óculos/i, ml: [633, 836, 837] },
  { id: "mochila", nome: "Mochilas", re: /mochila/i, ml: [414] },
  { id: "mala", nome: "Malas e bolsas", re: /^bolsa|^mala|carteira/i, ml: [636, 728, 748, 893] },
  { id: "bone", nome: "Bonés", re: /^boné/i, ml: [433, 452, 515, 518, 793, 981] },
  { id: "perfume", nome: "Perfumes", re: /perfume/i, ml: [440, 711, 720, 907] },
  { id: "beleza", nome: "Beleza", re: /batom|sombras|creme|loção|toalhitas/i, ml: [551, 629, 631, 696, 838] },
  { id: "cabelo", nome: "Cuidado do cabelo", re: /secador|alisador|escova|máquina de (cortar|barbear)|depiladora/i, ml: [584, 585, 589] },
  { id: "aspirador", nome: "Aspiradores", re: /aspirador/i, ml: [882] },
  { id: "chaleira", nome: "Chaleiras", re: /chaleira/i, ml: [505, 550, 849] },
  { id: "airfryer", nome: "Air fryers", re: /air fryer/i, ml: [521, 859, 651, 766] },
  { id: "liquidificadora", nome: "Liquidificadoras", re: /liquidificadora/i, ml: [550, 505] },
  { id: "torradeira", nome: "Sanduicheiras e waffles", re: /sanduicheira|waffle/i, ml: [891, 859] },
  { id: "ventoinha", nome: "Ventoinhas", re: /ventoinha/i, ml: [545] },
  { id: "cozinha", nome: "Cozinha", re: /panela|garrafa|chávena|caixas herméticas/i, ml: [469, 504, 544, 567, 653, 659, 773, 898, 899, 901, 909, 968] },
  { id: "ferramenta", nome: "Ferramentas", re: /berbequim|alicate|chave|martelo|fita métrica|nível|medidor|ferramentas/i, ml: [473, 477, 491, 587, 677, 726, 740, 769, 784, 798] },
  { id: "camisa", nome: "T-shirts e camisas", re: /t-shirt|camisa|camisola|pólo/i, ml: [465, 610] },
  { id: "casaco", nome: "Casacos e hoodies", re: /casaco|hoodie|blazer|sobretudo|colete|fato de treino/i, ml: [474, 568, 617, 652, 735, 834, 841, 869, 911] },
  { id: "calcas", nome: "Calças e calções", re: /calças|calções|leggings/i, ml: [608, 697, 842] },
  { id: "vestido", nome: "Vestidos e saias", re: /vestido|saia/i, ml: [399, 400, 578, 601, 655, 689, 775] },
  { id: "interior", nome: "Roupa interior", re: /boxers|cuecas|meias/i, ml: [459, 529, 638, 639, 806] },
  { id: "joias", nome: "Pulseiras", re: /pulseira dourada/i, ml: [488, 490, 679] },
];

export const tipoDe = (titulo: string) => TIPOS.find((t) => t.re.test(titulo))?.id || "";
