import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { convertToWebP, getFileExtension } from "@/lib/imageToWebp";
import { bd, calcular, kz, LOJAS, usd, useMontra, useTaxas, type ProdutoLido, type ProdutoMontra } from "@/components/importa/comum";

// O Adm põe aqui os produtos do AliExpress, da Shein e de outras lojas que os clientes podem importar.

const campo = "w-full h-10 rounded-[5px] border border-[#E5DACB] bg-white px-2.5 text-[16px] text-[#14100c] outline-none focus:border-[#0053E2]";
const rotulo = "block text-[11.5px] font-bold text-[#7A6A5B] mb-1";
const botao = "flex h-10 items-center justify-center gap-1.5 rounded-[5px] px-3 text-[13px] font-extrabold disabled:opacity-60";
const caixa = "rounded-[6px] border border-[#EFE7DC] bg-white p-3";

const VAZIO = { link: "", loja: "AliExpress" as ProdutoMontra["loja"], titulo: "", preco: "", envio: "", opcoes: "", imagem: "" };

const num = (t: string) => {
  const n = Number(t.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/** As aplicações das lojas partilham texto com o link lá no meio. */
const soLink = (t: string) => t.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? t.trim();

const lojaDe = (link: string): ProdutoMontra["loja"] => {
  let casa = "";
  try { casa = new URL(link).hostname.toLowerCase(); } catch { return "Outra loja"; }
  if (/(^|\.)aliexpress\./.test(casa)) return "AliExpress";
  if (/(^|\.)shein\./.test(casa)) return "Shein";
  if (/(^|\.)(amazon\.[a-z.]+|a\.co|amzn\.[a-z]+)$/.test(casa)) return "Amazon";
  return "Outra loja";
};

const MontraAdmin = () => {
  const qc = useQueryClient();
  const { data: taxas } = useTaxas();
  const { data: itens = [], isLoading } = useMontra(true);
  const [form, setForm] = useState(VAZIO);
  const [foto, setFoto] = useState<File | null>(null);
  const [editar, setEditar] = useState("");
  const [aLer, setALer] = useState(false);
  const [aGravar, setAGravar] = useState(false);

  const mudou = () => qc.invalidateQueries({ queryKey: ["importa_montra"] });
  const limpar = () => { setForm(VAZIO); setFoto(null); setEditar(""); };
  const preco = num(form.preco);
  const total = taxas && preco > 0 ? calcular(taxas, preco, 1, taxas.frete_gratis ? 0 : form.envio.trim() ? num(form.envio) : Number(taxas.envio_usd)).total : 0;

  const ler = async () => {
    const link = soLink(form.link);
    if (!/^https?:\/\//i.test(link)) return void toast.error("Cola primeiro o link do produto.");
    setALer(true);
    try {
      const { data, error } = await supabase.functions.invoke("consultar-link", { body: { link } });
      if (error) {
        const corpo = await (error as any).context?.json?.().catch(() => null);
        throw new Error(corpo?.erro || "Não consegui ler o link. Preenche à mão.");
      }
      const p = data.produto as ProdutoLido;
      setForm((f) => ({
        link: p.link || link, loja: lojaDe(p.link || link),
        titulo: p.titulo?.slice(0, 200) || f.titulo,
        preco: p.preco_usd ? String(p.preco_usd).replace(".", ",") : f.preco,
        envio: p.envio_usd != null ? String(p.envio_usd).replace(".", ",") : f.envio,
        opcoes: p.opcoes?.length ? p.opcoes.filter((o) => o.disponivel).map((o) => o.nome).join(", ") : f.opcoes,
        imagem: p.imagem || f.imagem,
      }));
      if (p.aviso) toast.message(p.aviso);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setALer(false);
    }
  };

  const guardar = async () => {
    const link = soLink(form.link);
    if (!/^https?:\/\//i.test(link)) return void toast.error("Cola o link do produto.");
    if (form.titulo.trim().length < 3) return void toast.error("Escreve o nome do produto.");
    if (!(preco > 0)) return void toast.error("Escreve o preço em dólares.");
    if (!foto && !form.imagem.trim()) return void toast.error("Junta uma foto do produto.");
    setAGravar(true);
    try {
      let imagem = form.imagem.trim();
      if (foto) {
        // Foto pequena: gasta pouco espaço e abre depressa no telemóvel do cliente.
        const leve = await convertToWebP(foto, 0.8, 800);
        const caminho = `importa/${Date.now()}.${getFileExtension(leve)}`;
        const { error } = await supabase.storage.from("products").upload(caminho, leve, { contentType: leve.type, cacheControl: "2592000" });
        if (error) throw new Error("Não deu para enviar a foto.");
        imagem = supabase.storage.from("products").getPublicUrl(caminho).data.publicUrl;
      }
      const dados = {
        link, loja: form.loja, titulo: form.titulo.trim().slice(0, 200), imagem, preco_usd: preco,
        envio_usd: form.envio.trim() ? num(form.envio) : null,
        opcoes: form.opcoes.split(",").map((o) => o.trim().slice(0, 60)).filter(Boolean).slice(0, 60),
      };
      const { error } = editar
        ? await bd.from("importa_montra").update(dados).eq("id", editar).select("id").single()
        : await bd.from("importa_montra").insert(dados);
      if (error) throw new Error(error.code === "23505" ? "Este link já está na montra." : "Não deu para guardar. Vê o preço e a ligação da foto.");
      toast.success(editar ? "Produto actualizado." : "Produto na montra.");
      limpar();
      mudou();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAGravar(false);
    }
  };

  const abrirEdicao = (m: ProdutoMontra) => {
    setEditar(m.id);
    setFoto(null);
    setForm({
      link: m.link, loja: m.loja, titulo: m.titulo, imagem: m.imagem ?? "", opcoes: m.opcoes.join(", "),
      preco: String(m.preco_usd).replace(".", ","), envio: m.envio_usd == null ? "" : String(m.envio_usd).replace(".", ","),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const mostrar = async (m: ProdutoMontra) => {
    const { error } = await bd.from("importa_montra").update({ visivel: !m.visivel }).eq("id", m.id).select("id").single();
    if (error) toast.error("Não deu para mudar.");
    mudou();
  };

  const apagar = async (m: ProdutoMontra) => {
    if (!window.confirm(`Apagar «${m.titulo}» da montra?`)) return;
    const { error } = await bd.from("importa_montra").delete().eq("id", m.id).select("id").single();
    if (error) toast.error("Não deu para apagar.");
    else if (editar === m.id) limpar();
    mudou();
  };

  return (
    <div className="space-y-3 md:grid md:grid-cols-2 md:items-start md:gap-3 md:space-y-0">
      <section className={`${caixa} space-y-2`}>
        <h3 className="text-[15px] font-extrabold text-[#2B1A10]">{editar ? "Editar produto" : "Juntar produto à montra"}</h3>
        <label className="block"><span className={rotulo}>Link do produto</span>
          <input value={form.link} onChange={(e) => { const link = e.target.value; setForm((f) => ({ ...f, link, loja: lojaDe(soLink(link)) })); }}
            autoCapitalize="none" autoCorrect="off" placeholder="Cola o link do AliExpress ou da Shein" className={campo} />
        </label>
        <button onClick={ler} disabled={aLer} className={`${botao} w-full border border-[#0053E2] text-[#0053E2]`}>
          {aLer && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Tentar ler o link
        </button>
        <label className="block"><span className={rotulo}>Loja</span>
          <select value={form.loja} onChange={(e) => setForm({ ...form, loja: e.target.value as ProdutoMontra["loja"] })} className={campo}>
            {LOJAS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <label className="block"><span className={rotulo}>Nome do produto (em português)</span>
          <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} maxLength={200} className={campo} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className={rotulo}>Preço na loja (USD)</span>
            <input value={form.preco} onChange={(e) => setForm({ ...form, preco: e.target.value })} inputMode="decimal" className={campo} />
          </label>
          <label className="block"><span className={rotulo}>Envio (USD, se souberes)</span>
            <input value={form.envio} onChange={(e) => setForm({ ...form, envio: e.target.value })} inputMode="decimal" placeholder={taxas ? String(taxas.envio_usd) : ""} className={campo} />
          </label>
        </div>
        <label className="block"><span className={rotulo}>Tamanhos ou cores, separados por vírgula</span>
          <input value={form.opcoes} onChange={(e) => setForm({ ...form, opcoes: e.target.value })} placeholder="Ex.: Preto 40, Preto 41, Branco 40" className={campo} />
        </label>
        <label className="flex cursor-pointer items-center gap-3 rounded-[5px] border border-dashed border-[#C9BBA8] px-3 py-3">
          <Camera className="h-5 w-5 flex-shrink-0 text-[#0053E2]" />
          <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#2B1A10]">{foto ? foto.name : form.imagem ? "Trocar a foto" : "Escolher a foto do produto"}</span>
          {!foto && form.imagem && <img src={form.imagem} alt="" referrerPolicy="no-referrer" className="h-10 w-10 flex-shrink-0 rounded-[5px] object-contain" />}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
        </label>
        {total > 0 && <p className="text-[13px] text-[#2B1A10]">O cliente vê: <b>{kz(total)}</b> por unidade.</p>}
        <div className="flex gap-2">
          <button onClick={guardar} disabled={aGravar} className={`${botao} flex-1 bg-[#158A4A] text-white`}>
            {aGravar && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {editar ? "Guardar alterações" : "Pôr na montra"}
          </button>
          {(editar || form.link) && <button onClick={limpar} className={`${botao} border border-[#E5DACB] text-[#2B1A10]`}>Limpar</button>}
        </div>
      </section>

      <section className={caixa}>
        <h3 className="text-[15px] font-extrabold text-[#2B1A10]">Na montra ({itens.length})</h3>
        {isLoading ? <div className="mt-2 h-20 animate-pulse rounded-[5px] bg-[#F1ECE5]" />
          : !itens.length ? <p className="mt-2 text-[13px] text-[#7A6A5B]">Ainda não há produtos.</p>
          : (
            <ul className="mt-2 divide-y divide-[#F1ECE5]">
              {itens.map((m) => (
                <li key={m.id} className={`flex gap-2.5 py-2 ${m.visivel ? "" : "opacity-60"}`}>
                  {m.imagem && <img src={m.imagem} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-14 w-14 flex-shrink-0 rounded-[5px] object-contain" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-[#2B1A10]">{m.titulo}</p>
                    <p className="text-[12px] text-[#7A6A5B]">{m.loja} · {usd(Number(m.preco_usd))}{m.visivel ? "" : " · escondido"}</p>
                    <div className="mt-1 flex gap-4 text-[12.5px] font-bold">
                      <button onClick={() => abrirEdicao(m)} className="text-[#0053E2] underline">Editar</button>
                      <button onClick={() => mostrar(m)} className="text-[#0053E2] underline">{m.visivel ? "Esconder" : "Mostrar"}</button>
                      <button onClick={() => apagar(m)} className="text-[#B42318] underline">Apagar</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </section>
    </div>
  );
};

export default MontraAdmin;
