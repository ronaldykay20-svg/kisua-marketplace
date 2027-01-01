// Contas por número de telemóvel. Por agora só no site de teste e sem código por SMS:
// o Supabase recebe um email interno feito a partir do número.

export const NO_TESTE = window.location.hostname === "teste.zangushopping.com";

const DOMINIO = "@tel.zangushopping.com";

export const emailDoTelefone = (numero: string) => `244${numero}${DOMINIO}`;

export const eContaTelefone = (email?: string | null) => !!email?.endsWith(DOMINIO);

/** O que mostrar à pessoa: o número, em vez do email interno. */
export const contacto = (email?: string | null) => {
  if (!email) return "";
  if (!eContaTelefone(email)) return email;
  return "+244 " + email.slice(3, 12).replace(/(\d{3})(?=\d)/g, "$1 ");
};

/** Aceita "923 000 000" ou "+244 923000000" e devolve os 9 dígitos. */
export const soNumero = (texto: string) => {
  let d = texto.replace(/\D/g, "");
  if (d.startsWith("00244")) d = d.slice(5);
  else if (d.startsWith("244")) d = d.slice(3);
  return d.slice(0, 9);
};
