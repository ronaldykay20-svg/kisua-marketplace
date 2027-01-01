import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Link2, ExternalLink, EyeOff, Upload, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

// Traz os produtos de outra loja para o Zangu com uma margem. Fica em rascunho
// (só o administrador vê) até o dono autorizar e se tocar em "Publicar".

const bd = supabase as any;

interface LojaImportada {
  id: string;
  nome: string;
  site_url: string;
  dominio: string;
  plataforma: string;
  moeda: string;
  cambio: number;
  margem: number;
  unidades: number;
  category_id: string | null;
  autorizado: boolean;
  contacto_dono: string | null;
  seller_id: string | null;
  publicada: boolean;
}

interface ProdutoImportado {
  id: string;
  titulo: string;
  preco_origem: number;
  imagens: string[];
  miniatura: string | null;
  disponivel: boolean;
  escolhido: boolean;
  link_origem: string | null;
}

// Igual ao cálculo feito na base de dados.
const precoZangu = (preco: number, cambio: number, margem: number) =>
  Math.ceil(Math.round(preco * cambio * (1 + margem / 100) * 100) / 100 / 50) * 50;

const kz = (n: number) => `${Math.round(n).toLocaleString("pt-PT").replace(/\./g, " ")} Kz`;

const caixa = "w-full rounded-[5px] border border-[#E5DACB] bg-white px-2.5 py-2 text-sm text-[#2B1A10]";
const rotulo = "block text-[11px] font-bold text-[#7A6A5B] mb-1";
const botao = "flex items-center justify-center gap-1.5 rounded-[5px] px-3 py-2 text-[13px] font-bold active:scale-95 transition disabled:opacity-50";

/** Lê a loja no servidor e guarda o resultado como rascunho. */
const importar = async (links: string, margem: number) => {
  const { data, error } = await supabase.functions.invoke("importar-loja", { body: { links } });
  if (error) {
    const corpo = await (error as any).context?.json?.().catch(() => null);
    throw new Error(corpo?.erro || "Não foi possível ler a loja.");
  }
  const loja = data.loja;

  const { data: antiga, error: e1 } = await bd.from("lojas_importadas").select("id").eq("dominio", loja.dominio).maybeSingle();
  if (e1) throw e1;
  const dados = { site_url: loja.site_url, plataforma: loja.plataforma, moeda: loja.moeda };
  let id: string = antiga?.id;
  if (id) {
    const { error: e } = await bd.from("lojas_importadas").update(dados).eq("id", id);
    if (e) throw e;
    // O que já não aparecer no site deles fica esgotado (só quando se lê o catálogo inteiro).
    if (loja.plataforma !== "paginas") {
      const { error: e2 } = await bd.from("produtos_importados").update({ disponivel: false }).eq("loja_id", id);
      if (e2) throw e2;
    }
  } else {
    const { data: nova, error: e } = await bd.from("lojas_importadas")
      .insert({ ...dados, dominio: loja.dominio, nome: loja.nome, logo_url: loja.logo_url, margem })
      .select("id").single();
    if (e) throw e;
    id = nova.id;
  }

  const linhas = loja.produtos.map((p: any) => ({
    loja_id: id,
    ref_origem: p.ref,
    titulo: p.titulo,
    descricao: p.descricao,
    preco_origem: p.preco,
    imagens: p.imagens,
    // No WooCommerce a miniatura é pequena demais para os cartões.
    miniatura: loja.plataforma === "woocommerce" ? null : p.miniatura,
    link_origem: p.link,
    disponivel: p.disponivel,
  }));
  const unicas = [...new Map(linhas.map((l: any) => [l.ref_origem, l])).values()];
  for (let i = 0; i < unicas.length; i += 100) {
    const { error: e } = await bd.from("produtos_importados").upsert(unicas.slice(i, i + 100), { onConflict: "loja_id,ref_origem" });
    if (e) throw e;
  }
  return { id, total: unicas.length, ignorados: loja.ignorados as number };
};

