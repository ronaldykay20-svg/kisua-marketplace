// SÓ PARA A BASE DE DADOS DE TESTE. Contas por número de telemóvel:
// pede um código por SMS, cria a conta com o código e repõe a palavra-passe com o código.
// "comprar" é a entrada rápida: só nome, número e código, sem palavra-passe.
//
// O SMS sai pela Ombala (useombala.ao) quando existirem os segredos OMBALA_TOKEN e OMBALA_SENDER.
// Os números 900 XXX XXX são de ensaio: não há SMS, o código aparece no ecrã.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGEM = "https://teste.zangushopping.com";
const cors = {
  "Access-Control-Allow-Origin": ORIGEM,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const recusar = (erro: string, status = 400) => responder(status, { erro });

const url = Deno.env.get("SUPABASE_URL") ?? "";
const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(url, chave, { auth: { persistSession: false } });

const emailDe = (telefone: string) => `244${telefone}@tel.zangushopping.com`;
const deEnsaio = (telefone: string) => telefone.startsWith("900");

async function resumo(texto: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${chave}|${texto}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function conta(telefone: string): Promise<{ id: string; confirmada: boolean } | null> {
  const { data, error } = await admin.rpc("conta_por_email", { p_email: emailDe(telefone) });
  if (error) throw error;
  return data?.[0] ?? null;
}

async function enviarSms(telefone: string, texto: string): Promise<"enviado" | "sem-servico" | "falhou"> {
  const token = Deno.env.get("OMBALA_TOKEN");
  const remetente = Deno.env.get("OMBALA_SENDER");
  if (!token || !remetente) return "sem-servico";
  const r = await fetch("https://api.useombala.ao/v1/messages", {
    method: "POST",
    headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: remetente, to: telefone, message: texto }),
  });
  if (r.ok) return "enviado";
  console.error("ombala", r.status, (await r.text()).slice(0, 300));
  return "falhou";
}

type Finalidade = "registo" | "reposicao" | "compra";

async function pedirCodigo(telefone: string, finalidade: Finalidade) {
  const existe = await conta(telefone);
  if (finalidade === "registo" && existe?.confirmada) return recusar("Este número já tem conta. Carrega em Entrar.", 409);
  if (finalidade === "reposicao" && !existe) return recusar("Não há conta com este número.", 404);
  if (!deEnsaio(telefone) && !(Deno.env.get("OMBALA_TOKEN") && Deno.env.get("OMBALA_SENDER"))) {
    return recusar("O envio de SMS ainda não está ligado. Para experimentar usa o número 900 000 001.", 503);
  }

  // Travões: 1 pedido por minuto e 5 por hora em cada número, 40 por hora no total.
  const { data: envio, error: erroEnvio } = await admin.from("envios_telefone").insert({ telefone }).select("id").single();
  if (erroEnvio) throw erroEnvio;
  const desde = (segundos: number) => new Date(Date.now() - segundos * 1000).toISOString();
  const contar = async (segundos: number, numero?: string) => {
    let q = admin.from("envios_telefone").select("id", { count: "exact", head: true }).gte("criado_em", desde(segundos));
    if (numero) q = q.eq("telefone", numero);
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
  };
  let travao = "";
  if ((await contar(60, telefone)) > 1) travao = "Espera um minuto antes de pedir outro código.";
  else if ((await contar(3600, telefone)) > 5) travao = "Pediste muitos códigos. Tenta daqui a uma hora.";
  else if ((await contar(3600)) > 40) travao = "Muitos pedidos neste momento. Tenta mais tarde.";
  if (travao) {
    await admin.from("envios_telefone").delete().eq("id", envio.id);
    return recusar(travao, 429);
  }

  const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  const { error } = await admin.from("codigos_telefone").upsert({
    telefone,
    finalidade,
    codigo_hash: await resumo(`${telefone}|${finalidade}|${codigo}`),
    expira_em: new Date(Date.now() + 10 * 60_000).toISOString(),
    tentativas: 0,
  });
  if (error) throw error;

  if (deEnsaio(telefone)) return responder(200, { ok: true, ensaio: codigo });
  const estado = await enviarSms(telefone, `Zangu: o teu codigo e ${codigo}. Vale 10 minutos. Nao o digas a ninguem.`);
  if (estado !== "enviado") return recusar("Não foi possível enviar o SMS. Tenta outra vez daqui a pouco.", 502);
  return responder(200, { ok: true });
}

