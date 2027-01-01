// Adivinha a categoria do Zangu pelo nome do produto e pelo tipo que a loja lhe dá.
// A ordem conta: "cabo para iPhone" é um cabo, não um telemóvel.

const REGRAS: [string, RegExp][] = [
  ["relogios-infantis", /\brelogios? (infantil|infantis|de crianca)|\bkids? watch/],
  ["acessorios-telemovel", /\b(peliculas?|phone case|screen protector|power ?bank|selfie)\b|\b(capas?|capinhas?|case|suporte)\b.*\b(telemovel|iphone|smartphone|phone|samsung|galaxy|redmi|tecno|infinix)\b|\b(iphone|galaxy|redmi)\b.*\b(case|cover|capa)\b/],
  ["carregadores-cabos", /\b(carregador(es)?|chargers?|cabos?|cables?|adaptador(es)?|tomada usb)\b/],
  ["smartwatches", /\b(smart ?watch(es)?|apple watch|galaxy watch|pulseira inteligente|smart ?band)\b/],
  ["audio", /\b(auricular(es)?|auscultador(es)?|headphones?|headset|earbuds?|earphones?|airpods|fones?|colunas?|speakers?|soundbar|microfones?)\b/],
  ["camaras-drones", /\b(camaras?|cameras?|drones?|gopro|cctv|webcam|videovigilancia)\b/],
  ["gaming", /\b(playstation|ps[45]|xbox|nintendo|gaming|gamer|joystick|consola)\b/],
  ["tv-projeccao", /\b(televisor(es)?|televisao|smart ?tv|tv|projector|projetor)\b/],
  ["computadores", /^portatil\b|\b(computador(es)?|laptop|notebook|desktop|tablet|ipad|macbook|monitor(es)?|teclado|keyboard|rato|mouse|impressora|printer|toner|tinteiros?|ssd|disco (externo|duro)|pen ?drive|memoria ram)\b/],
  ["rede-energia", /\b(router|modem|wi-?fi|access point|repetidor|nobreak|ups|gerador(es)?|inversor|paine(l|is) solar(es)?|estabilizador|extensao electrica)\b/],
  ["malas-acessorios", /\b(pastas?|bolsas?|mochilas?|carteiras?|malas?)\b.*\btelemove(l|is)\b/],
  ["telemoveis", /\b(telemove(l|is)|smartphones?|iphone|celular|redmi|infinix|(galaxy|samsung) [asmz] ?\d\d|tecno (spark|camon|pova|pop))\b/],
  ["electrodomesticos", /\b(frigorifico|geleira|arca|congelador|fogao|forno|maquina de (lavar|secar|cafe)|micro-?ondas|ar condicionado|climatizador|ventilador|ventoinha|ferro de (engomar|passar)|aspirador|liquidificador|torradeira|chaleira|air ?fryer|fritadeira|batedeira|esquentador|termoacumulador|bebedouro|exaustor)\b/],
  ["cozinha", /\b(panelas?|frigideiras?|tachos?|talher(es)?|faqueiro|pratos?|copos?|canecas?|chavenas?|utensilios?|loica|louca|tabua de cortar)\b/],
  ["casa", /\b(sofa|camas?|colchao|cadeiras?|mesas?|armario|estante|roupeiro|almofada|lencol|lencois|edredao|cobertor|toalhas?|cortinas?|tapete|candeeiro|lampadas?|decoracao|espelho|mobilia)\b/],
  ["ferramentas", /\b(berbequim|furadeira|(a)?parafusadora|martelo|chave de (fendas|boca|rodas)|serra|alicate|rebarbadora|ferramentas?|compressor|soldadura|escada|cimento|tintas?|torneira)\b/],
  ["beleza-higiene", /\b(perfumes?|fragrancia|eau de|cremes?|locao|champo|shampoo|sabonete|maquilhagem|batom|desodorizante|hidratante|gel de banho|verniz)\b/],
  ["cuidado-pessoal", /\b(secador de cabelo|maquina de cortar cabelo|aparador|barbeador|escova (electrica|eletrica|alisadora)|prancha|depilador|massajador)\b/],
  ["relogios", /\b(relogios?|watch(es)?)\b/],
  ["calcado", /\b(sapatos?|sapatilhas?|tenis|sandalias?|chinelos?|botas?|sneakers?|shoes?|runners?|loafers?|calcado|slippers?)\b/],
  ["malas-acessorios", /\b(pastas?(?! (de dentes|dentifrica|dental|termica|de amendoim))|malas?|mochilas?|backpack|carteiras?|bolsas?|bags?|cintos?|oculos|bones?|chapeus?|cachecol|gravata)\b/],
  ["roupa-interior", /\b(cuecas?|meias?|soutien|sutia|boxers?|underwear|socks?|lingerie|pijamas?)\b/],
  ["vestidos-saias", /\b(vestidos?|saias?|dress(es)?|skirts?)\b/],
  ["calcas-calcoes", /\b(calcas?|calcao|calcoes|jeans|shorts?|pants|leggings?|bermudas?)\b/],
  ["casacos-hoodies", /\b(casacos?|hoodies?|sweat(shirt)?s?|jaqueta|blazer|jackets?|colete|sweater|pullover|moletom)\b/],
  ["t-shirts-camisas", /\b(t-?shirts?|camisolas?|camisas?|polos?|tees?|blusas?|shirts?)\b/],
];

const limpar = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Devolve o slug da categoria, ou nulo quando não dá para saber. */
export const adivinharCategoria = (titulo: string, tipoNaLoja = ""): string | null => {
  for (const texto of [limpar(titulo), limpar(tipoNaLoja)]) {
    if (!texto) continue;
    const regra = REGRAS.find(([, re]) => re.test(texto));
    if (regra) return regra[0];
  }
  return null;
};
