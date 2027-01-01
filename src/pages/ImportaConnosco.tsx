import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ChevronLeft, ClipboardPaste, Copy, ExternalLink, Link2, Loader2, Minus, Plane, Plus, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Contas from "@/components/importa/Contas";
import Montra from "@/components/importa/Montra";
import { bd, calcular, ESTADOS, guardarFicheiro, kz, paraPedido, usd, useMontra, useTaxas, type Pedido, type ProdutoLido, type Taxas } from "@/components/importa/comum";

// «Importa Connosco»: o cliente escolhe na montra ou cola o link de um produto de fora, vê o preço
// todo em kwanzas e pede confirmação. Só paga depois de o Zangu confirmar preço e stock.

const display = { fontFamily: "'Space Grotesk', sans-serif" };
const GUARDADO = "zangu_importa_link";
const GUARDADO_MONTRA = "zangu_importa_p";
const campo = "w-full h-11 rounded-[5px] border border-[#E5DACB] bg-white px-3 text-[16px] text-[#14100c] outline-none focus:border-[#0053E2]";
const rotulo = "block text-[12.5px] font-bold text-[#2B1A10] mb-1";

const numero = (t: string) => {
  const n = Number(t.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const Encomendar = ({ produto, taxas, limpar, antesDeEntrar }: { produto: ProdutoLido; taxas: Taxas; limpar: () => void; antesDeEntrar?: () => void }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [, setParams] = useSearchParams();
  const [nome, setNome] = useState(produto.titulo);
  const [preco, setPreco] = useState(produto.preco_usd ? String(produto.preco_usd).replace(".", ",") : "");
  const [opcao, setOpcao] = useState("");
  const [detalhes, setDetalhes] = useState("");
  const [qtd, setQtd] = useState(1);
  const [telefone, setTelefone] = useState("");
  const [captura, setCaptura] = useState<File | null>(null);
  const [aEnviar, setAEnviar] = useState(false);

  useEffect(() => {
    if (!user) return;
    bd.from("profiles").select("phone").eq("id", user.id).maybeSingle().then(({ data }: any) => {
      if (data?.phone) setTelefone((t) => t || data.phone);
    });
  }, [user?.id]);

  const escolhida = produto.opcoes.find((o) => o.nome === opcao);
  const lido = produto.preco_usd != null;
  const precoUsd = escolhida ? escolhida.preco_usd : lido ? produto.preco_usd! : numero(preco);
  // Se a loja mostrou o envio para Angola, é esse; senão, a estimativa do Zangu.
  const envioUsd = taxas.frete_gratis ? 0 : Number(produto.envio_usd ?? taxas.envio_usd) * qtd;
  const v = calcular(taxas, precoUsd, qtd, envioUsd);

  const pedir = async () => {
    if (!user) {
      antesDeEntrar?.();
      return navigate("/auth");
    }
    if (nome.trim().length < 3) return void toast.error("Escreve o nome do produto.");
    if (!(precoUsd > 0)) return void toast.error("Escreve o preço em dólares.");
    if (produto.opcoes.length > 0 && !opcao) return void toast.error("Escolhe o tamanho ou a cor.");
    if (!lido && !captura) return void toast.error("Junta uma captura do ecrã com o preço.");
    if (telefone.replace(/\D/g, "").length < 9) return void toast.error("Escreve o teu número de telefone.");
    setAEnviar(true);
    try {
      const captura_path = captura ? await guardarFicheiro(user.id, "captura", captura) : null;
      const { error } = await bd.from("importa_pedidos").insert({
        link: produto.link, loja: produto.loja, titulo: nome.trim().slice(0, 300), imagem: produto.imagem,
        opcoes: [opcao, detalhes.trim()].filter(Boolean).join(" · ").slice(0, 300),
        quantidade: qtd, preco_usd: precoUsd, telefone: telefone.trim(), captura_path,
      });
      if (error) throw new Error(/10 pedidos/.test(error.message) ? error.message : "Não deu para enviar o pedido. Tenta de novo.");
      toast.success("Pedido enviado. Vais receber um aviso quando for confirmado.");
      qc.invalidateQueries({ queryKey: ["importa_meus"] });
      limpar();
      setParams({ aba: "pedidos" });
      window.scrollTo(0, 0);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAEnviar(false);
    }
  };

  return (
    <section className="rounded-[6px] border border-[#EFE7DC] bg-white p-3 md:p-5">
      <div className="flex gap-3">
        {produto.imagem
          ? <img src={produto.imagem} alt="" referrerPolicy="no-referrer" className="h-24 w-24 md:h-36 md:w-36 flex-shrink-0 rounded-[5px] bg-[#F6F2EC] object-contain" />
          : <span className="flex h-24 w-24 flex-shrink-0 items-center justify-center rounded-[5px] bg-[#F6F2EC]"><Link2 className="h-6 w-6 text-[#C9BBA8]" /></span>}
        <div className="min-w-0 flex-1">
          <a href={produto.link} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#0053E2] underline underline-offset-2">
            {produto.loja} <ExternalLink className="h-3 w-3" />
          </a>
          {produto.titulo && <p className="mt-0.5 text-[14.5px] font-semibold leading-snug text-[#14100c] line-clamp-4">{produto.titulo}</p>}
          {lido && <p className="mt-1 text-[13px] text-[#6b5b4d]">Preço na loja: <b className="text-[#14100c]">{usd(precoUsd)}</b></p>}
          {produto.disponivel === false && <p className="mt-1 text-[13px] font-bold text-[#B42318]">A loja diz que está esgotado.</p>}
        </div>
      </div>

      {produto.aviso && <p className="mt-3 rounded-[5px] bg-[#FFF8F1] border border-[#F6D3B5] px-3 py-2 text-[13px] leading-snug text-[#7a4a12]">{produto.aviso}</p>}

      <div className="mt-3 space-y-3">
        {!produto.titulo && (
          <label className="block"><span className={rotulo}>Nome do produto</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={300} placeholder="Ex.: Auriculares sem fios" className={campo} />
          </label>
        )}
        {!lido && (
          <label className="block"><span className={rotulo}>Preço na loja, em dólares (USD)</span>
            <input value={preco} onChange={(e) => setPreco(e.target.value.replace(/[^\d.,]/g, ""))} inputMode="decimal" placeholder="Ex.: 24,99" className={campo} />
          </label>
        )}
        {produto.opcoes.length > 0 && (
          <div>
            <span className={rotulo}>Escolhe a opção</span>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
              {produto.opcoes.map((o) => (
                <button key={o.nome} type="button" disabled={!o.disponivel} aria-pressed={opcao === o.nome} onClick={() => setOpcao(o.nome)}
                  className={`min-h-9 rounded-[5px] border px-3 text-[13px] font-semibold disabled:opacity-40 disabled:line-through ${opcao === o.nome ? "border-[#0053E2] bg-[#EAF2FF] text-[#0053E2]" : "border-[#E5DACB] text-[#2B1A10]"}`}>
                  {o.nome}
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="block"><span className={rotulo}>{produto.opcoes.length ? "Outros detalhes (se quiseres)" : "Tamanho, cor, modelo (se houver)"}</span>
          <input value={detalhes} onChange={(e) => setDetalhes(e.target.value)} maxLength={200} placeholder="Ex.: preto, tamanho 42" className={campo} />
        </label>
        <div className="flex items-end gap-3">
          <div>
            <span className={rotulo}>Quantidade</span>
            <div className="flex h-11 items-center rounded-[5px] border border-[#E5DACB]">
              <button type="button" aria-label="Menos um" onClick={() => setQtd((q) => Math.max(1, q - 1))} className="flex h-11 w-11 items-center justify-center"><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center text-[15px] font-bold tabular-nums">{qtd}</span>
              <button type="button" aria-label="Mais um" onClick={() => setQtd((q) => Math.min(20, q + 1))} className="flex h-11 w-11 items-center justify-center"><Plus className="h-4 w-4" /></button>
            </div>
          </div>
          <label className="block flex-1 min-w-0"><span className={rotulo}>O teu telefone</span>
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" maxLength={20} placeholder="9XX XXX XXX" className={campo} />
          </label>
        </div>
        <label className="flex cursor-pointer items-center gap-3 rounded-[5px] border border-dashed border-[#C9BBA8] px-3 py-3">
          <Camera className="h-5 w-5 flex-shrink-0 text-[#0053E2]" />
          <span className="min-w-0 flex-1 text-[13px] leading-snug text-[#2B1A10]">
            <b className="block truncate">{captura ? captura.name : "Captura do ecrã do produto"}</b>
            <span className="text-[#6b5b4d]">{lido ? "Opcional. Ajuda a mostrar a opção que queres." : "Obrigatória, para confirmarmos o preço."}</span>
          </span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => setCaptura(e.target.files?.[0] ?? null)} />
        </label>
      </div>

      {precoUsd > 0 && (
        <div className="mt-4">
          <Contas v={v} usdTexto={`${qtd} × ${usd(precoUsd)}`} comissaoPct={taxas.comissao_pct} alfandegaPct={taxas.alfandega_pct} rotuloTotal="Total estimado" />
        </div>
      )}
      <p className="mt-2 text-[12.5px] leading-snug text-[#6b5b4d]">É uma estimativa. Confirmamos o preço, o envio e se há stock, e só depois pagas.</p>
      <button onClick={pedir} disabled={aEnviar} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[5px] bg-[#0053E2] text-[15px] font-extrabold text-white active:scale-[0.99] disabled:opacity-60">
        {aEnviar && <Loader2 className="h-4 w-4 animate-spin" />} {user ? "Pedir confirmação" : "Entrar para pedir"}
      </button>
      <p className="mt-1.5 text-center text-[12px] text-[#6b5b4d]">Não pagas nada agora.</p>
    </section>
  );
};

const ColarLink = ({ taxas, produto, setProduto }: { taxas: Taxas; produto: ProdutoLido | null; setProduto: (p: ProdutoLido | null) => void }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [link, setLink] = useState(() => { try { return sessionStorage.getItem(GUARDADO) || ""; } catch { return ""; } });
  const [aProcurar, setAProcurar] = useState(false);

  const procurar = async (texto = link) => {
    if (!texto.trim()) return void toast.error("Cola primeiro o link do produto.");
    if (!user) {
      try { sessionStorage.setItem(GUARDADO, texto.trim()); } catch { /* sem memória do navegador */ }
      return navigate("/auth");
    }
    setAProcurar(true);
    setProduto(null);
    try {
      const { data, error } = await supabase.functions.invoke("consultar-link", { body: { link: texto.trim() } });
      if (error) {
        const corpo = await (error as any).context?.json?.().catch(() => null);
        throw new Error(corpo?.erro || "Não foi possível procurar. Tenta outra vez.");
      }
      setProduto(data.produto as ProdutoLido);
      try { sessionStorage.removeItem(GUARDADO); } catch { /* sem memória do navegador */ }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAProcurar(false);
    }
  };

  const colar = async () => {
    try {
      const t = (await navigator.clipboard.readText()).trim();
      if (!t) return void toast.error("Ainda não copiaste nenhum link.");
      setLink(t);
      procurar(t);
    } catch {
      toast.error("Não consegui ler. Toca na caixa e escolhe «Colar».");
    }
  };

  return (
    <div className="space-y-3">
      <form onSubmit={(e) => { e.preventDefault(); procurar(); }} className="rounded-[6px] border border-[#EFE7DC] bg-white p-3">
        <label htmlFor="ic-link" className={rotulo}>Link do produto</label>
        <div className="flex gap-2">
          <input id="ic-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link do AliExpress, Shein, Amazon…" autoCapitalize="none" autoCorrect="off" className={campo} />
          <button type="button" onClick={colar} aria-label="Colar o link copiado" className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[5px] border border-[#E5DACB]"><ClipboardPaste className="h-5 w-5" /></button>
        </div>
        <button type="submit" disabled={aProcurar} className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-[5px] bg-[#14100c] text-[14.5px] font-extrabold text-white disabled:opacity-60">
          {aProcurar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {aProcurar ? "A procurar…" : user ? "Ver quanto fica" : "Entrar para ver quanto fica"}
        </button>
      </form>

      {produto && <Encomendar key={produto.link} produto={produto} taxas={taxas} limpar={() => { setProduto(null); setLink(""); }} />}

    </div>
  );
};

const Passos = () => (
  <ol className="grid gap-2 md:grid-cols-3">
    {[
      [Copy, "Escolhe ou cola o link", "Da montra, ou do AliExpress, da Shein, da Amazon ou de outra loja."],
      [Search, "Vê quanto fica", "Aparece o total em kwanzas, parcela por parcela."],
      [Plane, "Nós compramos", "Confirmamos, pagas, compramos por ti e entregamos."],
    ].map(([Icone, t, s]: any, i) => (
      <li key={t} className="flex gap-3 rounded-[6px] border border-[#EFE7DC] bg-white p-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#EAF2FF]"><Icone className="h-5 w-5 text-[#0053E2]" /></span>
        <span className="text-[13px] leading-snug text-[#6b5b4d]"><b className="block text-[14px] text-[#14100c]">{i + 1}. {t}</b>{s}</span>
      </li>
    ))}
  </ol>
);

const NOMES_CONTA: Record<string, string> = { bank_transfer: "Transferência bancária", multicaixa: "Multicaixa", multicaixa_express: "Multicaixa Express", unitel_money: "Unitel Money" };

const Pagar = ({ p }: { p: Pedido }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [aEnviar, setAEnviar] = useState(false);
  const { data: contas = [] } = useQuery({
    queryKey: ["importa_contas"],
    queryFn: async () => {
      const { data } = await bd.from("payment_accounts").select("*").eq("is_active", true).order("sort_order");
      return (data || []) as any[];
    },
  });

  const enviar = async (f?: File) => {
    if (!f || !user) return;
    setAEnviar(true);
    try {
      const caminho = await guardarFicheiro(user.id, "comprovativo", f);
      const { error } = await bd.rpc("zg_importa_comprovativo", { p_id: p.id, p_path: caminho });
      if (error) throw new Error(error.message);
      toast.success("Comprovativo enviado.");
      qc.invalidateQueries({ queryKey: ["importa_meus"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAEnviar(false);
    }
  };

  return (
    <div className="mt-3 rounded-[5px] border border-[#CFE0FF] bg-[#F5F9FF] p-3">
      <p className="text-[13.5px] font-extrabold text-[#14100c]">Paga {kz(p.total_kz)} para uma destas contas</p>
      <ul className="mt-2 space-y-2">
        {contas.map((c) => (
          <li key={c.id} className="text-[12.5px] leading-snug text-[#2B1A10]">
            <b>{NOMES_CONTA[c.type] || c.type}{c.bank_name ? ` · ${c.bank_name}` : ""}</b>
            {c.account_holder && <span className="block">{c.account_holder}</span>}
            {c.iban && <span className="block break-all font-mono">{c.iban}</span>}
            {c.phone_number && <span className="block font-mono">{c.phone_number}</span>}
          </li>
        ))}
        {!contas.length && <li className="text-[12.5px] text-[#6b5b4d]">Vamos ligar-te para combinar o pagamento.</li>}
      </ul>
      <label className="mt-3 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[5px] bg-[#0053E2] text-[14px] font-extrabold text-white">
        {aEnviar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Enviar comprovativo
        <input type="file" accept="image/*,application/pdf" className="hidden" disabled={aEnviar} onChange={(e) => enviar(e.target.files?.[0])} />
      </label>
    </div>
  );
};

const MeusPedidos = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [aberto, setAberto] = useState("");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["importa_meus", user?.id],
    enabled: !!user,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await bd.from("importa_pedidos").select("*").eq("user_id", user!.id).order("criado_em", { ascending: false }).limit(50);
      if (error) throw error;
      return data as Pedido[];
    },
  });

  const cancelar = async (p: Pedido) => {
    if (!window.confirm(`Cancelar o pedido ${p.numero}?`)) return;
    const { error } = await bd.rpc("zg_importa_cancelar", { p_id: p.id });
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["importa_meus"] });
  };

  const caixa = "rounded-[6px] border border-[#EFE7DC] bg-white px-4 py-10 text-center text-[13.5px] text-[#6b5b4d]";
  if (!user) return <div className={caixa}>Entra na tua conta para veres os teus pedidos.<button onClick={() => navigate("/auth")} className="mx-auto mt-3 block h-10 rounded-[5px] bg-[#0053E2] px-5 font-bold text-white">Entrar</button></div>;
  if (isLoading) return <div className="h-32 animate-pulse rounded-[6px] bg-[#F1ECE5]" />;
  if (isError) return <div className={caixa}>Não consegui abrir os teus pedidos.<button onClick={() => refetch()} className="mx-auto mt-3 block font-bold text-[#0053E2] underline">Tentar de novo</button></div>;
  if (!data!.length) return <div className={caixa}>Ainda não tens pedidos. Cola um link para começar.</div>;

  return (
    <div className="space-y-3">
      {data!.map((p) => (
        <section key={p.id} className="rounded-[6px] border border-[#EFE7DC] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-[#7A6A5B]">{p.numero} · {new Date(p.criado_em).toLocaleDateString("pt-PT")}</span>
            <span className={`rounded-[5px] px-2 py-1 text-[11.5px] font-bold ${ESTADOS[p.estado].cor}`}>
              {p.estado === "confirmado" && p.comprovativo_path ? "A confirmar o pagamento" : ESTADOS[p.estado].nome}
            </span>
          </div>
          <div className="mt-2 flex gap-2.5">
            {p.imagem && <img src={p.imagem} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-16 w-16 flex-shrink-0 rounded-[5px] bg-[#F6F2EC] object-contain" />}
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold leading-snug text-[#14100c] line-clamp-2">{p.titulo}</p>
              <p className="text-[12px] text-[#7A6A5B]">{p.quantidade} × {usd(p.preco_usd)} · {p.loja}{p.opcoes ? ` · ${p.opcoes}` : ""}</p>
              <p className="mt-0.5 text-[15px] font-extrabold text-[#14100c]">{p.estado === "pedido" ? "Estimativa: " : ""}{kz(p.total_kz)}</p>
            </div>
          </div>
          {p.nota && <p className="mt-2 rounded-[5px] bg-[#FFF8F1] px-3 py-2 text-[12.5px] leading-snug text-[#7a4a12]"><b>Zangu:</b> {p.nota}</p>}
          <button onClick={() => setAberto(aberto === p.id ? "" : p.id)} aria-expanded={aberto === p.id} className="mt-2 text-[12.5px] font-bold text-[#0053E2] underline underline-offset-2">
            {aberto === p.id ? "Esconder as contas" : "Ver as contas"}
          </button>
          {aberto === p.id && (
            <div className="mt-2">
              <Contas v={{ produto: Number(p.produto_kz), envio: Number(p.envio_kz), alfandega: Number(p.alfandega_kz), comissao: Number(p.comissao_kz), entrega: Number(p.entrega_kz), total: Number(p.total_kz) }}
                usdTexto={`${p.quantidade} × ${usd(p.preco_usd)}`} comissaoPct={p.comissao_pct} alfandegaPct={p.alfandega_pct} rotuloTotal="Total" />
              <p className="text-[12px] text-[#7A6A5B]">Câmbio usado: 1 USD = {kz(p.cambio)}</p>
            </div>
          )}
          {p.estado === "confirmado" && !p.comprovativo_path && <Pagar p={p} />}
          {(p.estado === "pedido" || p.estado === "confirmado") && !p.comprovativo_path && (
            <button onClick={() => cancelar(p)} className="mt-2 block text-[12.5px] font-semibold text-[#B42318] underline underline-offset-2">Cancelar pedido</button>
          )}
        </section>
      ))}
    </div>
  );
};

const ImportaConnosco = () => {
  const [params, setParams] = useSearchParams();
  const pedidos = params.get("aba") === "pedidos";
  const idMontra = params.get("p");
  const { data: taxas, isLoading, isError, refetch } = useTaxas();
  const montra = useMontra();
  const [produto, setProduto] = useState<ProdutoLido | null>(null);
  const daMontra = !pedidos && idMontra ? montra.data?.find((m) => m.id === idMontra) : undefined;

  useEffect(() => { document.title = "Importa Connosco · Zangu"; }, []);

  // Quem teve de entrar na conta volta ao produto que estava a ver.
  useEffect(() => {
    try {
      const guardado = sessionStorage.getItem(GUARDADO_MONTRA);
      if (!guardado) return;
      sessionStorage.removeItem(GUARDADO_MONTRA);
      setParams({ p: guardado }, { replace: true });
    } catch { /* sem memória do navegador */ }
  }, []);

  const escolher = (id: string) => {
    setProduto(null);
    setParams({ p: id });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#FAF7F4] pb-10">
      <header className="text-white px-4 pt-5 pb-14 md:pt-8" style={{ background: "linear-gradient(120deg,#0a1f4d,#0053E2)" }}>
        <div className="mx-auto max-w-[820px]">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-white/80"><Plane className="h-4 w-4" /> Importa Connosco</p>
          <h1 className="mt-1 text-[26px] md:text-[34px] font-bold leading-[1.12] text-white" style={display}>Viste lá fora? Nós compramos por ti.</h1>
          {taxas && <p className="mt-2 inline-block rounded-[4px] bg-white/15 px-2.5 py-1 text-[13px] font-bold">Câmbio de hoje: 1 USD = {kz(taxas.cambio)}</p>}
        </div>
      </header>

      <div className="mx-auto -mt-10 max-w-[820px] px-3">
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-[6px] bg-white p-1 shadow-sm">
          {[[false, "Importar"], [true, "Os meus pedidos"]].map(([v, nome]) => (
            <button key={String(v)} aria-pressed={pedidos === v} onClick={() => setParams(v ? { aba: "pedidos" } : {})}
              className={`h-10 rounded-[5px] text-[14px] font-extrabold ${pedidos === v ? "bg-[#14100c] text-white" : "text-[#6b5b4d]"}`}>{nome as string}</button>
          ))}
        </div>

        {pedidos ? <MeusPedidos />
          : isLoading || (idMontra && montra.isLoading) ? <div className="h-32 animate-pulse rounded-[6px] bg-[#F1ECE5]" />
          : isError || !taxas ? <div className="rounded-[6px] bg-white p-6 text-center text-[13.5px]">Não consegui abrir. <button onClick={() => refetch()} className="font-bold text-[#0053E2] underline">Tentar de novo</button></div>
          : daMontra ? (
            <div className="space-y-2">
              <button onClick={() => setParams({})} className="flex items-center gap-1 text-[13.5px] font-bold text-[#0053E2]"><ChevronLeft className="h-4 w-4" /> Voltar à montra</button>
              <Encomendar key={daMontra.id} produto={paraPedido(daMontra)} taxas={taxas} limpar={() => setParams({})}
                antesDeEntrar={() => { try { sessionStorage.setItem(GUARDADO_MONTRA, daMontra.id); } catch { /* sem memória do navegador */ } }} />
            </div>
          ) : <ColarLink taxas={taxas} produto={produto} setProduto={setProduto} />}
      </div>

      {!pedidos && !daMontra && !produto && taxas && (
        <div className="mx-auto mt-5 max-w-[1180px] px-3">
          <Montra itens={montra.data ?? []} aCarregar={montra.isLoading} falhou={montra.isError} tentar={() => montra.refetch()} taxas={taxas} escolher={escolher} />
        </div>
      )}

      <div className="mx-auto mt-5 max-w-[820px] space-y-3 px-3">
        {!pedidos && !daMontra && !produto && <Passos />}
        <div className="space-y-1 text-[12px] leading-snug text-[#7A6A5B]">
          <p>O Zangu compra em teu nome. Não é parceiro nem representante das lojas de onde vêm os produtos.</p>
          {taxas?.nota && <p className="whitespace-pre-line">{taxas.nota}</p>}
        </div>
      </div>
    </div>
  );
};

export default ImportaConnosco;