/** Depois do código certo: cria a conta se não existir e devolve a chave de entrada. */
async function entrarParaComprar(telefone: string, nome: string) {
  const email = emailDe(telefone);
  const numero = `+244${telefone}`;
  const existe = await conta(telefone);
  const meta = { full_name: nome, phone: numero };
  if (!existe) {
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: meta });
    if (error) throw error;
    await admin.from("profiles").update({ phone: numero, full_name: nome }).eq("id", data.user.id);
  } else if (!existe.confirmada) {
    const { error } = await admin.auth.admin.updateUserById(existe.id, { email_confirm: true, user_metadata: meta });
    if (error) throw error;
    await admin.from("profiles").update({ phone: numero, full_name: nome }).eq("id", existe.id);
  }
  // Não se envia email nenhum: só se pede a chave de uso único que abre a sessão
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  return responder(200, { ok: true, chave: data.properties.hashed_token });
}

/** Devolve a resposta de erro, ou null se o código estiver certo (e gasta-o). */
async function gastarCodigo(telefone: string, finalidade: string, codigo: string) {
  const filtro = { telefone, finalidade };
  const { data: linha, error } = await admin.from("codigos_telefone").select("*").match(filtro).maybeSingle();
  if (error) throw error;
  if (!linha || new Date(linha.expira_em).getTime() < Date.now()) return recusar("O código já não é válido. Pede outro.");
  if (linha.tentativas >= 5) return recusar("Demasiadas tentativas. Pede outro código.", 429);
  const { data: marcada } = await admin.from("codigos_telefone").update({ tentativas: linha.tentativas + 1 })
    .match({ ...filtro, tentativas: linha.tentativas }).select("telefone");
  if (!marcada?.length) return recusar("Tenta outra vez.", 409);
  if (linha.codigo_hash !== (await resumo(`${telefone}|${finalidade}|${codigo}`))) return recusar("Código errado.");
  await admin.from("codigos_telefone").delete().match(filtro);
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!url.includes("yezgexdtbfbriytqujsr")) return recusar("Disponível só no site de teste.", 403);
  if (req.method !== "POST" || req.headers.get("origin") !== ORIGEM) return recusar("Pedido não aceite.", 403);

  try {
    const dados = await req.json().catch(() => null);
    const accao = String(dados?.accao ?? "");
    const telefone = String(dados?.telefone ?? "");
    if (!/^9\d{8}$/.test(telefone)) return recusar("Número inválido.");

    if (accao === "codigo") {
      const finalidade = String(dados?.finalidade ?? "");
      return await pedirCodigo(telefone, finalidade === "reposicao" || finalidade === "compra" ? finalidade : "registo");
    }

    if (accao === "comprar") {
      const nomeDado = String(dados?.nome ?? "").trim().slice(0, 80);
      const codigoDado = String(dados?.codigo ?? "");
      if (nomeDado.length < 2) return recusar("Escreve o teu nome.");
      if (!/^\d{6}$/.test(codigoDado)) return recusar("O código tem 6 algarismos.");
      const falha = await gastarCodigo(telefone, "compra", codigoDado);
      return falha ?? (await entrarParaComprar(telefone, nomeDado));
    }

    if (accao !== "registar" && accao !== "repor") return recusar("Pedido não aceite.");
    const senha = String(dados?.senha ?? "");
    const codigo = String(dados?.codigo ?? "");
    const nome = String(dados?.nome ?? "").trim().slice(0, 80);
    if (senha.length < 6 || senha.length > 72) return recusar("A palavra-passe deve ter entre 6 e 72 caracteres.");
    if (accao === "registar" && nome.length < 2) return recusar("Escreve o teu nome.");
    if (!/^\d{6}$/.test(codigo)) return recusar("O código tem 6 algarismos.");

    const errado = await gastarCodigo(telefone, accao === "registar" ? "registo" : "reposicao", codigo);
    if (errado) return errado;
    const existe = await conta(telefone);

    if (accao === "repor") {
      if (!existe) return recusar("Não há conta com este número.", 404);
      const { error } = await admin.auth.admin.updateUserById(existe.id, { password: senha, email_confirm: true });
      if (error) throw error;
      return responder(200, { ok: true });
    }

    if (existe?.confirmada) return recusar("Este número já tem conta. Carrega em Entrar.", 409);
    const numero = `+244${telefone}`;
    const dadosConta = { password: senha, email_confirm: true, user_metadata: { full_name: nome, phone: numero } };
    let id = existe?.id;
    if (id) {
      const { error } = await admin.auth.admin.updateUserById(id, dadosConta);
      if (error) throw error;
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email: emailDe(telefone), ...dadosConta });
      if (error) throw error;
      id = data.user.id;
    }
    await admin.from("profiles").update({ phone: numero, full_name: nome }).eq("id", id);
    return responder(200, { ok: true });
  } catch (erro) {
    console.error(erro);
    return recusar("Algo correu mal. Tenta outra vez.", 500);
  }
});