const Cartao = ({ loja, categorias }: { loja: LojaImportada; categorias: { id: string; nome: string }[] }) => {
  const qc = useQueryClient();
  const [f, setF] = useState(loja);
  const [todos, setTodos] = useState(false);
  const [dono, setDono] = useState(loja.contacto_dono ?? "");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setF(loja), [loja]);

  const { data: produtos = [] } = useQuery<ProdutoImportado[]>({
    queryKey: ["produtos_importados", loja.id],
    queryFn: async () => {
      const { data, error } = await bd.from("produtos_importados")
        .select("id,titulo,preco_origem,imagens,miniatura,disponivel,escolhido,link_origem")
        .eq("loja_id", loja.id).order("titulo").limit(1000);
      if (error) throw error;
      return data;
    },
  });

  const recarregar = () => {
    qc.invalidateQueries({ queryKey: ["lojas_importadas"] });
    qc.invalidateQueries({ queryKey: ["produtos_importados", loja.id] });
  };

  const guardar = async (mudanca: Partial<LojaImportada>) => {
    const { error } = await bd.from("lojas_importadas").update(mudanca).eq("id", loja.id);
    if (error) toast.error(error.message);
    recarregar();
  };

  const correr = async (acao: () => PromiseLike<{ error: any }>, feito: string) => {
    setOcupado(true);
    const { error } = await acao();
    setOcupado(false);
    if (error) toast.error(error.message);
    else toast.success(feito);
    recarregar();
    qc.invalidateQueries({ queryKey: ["admin_sellers"] });
  };

  const margem = Number(f.margem) || 0;
  const cambio = Number(f.cambio) || 1;
  const escolhidos = produtos.filter((p) => p.escolhido).length;
  const precisaCambio = f.moeda !== "AOA";

  return (
    <div className="bg-white rounded-[5px] border border-[#EFE7DC] p-3 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <input
            aria-label="Nome da loja"
            className="w-full bg-transparent text-base font-bold text-[#2B1A10] border-b border-dashed border-[#E5DACB] outline-none"
            value={f.nome}
            onChange={(e) => setF({ ...f, nome: e.target.value })}
            onBlur={() => f.nome.trim() && f.nome !== loja.nome && guardar({ nome: f.nome.trim() })}
          />
          <a href={loja.site_url} target="_blank" rel="noreferrer noopener" className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#1D5FD1]">
            {loja.dominio} <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <span className={`shrink-0 rounded-[5px] px-2 py-1 text-[11px] font-bold ${loja.publicada ? "bg-[#EEF8F1] text-[#158A4A]" : "bg-[#FFF1E6] text-[#B4530A]"}`}>
          {loja.publicada ? "No site" : "Escondida"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className={rotulo}>Margem (%)</span>
          <input type="number" inputMode="decimal" min={0} max={500} className={caixa} value={f.margem}
            onChange={(e) => setF({ ...f, margem: e.target.value as any })}
            onBlur={() => guardar({ margem: Math.min(500, Math.max(0, margem)) })} />
        </label>
        <label>
          <span className={rotulo}>Unidades por produto</span>
          <input type="number" inputMode="numeric" min={1} className={caixa} value={f.unidades}
            onChange={(e) => setF({ ...f, unidades: e.target.value as any })}
            onBlur={() => guardar({ unidades: Math.max(1, Math.round(Number(f.unidades) || 1)) })} />
        </label>
        <label className="col-span-2">
          <span className={rotulo}>Categoria dos produtos</span>
          <select className={caixa} value={f.category_id ?? ""} onChange={(e) => guardar({ category_id: e.target.value || null })}>
            <option value="">Sem categoria</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        {precisaCambio && (
          <label className="col-span-2">
            <span className={rotulo}>Os preços deles estão em {f.moeda}. Quantos Kz vale 1 {f.moeda}?</span>
            <input type="number" inputMode="decimal" min={1} className={caixa} value={f.cambio}
              onChange={(e) => setF({ ...f, cambio: e.target.value as any })}
              onBlur={() => guardar({ cambio: cambio > 0 ? cambio : 1 })} />
          </label>
        )}
      </div>

      <div>
        <p className="text-xs font-bold text-[#2B1A10] mb-1.5">{escolhidos} de {produtos.length} produtos escolhidos</p>
        <ul className="divide-y divide-[#F3ECE2]">
          {(todos ? produtos : produtos.slice(0, 5)).map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-1.5">
              <input type="checkbox" aria-label={`Incluir ${p.titulo}`} checked={p.escolhido} className="w-4 h-4 accent-[#F26A1B]"
                onChange={(e) => correr(() => bd.from("produtos_importados").update({ escolhido: e.target.checked }).eq("id", p.id), e.target.checked ? "Incluído" : "Retirado")} />
              <img src={p.miniatura || p.imagens[0]} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-11 h-11 rounded-[5px] object-contain bg-white border border-[#F3ECE2]" />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] text-[#2B1A10] truncate">{p.titulo}</p>
                <p className="text-[11.5px] text-[#7A6A5B]">
                  deles {precisaCambio ? `${p.preco_origem} ${f.moeda}` : kz(p.preco_origem)} → <b className="text-[#2B1A10]">{precisaCambio && cambio === 1 ? "falta o câmbio" : kz(precoZangu(p.preco_origem, cambio, margem))}</b>
                  {!p.disponivel && <span className="text-[#C62828]"> · esgotado</span>}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {produtos.length > 5 && (
          <button type="button" onClick={() => setTodos(!todos)} className="mt-1 text-xs font-bold text-[#1D5FD1]">
            {todos ? "Ver menos" : `Ver os ${produtos.length}`}
          </button>
        )}
      </div>

      <label className="flex items-start gap-2 rounded-[5px] bg-[#FAF7F4] p-2.5">
        <input type="checkbox" checked={f.autorizado} className="mt-0.5 w-4 h-4 accent-[#F26A1B]"
          onChange={(e) => { setF({ ...f, autorizado: e.target.checked }); guardar({ autorizado: e.target.checked }); }} />
        <span className="text-[12.5px] text-[#2B1A10]">O dono desta loja autorizou vender os produtos dele no Zangu.</span>
      </label>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado || !f.autorizado || !escolhidos}
          onClick={() => correr(() => bd.rpc("publicar_loja_importada", { p_loja: loja.id }), "Loja publicada no site")}
          className={`${botao} flex-1 bg-[#F26A1B] text-white`}>
          <Upload className="w-4 h-4" /> {loja.publicada ? "Actualizar no site" : "Publicar loja"}
        </button>
        {loja.publicada && (
          <button type="button" disabled={ocupado} onClick={() => correr(() => bd.rpc("esconder_loja_importada", { p_loja: loja.id }), "Loja escondida")}
            className={`${botao} border border-[#E5DACB] text-[#7A6A5B]`}>
            <EyeOff className="w-4 h-4" /> Esconder
          </button>
        )}
        {!loja.seller_id && (
          <button type="button" disabled={ocupado}
            onClick={() => window.confirm(`Apagar o rascunho de ${loja.nome}?`) && correr(() => bd.from("lojas_importadas").delete().eq("id", loja.id), "Rascunho apagado")}
            className={`${botao} border border-[#F3D2D2] text-[#C62828]`}>
            <Trash2 className="w-4 h-4" /> Apagar
          </button>
        )}
      </div>

      {loja.seller_id && (
        <div>
          <span className={rotulo}>Passar a loja ao dono (email ou telemóvel com que ele entra no Zangu)</span>
          <div className="flex gap-2">
            <input className={caixa} value={dono} onChange={(e) => setDono(e.target.value)} placeholder="923 000 000" />
            <button type="button" disabled={ocupado || !dono.trim()}
              onClick={() => window.confirm(`Passar ${loja.nome} para ${dono.trim()}? Essa pessoa passa a gerir a loja.`) && correr(() => bd.rpc("dar_dono_loja_importada", { p_loja: loja.id, p_contacto: dono.trim() }), "A loja já tem dono")}
              className={`${botao} shrink-0 border border-[#E5DACB] text-[#2B1A10]`}>
              <UserPlus className="w-4 h-4" /> Dar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const ImportarLojas = () => {
  const qc = useQueryClient();
  const [links, setLinks] = useState("");
  const [margem, setMargem] = useState("20");
  const [aLer, setALer] = useState(false);

  const { data: lojas = [], error } = useQuery<LojaImportada[]>({
    queryKey: ["lojas_importadas"],
    queryFn: async () => {
      const { data, error } = await bd.from("lojas_importadas").select("*").order("criado_em", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: categorias = [] } = useQuery({
    queryKey: ["importar_categorias"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name, parent_id").eq("is_active", true).order("sort_order");
      if (error) throw error;
      const pais = data.filter((c) => !c.parent_id);
      return pais.flatMap((p) => [
        { id: p.id, nome: p.name },
        ...data.filter((c) => c.parent_id === p.id).map((c) => ({ id: c.id, nome: `${p.name} › ${c.name}` })),
      ]);
    },
  });

  const ler = async () => {
    setALer(true);
    try {
      const r = await importar(links, Math.min(500, Math.max(0, Number(margem) || 0)));
      toast.success(`${r.total} produtos lidos${r.ignorados ? `, ${r.ignorados} sem preço ou foto ficaram de fora` : ""}`);
      setLinks("");
      qc.invalidateQueries({ queryKey: ["lojas_importadas"] });
      qc.invalidateQueries({ queryKey: ["produtos_importados", r.id] });
    } catch (e: any) {
      toast.error(e.message, { duration: 8000 });
    }
    setALer(false);
  };

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-[5px] border border-[#EFE7DC] p-3 space-y-2">
        <h2 className="text-sm font-bold flex items-center gap-1.5"><Link2 className="w-4 h-4" /> Importar uma loja</h2>
        <p className="text-xs text-[#7A6A5B]">
          Cola o link da loja. Se o site não deixar ler tudo, cola os links dos produtos, um por linha (até 50).
          Vêm no máximo 300 produtos. Nada aparece no site antes de publicares.
        </p>
        <textarea className={caixa} rows={2} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="www.lojaexemplo.co.ao" autoCapitalize="none" />
        <div className="flex items-end gap-2">
          <label className="w-28">
            <span className={rotulo}>Margem (%)</span>
            <input type="number" inputMode="decimal" className={caixa} value={margem} onChange={(e) => setMargem(e.target.value)} />
          </label>
          <button type="button" onClick={ler} disabled={aLer || !links.trim()} className={`${botao} flex-1 bg-[#2B1A10] text-white`}>
            {aLer ? <><Loader2 className="w-4 h-4 animate-spin" /> A ler a loja…</> : "Ler loja"}
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-[#C62828]">Não foi possível abrir as lojas importadas.</p>}
      {lojas.map((l) => <Cartao key={l.id} loja={l} categorias={categorias} />)}
    </div>
  );
};

export default ImportarLojas;
