import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Pencil, Search, X } from "lucide-react";
import { toast } from "sonner";
import { subirFotos } from "./ficheiro";
import { bd, botao, caixa, kz, precoZangu, resumoOpcoes, rotulo, type Categoria, type LojaImportada, type ProdutoImportado } from "./comum";

const POR_VEZ = 20;
const FILTROS = [
  ["todos", "Todos"],
  ["sem", "Sem categoria"],
  ["removidos", "Já não existem"],
  ["retirados", "Retirados"],
] as const;

const Editar = ({ p, loja, categorias, fechar, guardar }: {
  p: ProdutoImportado;
  loja: LojaImportada;
  categorias: Categoria[];
  fechar: () => void;
  guardar: (mudanca: Partial<ProdutoImportado>) => Promise<void>;
}) => {
  const [titulo, setTitulo] = useState(p.titulo_meu ?? p.titulo);
  const [preco, setPreco] = useState(p.preco_meu ? String(p.preco_meu) : "");
  const [categoria, setCategoria] = useState(p.categoria_minha ?? "");
  const [descricao, setDescricao] = useState(p.descricao_minha ?? p.descricao ?? "");
  const auto = categorias.find((c) => c.id === p.categoria_auto)?.nome;
  const proprio = p.titulo_meu || p.preco_meu || p.categoria_minha || p.descricao_minha;
  const [aEnviar, setAEnviar] = useState(false);

  /** Só nas lojas por ficheiro: nas outras a próxima leitura do site punha as antigas. */
  const juntarFotos = async (ficheiros: File[]) => {
    if (!ficheiros.length) return;
    setAEnviar(true);
    const r = await subirFotos(loja.id, ficheiros);
    if (r.falhadas) toast.error(`${r.falhadas} fotos não carregaram.`);
    if (r.imagens.length) {
      const primeira = !p.imagens.length;
      await guardar({
        imagens: [...new Set([...p.imagens, ...r.imagens])].slice(0, 8),
        // Quem estava de fora só por não ter foto passa a entrar.
        ...(primeira ? { miniatura: r.miniatura, escolhido: true } : {}),
      });
    }
    setAEnviar(false);
  };

  const tirarFoto = (url: string) => {
    const imagens = p.imagens.filter((u) => u !== url);
    // A miniatura é da primeira foto: se essa sai, deixa de servir.
    return guardar({ imagens, ...(url === p.imagens[0] ? { miniatura: null } : {}), ...(imagens.length ? {} : { escolhido: false }) });
  };

  return (
    <div className="mt-2 space-y-2 rounded-[5px] bg-[#FAF7F4] p-2.5">
      {loja.plataforma === "ficheiro" && (
        <div>
          <span className={rotulo}>Fotos</span>
          <div className="flex flex-wrap gap-2">
            {p.imagens.map((u) => (
              <div key={u} className="relative">
                <img src={u} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-16 w-16 rounded-[5px] border border-[#EFE7DC] bg-white object-contain" />
                <button type="button" aria-label="Tirar esta foto" onClick={() => tirarFoto(u)} className="absolute -right-1.5 -top-1.5 rounded-full bg-[#2B1A10] p-0.5 text-white">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[5px] border border-dashed border-[#2B1A10] bg-white text-[10px] font-bold text-[#2B1A10]">
              {aEnviar ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Juntar
              <input type="file" accept="image/*" multiple className="hidden" disabled={aEnviar}
                onChange={(e) => { juntarFotos([...(e.target.files ?? [])]); e.target.value = ""; }} />
            </label>
          </div>
        </div>
      )}
      <label className="block">
        <span className={rotulo}>Nome do produto</span>
        <input className={caixa} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </label>
      <label className="block">
        <span className={rotulo}>Preço no Zangu (Kz). Vazio = preço deles com a margem</span>
        <input type="number" inputMode="numeric" min={1} className={caixa} value={preco} onChange={(e) => setPreco(e.target.value)}
          placeholder={String(precoZangu(p.preco_origem, loja.cambio, loja.margem))} />
      </label>
      <label className="block">
        <span className={rotulo}>Categoria</span>
        <select className={caixa} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Automática{auto ? `: ${auto}` : " (não reconhecida)"}</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label className="block">
        <span className={rotulo}>Descrição</span>
        <textarea className={caixa} rows={5} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${botao} flex-1 bg-[#2B1A10] text-white`}
          onClick={() => guardar({
            titulo_meu: titulo.trim() && titulo.trim() !== p.titulo ? titulo.trim() : null,
            preco_meu: Number(preco) > 0 ? Number(preco) : null,
            categoria_minha: categoria || null,
            descricao_minha: descricao.trim() && descricao !== (p.descricao ?? "") ? descricao : null,
          }).then(fechar)}>
          Guardar
        </button>
        {proprio && (
          <button type="button" className={`${botao} border border-[#E5DACB] text-[#7A6A5B]`}
            onClick={() => guardar({ titulo_meu: null, preco_meu: null, categoria_minha: null, descricao_minha: null }).then(fechar)}>
            {loja.plataforma === "ficheiro" ? "Voltar ao do ficheiro" : "Voltar ao do site"}
          </button>
        )}
        <button type="button" className={`${botao} text-[#7A6A5B]`} onClick={fechar}>Cancelar</button>
      </div>
    </div>
  );
};

const Produtos = ({ loja, categorias }: { loja: LojaImportada; categorias: Categoria[] }) => {
  const qc = useQueryClient();
  const [pagina, setPagina] = useState(0);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>("todos");
  const [aEditar, setAEditar] = useState<string | null>(null);
  const termo = busca.replace(/[,()%*\\"]/g, " ").trim();

  const { data } = useQuery({
    queryKey: ["produtos_importados", loja.id, pagina, termo, filtro],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = bd.from("produtos_importados").select("*", { count: "exact" }).eq("loja_id", loja.id);
      if (termo) q = q.or(`titulo.ilike.%${termo}%,titulo_meu.ilike.%${termo}%`);
      if (filtro === "sem") q = q.is("categoria_auto", null).is("categoria_minha", null);
      if (filtro === "removidos") q = q.eq("removido", true);
      if (filtro === "retirados") q = q.eq("escolhido", false);
      const { data, count, error } = await q.order("titulo").order("id").range(pagina * POR_VEZ, pagina * POR_VEZ + POR_VEZ - 1);
      if (error) throw error;
      return { linhas: data as ProdutoImportado[], total: count as number };
    },
  });
  const linhas = data?.linhas ?? [];
  const total = data?.total ?? 0;
  const precisaCambio = loja.moeda !== "AOA";

  const guardar = async (id: string, mudanca: Partial<ProdutoImportado>) => {
    const { error } = await bd.from("produtos_importados").update(mudanca).eq("id", id);
    const { error: e2 } = error || !loja.seller_id ? { error: null } : await bd.rpc("aplicar_produto_importado", { p_item: id });
    if (error || e2) toast.error((error || e2).message);
    else toast.success("Guardado");
    qc.invalidateQueries({ queryKey: ["produtos_importados", loja.id] });
    qc.invalidateQueries({ queryKey: ["importados_contas", loja.id] });
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[#7A6A5B]" />
        <input className={`${caixa} pl-8`} placeholder="Procurar produto" value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(0); }} />
      </div>
      <div className="flex gap-1.5 overflow-x-auto">
        {FILTROS.map(([chave, nome]) => (
          <button key={chave} type="button" onClick={() => { setFiltro(chave); setPagina(0); }}
            className={`shrink-0 rounded-[5px] border px-2.5 py-1 text-xs font-bold ${filtro === chave ? "border-[#2B1A10] bg-[#2B1A10] text-white" : "border-[#E5DACB] text-[#7A6A5B]"}`}>
            {nome}
          </button>
        ))}
      </div>
      <ul className="divide-y divide-[#F3ECE2]">
        {linhas.map((p) => {
          const final = p.preco_meu ?? precoZangu(p.preco_origem, loja.cambio, loja.margem);
          const categoria = categorias.find((c) => c.id === (p.categoria_minha ?? loja.category_id ?? p.categoria_auto))?.nome;
          return (
            <li key={p.id} className="py-2">
              <div className="flex items-center gap-2">
                <input type="checkbox" aria-label={`Incluir ${p.titulo}`} checked={p.escolhido} className="h-4 w-4 accent-[#F26A1B]"
                  onChange={(e) => guardar(p.id, { escolhido: e.target.checked })} />
                {p.miniatura || p.imagens[0]
                  ? <img src={p.miniatura || p.imagens[0]} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-11 w-11 shrink-0 rounded-[5px] border border-[#F3ECE2] bg-white object-contain" />
                  : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[5px] border border-dashed border-[#E5DACB] text-center text-[9px] font-bold text-[#B4530A]">Sem foto</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] text-[#2B1A10]">{p.titulo_meu || p.titulo}</p>
                  <p className="text-[11.5px] text-[#7A6A5B]">
                    deles {precisaCambio ? `${p.preco_origem} ${loja.moeda}` : kz(p.preco_origem)} → <b className="text-[#2B1A10]">{precisaCambio && loja.cambio === 1 && !p.preco_meu ? "falta o câmbio" : kz(final)}</b>
                  </p>
                  <p className="truncate text-[11px] text-[#7A6A5B]">
                    {resumoOpcoes(p.variantes) && <b className="font-bold">{resumoOpcoes(p.variantes)} · </b>}
                    {categoria ?? "Sem categoria"}
                    {p.removido ? <span className="text-[#C62828]"> · {loja.plataforma === "ficheiro" ? "não veio no último ficheiro" : "já não existe na loja"}</span> : !p.disponivel && <span className="text-[#C62828]"> · esgotado</span>}
                  </p>
                </div>
                <button type="button" aria-label={`Editar ${p.titulo}`} onClick={() => setAEditar(aEditar === p.id ? null : p.id)}
                  className="rounded-[5px] border border-[#E5DACB] p-2 text-[#2B1A10] active:scale-95">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
              {aEditar === p.id && <Editar p={p} loja={loja} categorias={categorias} fechar={() => setAEditar(null)} guardar={(m) => guardar(p.id, m)} />}
            </li>
          );
        })}
      </ul>
      {data && !linhas.length && <p className="py-3 text-center text-xs text-[#7A6A5B]">Nenhum produto aqui.</p>}
      {total > POR_VEZ && (
        <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={!pagina} onClick={() => setPagina(pagina - 1)} className={`${botao} border border-[#E5DACB] text-[#2B1A10]`}>Anterior</button>
          <span className="text-xs text-[#7A6A5B]">{pagina * POR_VEZ + 1} a {Math.min(total, (pagina + 1) * POR_VEZ)} de {total}</span>
          <button type="button" disabled={(pagina + 1) * POR_VEZ >= total} onClick={() => setPagina(pagina + 1)} className={`${botao} border border-[#E5DACB] text-[#2B1A10]`}>Seguinte</button>
        </div>
      )}
    </div>
  );
};

export default Produtos;
