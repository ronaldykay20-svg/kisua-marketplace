// Só no projecto de teste. Lê lojas em segundo plano, uma fatia de cada vez, e avisa no fim.
// Chamada pelo painel (administrador) ou, com o segredo interno, pelo despertador.
import { cors } from "../importar-redicom/ler.ts";
import { lerEGuardar } from "./guardar.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

// deno-lint-ignore no-explicit-any
export const servico = (db: any, BASE: string) => {
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

const FATIA = 45_000; // cada fatia deixa de pedir páginas depois disto
const daqui = (ms: number) => new Date(Date.now() + ms).toISOString();
const agora = () => daqui(0);

// deno-lint-ignore no-explicit-any
type Leitura = any;

const mudar = async (id: string, dados: Record<string, unknown>) => {
  const { error } = await db.from("importacoes").update({ ...dados, actualizada_em: agora() }).eq("id", id);
  if (error) console.error(error);
};

/** Fecha a leitura e deixa o aviso no sino. Se alguém a parou entretanto, não avisa. */
const fechar = async (id: string, estado: "terminada" | "falhou", nota: string | null) => {
  const { data: l } = await db.from("importacoes")
    .update({ estado, nota, ocupado_ate: null, terminada_em: agora(), actualizada_em: agora() })
    .eq("id", id).eq("estado", "a_ler").select("*").maybeSingle();
  if (!l) return;
  const { data: loja } = l.loja_id
    ? await db.from("lojas_importadas").select("nome, publicada").eq("id", l.loja_id).maybeSingle()
    : { data: null };
  const nome = loja?.nome ?? l.nome;
  const passo = loja?.publicada ? "Aplicar no site" : "Publicar loja";
  const { error } = await db.from("notifications").insert({
    user_id: l.criada_por,
    type: "importacao",
    link_url: "/admin?aba=importar_lojas",
    title: estado === "terminada" ? `Leitura terminada: ${nome}` : `A leitura parou: ${nome}`,
    message: estado === "terminada"
      ? `${l.lidos} produtos lidos, ${l.novos} novos, ${l.precos} com outro preço${l.desaparecidos ? `, ${l.desaparecidos} não apareceram e ficam escondidos` : ""}. Abre Importar lojas e toca em «${passo}».`
      : nota ?? "Não foi possível ler a loja.",
  });
  if (error) console.error(error);
};

const outraFatia = (segredo: string) =>
  fetch(`${BASE}/functions/v1/importar-fundo`, { method: "POST", headers: { "x-segredo": segredo, "Content-Type": "application/json" }, body: "{}" })
    .then((r) => r.body?.cancel()).catch((e) => console.error(e));

const trabalhar = async (segredo: string) => {
  const { data, error } = await db.rpc("zg_pegar_leitura");
  if (error) throw error;
  const l: Leitura = data?.[0];
  if (!l) return;
  if (l.falhas > 4) return fechar(l.id, "falhou", "A leitura falhou várias vezes seguidas. O que já foi lido ficou guardado.");

  try {
    const [{ data: loja }, { data: categorias }, { data: municipios }] = await Promise.all([
      l.loja_id ? db.from("lojas_importadas").select("*").eq("id", l.loja_id).maybeSingle() : Promise.resolve({ data: null }),
      db.from("categories").select("id, slug").eq("is_active", true),
      db.from("municipalities").select("id, name"),
    ]);
    const p = l.pedido ?? {};
    const seguinte = l.fatias > 0;
    // Já tinha chegado ao fim e foi interrompida antes de avisar.
    if (seguinte && loja && !loja.retoma) return fechar(l.id, "terminada", null);
    // Páginas inteiras (Redicom e leitor geral) gastam mais: menos pedidos por fatia.
    const pesado = !loja || loja.plataforma === "redicom" || loja.plataforma === "mapa";
    const maximo = l.falhas > 1 ? 1 : pesado ? 2 : 4;
    const prazo = Date.now() + FATIA;
    let pedidos = 0;

    const r = await lerEGuardar(db, {
      loja: loja ?? undefined,
      links: p.links,
      margem: p.margem,
      linhas: seguinte ? undefined : p.linhas,
      plataforma: seguinte ? undefined : p.plataforma,
      filtro: seguinte ? undefined : p.filtro,
      continuar: seguinte || !!p.continuar,
      categorias: categorias ?? [],
      municipios: municipios ?? [],
      parar: async () => {
        if (++pedidos >= maximo || Date.now() > prazo) return true;
        const { data: e } = await db.from("importacoes").select("estado").eq("id", l.id).maybeSingle();
        return e?.estado !== "a_ler";
      },
      progresso: (n) => mudar(l.id, { lidos: l.lidos + n }),
      naLoja: async (id) => {
        if (l.loja_id) return;
        await mudar(l.id, { loja_id: id });
        l.loja_id = id;
      },
    });

    await mudar(l.id, {
      // No fim contam-se os produtos diferentes (há categorias que se repetem).
      lidos: r.unicos ?? l.lidos + r.lidos, novos: l.novos + r.novos, precos: l.precos + r.precos,
      desaparecidos: l.desaparecidos + r.desaparecidos, ignorados: l.ignorados + r.ignorados,
      total: r.total ?? l.total, fatias: l.fatias + 1,
    });

    if (r.porContinuar) {
      if (r.erro) {
        // O site falhou a meio: espera um pouco e volta a tentar de onde ficou.
        if (l.falhas >= 4) return fechar(l.id, "falhou", `${r.erro} O que já foi lido ficou guardado.`);
        // Se ainda andou, as falhas voltam a contar do zero.
        return mudar(l.id, { nota: r.erro, falhas: r.lidos ? 0 : l.falhas, ocupado_ate: daqui(60_000) });
      }
      await mudar(l.id, { falhas: 0, nota: null, ocupado_ate: null });
      return outraFatia(segredo);
    }
    const nota = [
      r.emDuvida ? `${r.emDuvida} produtos não apareceram desta vez; não escondi nenhum.` : "",
      r.semSeparadores ? "Não consegui ler os separadores." : "",
      r.completo ? "" : "Não cheguei ao fim do catálogo.",
    ].filter(Boolean).join(" ");
    await fechar(l.id, "terminada", nota || null);
  } catch (e) {
    console.error(e);
    const nota = (e as Error)?.message || "Não foi possível ler a loja.";
    // Um link novo que o leitor não percebe não melhora por repetir.
    if ((!l.loja_id && !l.fatias) || l.falhas >= 4) return fechar(l.id, "falhou", nota);
    await mudar(l.id, { nota, ocupado_ate: daqui(60_000 * l.falhas) });
  }
};

const eAdmin = async (req: Request) => {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return false;
  const { data } = await db.auth.getUser(token);
  if (!data.user) return false;
  const { data: cargo } = await db.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
  return !!cargo;
};

const atender = async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ erro: "Pedido não aceite." }, 405);
  const { data: s } = await db.from("importacao_segredo").select("valor").single();
  if (!s) return responder({ erro: "Falta a configuração." }, 500);
  if (req.headers.get("x-segredo") !== s.valor && !(await eAdmin(req))) return responder({ erro: "Só o administrador pode importar lojas." }, 403);
  EdgeRuntime.waitUntil(trabalhar(s.valor).catch((e) => console.error(e)));
  return responder({ ok: true }, 202);
};
  return atender;
};
