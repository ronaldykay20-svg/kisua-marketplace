import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ExternalLink, FileText, KeyRound, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import MontraAdmin from "./MontraAdmin";
import { bd, calcular, ESTADOS, kz, usd, useTaxas, type Estado, type Pedido, type Taxas } from "@/components/importa/comum";

// Painel do Adm para o «Importa Connosco»: confirmar pedidos, definir taxas e guardar a chave de consulta.

const campo = "w-full h-10 rounded-[5px] border border-[#E5DACB] bg-white px-2.5 text-[16px] text-[#14100c] outline-none focus:border-[#0053E2]";
const rotulo = "block text-[11.5px] font-bold text-[#7A6A5B] mb-1";
const botao = "flex h-10 items-center justify-center gap-1.5 rounded-[5px] px-3 text-[13px] font-extrabold disabled:opacity-60";
const caixa = "rounded-[6px] border border-[#EFE7DC] bg-white p-3";

const num = (t: string) => {
  const n = Number(String(t).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const abrirFicheiro = async (caminho: string) => {
  // A janela abre já no toque; no iPhone, abrir depois de esperar é bloqueado.
  const janela = window.open("", "_blank");
  const { data, error } = await supabase.storage.from("payment-proofs").createSignedUrl(caminho, 300);
  if (error || !data) {
    janela?.close();
    return void toast.error("Não consegui abrir o ficheiro.");
  }
  if (janela) janela.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
};

const GRUPOS: { nome: string; estados: Estado[] }[] = [
  { nome: "Confirmar", estados: ["pedido"] },
  { nome: "A pagar", estados: ["confirmado"] },
  { nome: "Em curso", estados: ["pago", "comprado", "enviado"] },
  { nome: "Fechados", estados: ["entregue", "recusado", "cancelado"] },
];

const SEGUINTE: Partial<Record<Estado, { para: Estado; texto: string }>> = {
  confirmado: { para: "pago", texto: "Marcar como pago" },
  pago: { para: "comprado", texto: "Já comprei" },
  comprado: { para: "enviado", texto: "Já foi enviado" },
  enviado: { para: "entregue", texto: "Foi entregue" },
};

const Cartao = ({ p, cliente, taxas }: { p: Pedido; cliente: string; taxas?: Taxas }) => {
  const qc = useQueryClient();
  const [preco, setPreco] = useState(String(p.preco_usd));
  const [cambio, setCambio] = useState(String(p.cambio));
  const [envio, setEnvio] = useState(String(p.envio_usd));
  const [entrega, setEntrega] = useState(String(p.entrega_kz));
  const [nota, setNota] = useState(p.nota);
  const [aGravar, setAGravar] = useState(false);
  const porConfirmar = p.estado === "pedido";
  const v = calcular({ cambio: num(cambio), comissao_pct: p.comissao_pct, alfandega_pct: p.alfandega_pct, entrega_kz: num(entrega) }, num(preco), p.quantidade, num(envio));
  const total = porConfirmar ? v.total : Number(p.total_kz);
  const seguinte = SEGUINTE[p.estado];

  const gravar = async (mudancas: Record<string, unknown>) => {
    setAGravar(true);
    const { error } = await bd.from("importa_pedidos").update(mudancas).eq("id", p.id).eq("estado", p.estado).select("id").single();
    setAGravar(false);
    if (error) toast.error("Não deu para guardar. O pedido pode ter mudado; vê de novo.");
    else toast.success("Guardado. O cliente recebe o aviso.");
    qc.invalidateQueries({ queryKey: ["importa_todos"] });
  };

  const confirmar = () => {
    if (!(num(preco) > 0) || !(num(cambio) > 0)) return void toast.error("Vê o preço e o câmbio.");
    gravar({ estado: "confirmado", preco_usd: num(preco), cambio: num(cambio), envio_usd: num(envio), entrega_kz: num(entrega), nota: nota.trim() });
  };
  const recusar = () => {
    if (!nota.trim()) return void toast.error("Escreve no recado porque recusas.");
    gravar({ estado: "recusado", nota: nota.trim() });
  };

  const telefone = p.telefone.replace(/\D/g, "");

  return (
    <section className={caixa}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] text-[#7A6A5B]">{p.numero} · {new Date(p.criado_em).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
        <span className={`rounded-[5px] px-2 py-1 text-[11px] font-bold ${ESTADOS[p.estado].cor}`}>{ESTADOS[p.estado].nome}</span>
      </div>
      <div className="mt-2 flex gap-2.5">
        {p.imagem && <img src={p.imagem} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-16 w-16 flex-shrink-0 rounded-[5px] bg-[#F6F2EC] object-contain" />}
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold leading-snug text-[#2B1A10]">{p.titulo}</p>
          {p.opcoes && <p className="text-[12.5px] font-bold text-[#B4530A]">{p.opcoes}</p>}
          <p className="text-[12px] text-[#7A6A5B]">Quantidade: <b className="text-[#2B1A10]">{p.quantidade}</b> · {p.loja}</p>
        </div>
      </div>
      <a href={`https://wa.me/${telefone.length === 9 ? "244" : ""}${telefone}`} target="_blank" rel="noreferrer noopener" className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#158A4A]">
        <MessageCircle className="h-3.5 w-3.5" /> {cliente || "Cliente"} · {p.telefone}
      </a>

      <p className={`mt-2 rounded-[5px] px-2.5 py-1.5 text-[12px] font-bold ${p.preco_lido ? "bg-[#EEF8F1] text-[#158A4A]" : "bg-[#FFF1E6] text-[#B4530A]"}`}>
        {p.preco_lido ? "Preço lido no site" : "Preço escrito pelo cliente: confirma na loja"} · {usd(p.preco_usd)}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <a href={p.link} target="_blank" rel="noreferrer noopener" className={`${botao} bg-[#F97316] text-white`}><ExternalLink className="h-3.5 w-3.5" /> Abrir na loja</a>
        {p.captura_path
          ? <button onClick={() => abrirFicheiro(p.captura_path!)} className={`${botao} border border-[#E5DACB]`}><Camera className="h-3.5 w-3.5" /> Ver captura</button>
          : <span className={`${botao} border border-[#E5DACB] text-gray-400`}>Sem captura</span>}
      </div>
      {p.comprovativo_path && (
        <button onClick={() => abrirFicheiro(p.comprovativo_path!)} className={`${botao} mt-2 w-full border border-[#0053E2] text-[#0053E2]`}><FileText className="h-3.5 w-3.5" /> Ver comprovativo</button>
      )}

      {porConfirmar && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label><span className={rotulo}>Preço de cada um (USD)</span><input value={preco} onChange={(e) => setPreco(e.target.value)} inputMode="decimal" className={campo} /></label>
            <label><span className={rotulo}>Câmbio (Kz por 1 USD)</span><input value={cambio} onChange={(e) => setCambio(e.target.value)} inputMode="decimal" className={campo} /></label>
            <label><span className={rotulo}>Envio total (USD)</span><input value={envio} onChange={(e) => setEnvio(e.target.value)} inputMode="decimal" className={campo} /></label>
            <label><span className={rotulo}>Entrega em casa (Kz)</span><input value={entrega} onChange={(e) => setEntrega(e.target.value)} inputMode="numeric" className={campo} /></label>
          </div>
          {taxas && num(cambio) !== Number(taxas.cambio) && (
            <button onClick={() => setCambio(String(taxas.cambio))} className="mt-1 text-[12px] font-bold text-[#0053E2] underline">Usar o câmbio de hoje: {taxas.cambio}</button>
          )}
        </>
      )}
      {(porConfirmar || p.estado === "confirmado") && (
        <label className="mt-2 block"><span className={rotulo}>Recado para o cliente</span>
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} disabled={!porConfirmar && p.estado !== "confirmado"} className={campo} />
        </label>
      )}

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-0.5 rounded-[5px] bg-[#FAF7F4] p-2.5 text-[12px] text-[#7A6A5B]">
        {[["Produto", porConfirmar ? v.produto : p.produto_kz], ["Envio", porConfirmar ? v.envio : p.envio_kz], ["Alfândega", porConfirmar ? v.alfandega : p.alfandega_kz], ["O teu serviço", porConfirmar ? v.comissao : p.comissao_kz], ["Entrega", porConfirmar ? v.entrega : p.entrega_kz]].map(([n, x]) => (
          <div key={n as string} className="flex justify-between gap-2"><dt>{n}</dt><dd className="font-semibold text-[#2B1A10]">{kz(Number(x))}</dd></div>
        ))}
        <div className="col-span-2 mt-1 flex justify-between gap-2 border-t border-[#E5DACB] pt-1 text-[14px] font-extrabold text-[#14100c]"><dt>Total do cliente</dt><dd>{kz(total)}</dd></div>
      </dl>

      {porConfirmar && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={confirmar} disabled={aGravar} className={`${botao} bg-[#158A4A] text-white`}>{aGravar && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Confirmar</button>
          <button onClick={recusar} disabled={aGravar} className={`${botao} border border-[#E5DACB] text-[#B42318]`}>Recusar</button>
        </div>
      )}
      {seguinte && (
        <div className={`mt-2 grid gap-2 ${p.estado === "confirmado" ? "grid-cols-2" : ""}`}>
          <button onClick={() => gravar({ estado: seguinte.para, ...(p.estado === "confirmado" ? { nota: nota.trim() } : {}) })} disabled={aGravar} className={`${botao} bg-[#0053E2] text-white`}>{seguinte.texto}</button>
          {p.estado === "confirmado" && <button onClick={recusar} disabled={aGravar} className={`${botao} border border-[#E5DACB] text-[#B42318]`}>Recusar</button>}
        </div>
      )}
    </section>
  );
};

const Pedidos = () => {
  const [grupo, setGrupo] = useState(0);
  const { data: taxas } = useTaxas();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["importa_todos"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await bd.from("importa_pedidos").select("*").order("criado_em", { ascending: false }).limit(200);
      if (error) throw error;
      const pedidos = data as Pedido[];
      const ids = [...new Set(pedidos.map((p) => p.user_id))];
      const { data: perfis } = ids.length ? await bd.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
      return { pedidos, nomes: new Map<string, string>((perfis || []).map((x: any) => [x.id, x.full_name])) };
    },
  });

  if (isLoading) return <div className="h-32 animate-pulse rounded-[6px] bg-[#F1ECE5]" />;
  if (isError) return <div className={`${caixa} text-center`}>Não consegui abrir os pedidos.<button onClick={() => refetch()} className={`${botao} mx-auto mt-2 border border-[#E5DACB]`}>Tentar de novo</button></div>;

  const lista = data!.pedidos.filter((p) => GRUPOS[grupo].estados.includes(p.estado));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1">
        {GRUPOS.map((g, i) => (
          <button key={g.nome} aria-pressed={grupo === i} onClick={() => setGrupo(i)}
            className={`h-11 rounded-[5px] border text-[12px] font-bold leading-tight ${grupo === i ? "border-[#0053E2] bg-[#EAF2FF] text-[#0053E2]" : "border-[#EFE7DC] bg-white text-[#7A6A5B]"}`}>
            {g.nome}<span className="block text-[11px]">{data!.pedidos.filter((p) => g.estados.includes(p.estado)).length}</span>
          </button>
        ))}
      </div>
      {!lista.length && <p className={`${caixa} py-10 text-center text-[13.5px] text-gray-500`}>Nada aqui.</p>}
      <div className="grid gap-3 lg:grid-cols-2 items-start">
        {lista.map((p) => <Cartao key={`${p.id}-${p.estado}`} p={p} cliente={data!.nomes.get(p.user_id) || ""} taxas={taxas} />)}
      </div>
    </div>
  );
};

const NUMEROS: [keyof Taxas, string][] = [
  ["cambio", "Câmbio (Kz por 1 USD)"],
  ["comissao_pct", "O teu serviço (%)"],
  ["envio_usd", "Envio por artigo (USD)"],
  ["alfandega_pct", "Alfândega (%)"],
  ["entrega_kz", "Entrega em casa (Kz)"],
  ["limite_mensal", "Consultas Amazon por mês"],
  ["limite_ali", "Consultas AliExpress por mês"],
  ["limite_dia", "Por cliente, por dia"],
];

interface Estados { tem_chave: boolean; tem_ali: boolean; usadas: number; usadas_ali: number }

const SERVICOS = [
  { id: "amazon", nome: "Consulta da Amazon", site: "www.canopyapi.co", tem: "tem_chave", usadas: "usadas", limite: "limite_mensal" },
  { id: "ali", nome: "Consulta do AliExpress", site: "www.omkar.cloud", tem: "tem_ali", usadas: "usadas_ali", limite: "limite_ali" },
] as const;

const Chave = ({ servico, ligada, usadas, limite, mudou }: { servico: (typeof SERVICOS)[number]; ligada: boolean; usadas?: number; limite?: number; mudou: () => void }) => {
  const [chave, setChave] = useState("");
  const guardar = async (valor: string) => {
    const { error } = await bd.rpc("zg_importa_guardar_chave", { p_chave: valor, p_servico: servico.id });
    if (error) return void toast.error("Não deu para guardar a chave.");
    setChave("");
    toast.success(valor ? "Chave guardada." : "Chave removida.");
    mudou();
  };
  return (
    <section className={caixa}>
      <h3 className="flex items-center gap-1.5 text-[15px] font-extrabold text-[#2B1A10]"><KeyRound className="h-4 w-4 text-[#B4530A]" /> {servico.nome}</h3>
      <p className={`mt-2 rounded-[5px] px-2.5 py-2 text-[13px] font-bold ${ligada ? "bg-[#EEF8F1] text-[#158A4A]" : "bg-[#FFF1E6] text-[#B4530A]"}`}>
        {ligada ? "Ligada" : "Desligada: o cliente escreve o preço à mão"}
      </p>
      <p className="mt-2 text-[13px] text-[#2B1A10]">Consultas este mês: <b>{usadas ?? "…"}</b> de {limite}</p>
      <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-[12.5px] leading-snug text-[#7A6A5B]">
        <li>Abre <a href={`https://${servico.site}`} target="_blank" rel="noreferrer noopener" className="font-bold text-[#0053E2] underline">{servico.site.replace("www.", "")}</a> e cria a tua conta.</li>
        <li>Copia a chave (API key).</li>
        <li>Cola aqui em baixo e guarda.</li>
      </ol>
      <input type="password" value={chave} onChange={(e) => setChave(e.target.value)} placeholder="Cola a chave aqui" autoComplete="off" className={`${campo} mt-2`} />
      <button onClick={() => guardar(chave.trim())} disabled={!chave.trim()} className={`${botao} mt-2 w-full bg-[#0053E2] text-white`}>Guardar chave</button>
      {ligada && <button onClick={() => window.confirm(`Desligar a ${servico.nome.toLowerCase()}?`) && guardar("")} className="mt-2 text-[12.5px] font-semibold text-[#B42318] underline">Remover a chave</button>}
    </section>
  );
};

const Definicoes = () => {
  const qc = useQueryClient();
  const { data: taxas } = useTaxas();
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [gratis, setGratis] = useState(false);
  const [aGravar, setAGravar] = useState(false);
  const { data: estado, refetch } = useQuery({
    queryKey: ["importa_estado"],
    queryFn: async () => {
      const { data, error } = await bd.rpc("zg_importa_estado");
      if (error) throw error;
      return data as Estados;
    },
  });

  useEffect(() => {
    if (!taxas || form) return;
    setForm({ ...Object.fromEntries(NUMEROS.map(([k]) => [k, String(taxas[k])])), nota: taxas.nota });
    setGratis(taxas.frete_gratis);
  }, [taxas]);

  const guardar = async () => {
    if (!form) return;
    if (!(num(form.cambio) > 0)) return void toast.error("O câmbio tem de ser maior que zero.");
    setAGravar(true);
    const { error } = await bd.from("importa_config").update({
      ...Object.fromEntries(NUMEROS.map(([k]) => [k, k.startsWith("limite") ? Math.round(num(form[k])) : num(form[k])])),
      nota: form.nota.trim(), frete_gratis: gratis, actualizado_em: new Date().toISOString(),
    }).eq("id", 1).select("id").single();
    setAGravar(false);
    if (error) return void toast.error("Não deu para guardar. Vê os valores.");
    toast.success("Taxas guardadas.");
    qc.invalidateQueries({ queryKey: ["importa_taxas"] });
  };

  if (!form) return <div className="h-32 animate-pulse rounded-[6px] bg-[#F1ECE5]" />;

  return (
    <div className="grid gap-3 lg:grid-cols-2 items-start">
      <section className={caixa}>
        <h3 className="text-[15px] font-extrabold text-[#2B1A10]">Taxas</h3>
        <p className="mb-2 text-[12px] text-[#7A6A5B]">Valem para os pedidos novos. Os que já existem ficam como estavam.</p>
        <div className="grid grid-cols-2 gap-2">
          {NUMEROS.map(([k, nome]) => (
            <label key={k}><span className={rotulo}>{nome}</span>
              <input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} inputMode="decimal" className={campo} />
            </label>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2.5 text-[13.5px] font-bold text-[#2B1A10]">
          <input type="checkbox" checked={gratis} onChange={(e) => setGratis(e.target.checked)} className="h-5 w-5 accent-[#158A4A]" />
          Frete grátis (o envio até Angola sai por tua conta)
        </label>
        <label className="mt-2 block"><span className={rotulo}>Regras para o cliente (ex.: o que fazes se esgotar)</span>
          <textarea value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} rows={3} maxLength={600} className={`${campo} h-auto py-2`} />
        </label>
        <button onClick={guardar} disabled={aGravar} className={`${botao} mt-3 w-full bg-[#158A4A] text-white`}>{aGravar && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Guardar taxas</button>
      </section>

      <div className="space-y-3">
        {SERVICOS.map((x) => (
          <Chave key={x.id} servico={x} ligada={!!estado?.[x.tem]} usadas={estado?.[x.usadas]} limite={taxas?.[x.limite]} mudou={refetch} />
        ))}
        <p className="text-[12px] leading-snug text-[#7A6A5B]">As chaves ficam guardadas no servidor. Ninguém as consegue ler pela aplicação, nem tu.</p>
      </div>
    </div>
  );
};

const ImportaAdmin = () => {
  const [sub, setSub] = useState<"pedidos" | "montra" | "taxas">("pedidos");
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1 rounded-[6px] bg-[#F1ECE5] p-1">
        {([["pedidos", "Pedidos"], ["montra", "Montra"], ["taxas", "Taxas e chave"]] as const).map(([v, nome]) => (
          <button key={v} aria-pressed={sub === v} onClick={() => setSub(v)}
            className={`h-9 rounded-[5px] text-[13px] font-bold ${sub === v ? "bg-white text-[#2B1A10] shadow" : "text-[#8a6a4a]"}`}>{nome}</button>
        ))}
      </div>
      {sub === "pedidos" ? <Pedidos /> : sub === "montra" ? <MontraAdmin /> : <Definicoes />}
    </div>
  );
};

export default ImportaAdmin;
