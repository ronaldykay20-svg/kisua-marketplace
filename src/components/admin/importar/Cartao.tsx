import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Eye, EyeOff, ExternalLink, Loader2, Mail, Phone, RefreshCw, Trash2, Upload, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { bd, botao, caixa, rotulo, useLugares, type Categoria, type Linha, type LojaImportada } from "./comum";
import { comecarLeitura, darPorVista, publicar, type Leitura } from "./leitura";
import Andamento from "./Andamento";
import Foto from "./Fotos";
import Produtos from "./Produtos";
import Linhas from "./Linhas";
import Categorias from "./Categorias";
import DeFicheiro from "./DeFicheiro";

const ABAS = [["loja", "Loja"], ["precos", "Preços"], ["produtos", "Produtos"]] as const;

const Cartao = ({ loja, categorias, leitura }: { loja: LojaImportada; categorias: Categoria[]; leitura?: Leitura }) => {
  const qc = useQueryClient();
  const { data: lugares } = useLugares();
  const [f, setF] = useState(loja);
  const [aba, setAba] = useState<(typeof ABAS)[number][0] | null>(null);
  const [dono, setDono] = useState(loja.contacto_dono ?? "");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [provincia, setProvincia] = useState("");
  const [aEscolher, setAEscolher] = useState(false);
  const [comFicheiro, setComFicheiro] = useState(false);
  const deFicheiro = loja.plataforma === "ficheiro";
  useEffect(() => setF(loja), [loja]);
  const municipio = lugares?.municipios.find((m) => m.id === loja.municipality_id);
  useEffect(() => { if (municipio) setProvincia(municipio.province_id); }, [municipio]);

  const { data: contas } = useQuery({
    queryKey: ["importados_contas", loja.id],
    queryFn: async () => {
      const contar = () => bd.from("produtos_importados").select("id", { count: "exact", head: true }).eq("loja_id", loja.id);
      const [todos, site, removidos, sem, semFoto] = await Promise.all([
        contar(),
        contar().eq("escolhido", true).eq("disponivel", true).eq("removido", false),
        contar().eq("removido", true),
        contar().is("categoria_auto", null).is("categoria_minha", null),
        contar().eq("imagens", "{}"),
      ]);
      return { todos: todos.count ?? 0, site: site.count ?? 0, removidos: removidos.count ?? 0, sem: sem.count ?? 0, semFoto: semFoto.count ?? 0 };
    },
  });

  const recarregar = () => {
    for (const chave of [["lojas_importadas"], ["produtos_importados", loja.id], ["importados_contas", loja.id], ["admin_sellers"]]) {
      qc.invalidateQueries({ queryKey: chave });
    }
  };

  /** Grava um dado da loja e, se ela já estiver no site, mostra logo a mudança. */
  const guardar = async (mudanca: Partial<LojaImportada>) => {
    const { error } = await bd.from("lojas_importadas").update(mudanca).eq("id", loja.id);
    const { error: e2 } = error ? { error: null } : await bd.rpc("aplicar_perfil_loja_importada", { p_loja: loja.id });
    if (error || e2) toast.error((error || e2).message);
    recarregar();
  };

  const correr = async (texto: string, acao: () => Promise<string | void>) => {
    setOcupado(texto);
    try {
      const feito = await acao();
      if (feito) toast.success(feito, { duration: 7000 });
    } catch (e: any) {
      toast.error(e.message, { duration: 9000 });
    }
    setOcupado(null);
    recarregar();
  };

  const rpc = (nome: string, args: Record<string, unknown>, feito: string) =>
    correr("Um momento…", async () => {
      const { error } = await bd.rpc(nome, args);
      if (error) throw error;
      return feito;
    });

  const aLer = leitura?.estado === "a_ler";
  // Enquanto o servidor lê, as contas acompanham; quando muda de estado, refresca tudo.
  // (A loja em si não se relê a meio, para não apagar o que se está a editar.)
  const estadoAntes = useRef(leitura?.estado);
  useEffect(() => {
    if (estadoAntes.current === leitura?.estado) return;
    estadoAntes.current = leitura?.estado;
    recarregar();
  }, [leitura?.estado]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (aLer) qc.invalidateQueries({ queryKey: ["importados_contas", loja.id] });
  }, [leitura?.lidos]); // eslint-disable-line react-hooks/exhaustive-deps

  const porNoSite = () => correr("A publicar…", async () => {
    await publicar(loja.id, setOcupado);
    await darPorVista(loja.id);
    qc.invalidateQueries({ queryKey: ["importacoes"] });
    return loja.publicada ? "Mudanças aplicadas no site" : "Loja publicada no site";
  });

  const actualizar = async (linhas?: Linha[], plataforma?: string, continuar = false) => {
    setAEscolher(false);
    if (loja.seller_id && loja.contacto_dono && !window.confirm(`${loja.nome} já tem dono. Actualizar substitui os preços e o stock pelos do site dele. Continuar?`)) return;
    try {
      await comecarLeitura(loja.nome, { linhas: linhas?.map(({ id, nome, total }) => ({ id, nome, total })), plataforma, continuar }, loja.id);
      toast.success("A ler no servidor. Podes sair desta página: o sino avisa-te quando acabar.", { duration: 8000 });
    } catch (e: any) {
      toast.error(e.message, { duration: 9000 });
    }
    qc.invalidateQueries({ queryKey: ["importacoes"] });
  };

  const margem = Number(f.margem) || 0;
  const cambio = Number(f.cambio) || 1;
  const precisaCambio = loja.moeda !== "AOA";

  return (
    <div className="overflow-hidden rounded-[5px] border border-[#EFE7DC] bg-white">
      <div className="relative h-20 bg-[#F6F1EA]">
        {loja.capa_url && <img src={loja.capa_url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
        <span className={`absolute right-2 top-2 rounded-[5px] px-2 py-1 text-[11px] font-bold shadow ${loja.publicada ? "bg-[#EEF8F1] text-[#158A4A]" : "bg-[#FFF1E6] text-[#B4530A]"}`}>
          {loja.publicada ? "No site" : "Escondida"}
        </span>
      </div>
      <div className="space-y-3 p-3">
        <div className="flex items-start gap-2.5">
          {loja.logo_url
            ? <img src={loja.logo_url} alt="" referrerPolicy="no-referrer" className="relative -mt-8 h-14 w-14 shrink-0 rounded-[5px] border border-[#EFE7DC] bg-white object-contain p-1 shadow" />
            : <div className="relative -mt-8 flex h-14 w-14 shrink-0 items-center justify-center rounded-[5px] bg-[#2B1A10] text-xl font-bold text-white shadow">{loja.nome[0]}</div>}
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-[#2B1A10]">{loja.nome}</p>
            {deFicheiro ? <p className="text-xs text-[#7A6A5B]">Criada a partir de um ficheiro</p> : (
              <a href={loja.site_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs text-[#1D5FD1]">
                {loja.dominio} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {contas && (
          <p className="text-xs text-[#7A6A5B]">
            <b className="text-[#2B1A10]">{contas.todos}</b> produtos · {contas.site} para o site
            {contas.removidos > 0 && ` · ${contas.removidos} ${deFicheiro ? "fora do ficheiro" : "já não existem"}`}
            {contas.semFoto > 0 && ` · ${contas.semFoto} sem foto`}
            {contas.sem > 0 && ` · ${contas.sem} sem categoria`}
            {loja.lida_em && ` · ${deFicheiro ? "actualizada" : "lida"} a ${new Date(loja.lida_em).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`}
          </p>
        )}

        {leitura && <Andamento leitura={leitura} publicada={loja.publicada} />}

        <div className="grid grid-cols-2 gap-2">
          {loja.retoma && !aLer && (
            <button type="button" disabled={!!ocupado} onClick={() => actualizar(undefined, undefined, true)} className={`${botao} col-span-2 bg-[#158A4A] text-white`}>
              Continuar a leitura{loja.retoma.total && contas ? ` (${contas.todos} de cerca de ${loja.retoma.total})` : ""}
            </button>
          )}
          <button type="button" disabled={!!ocupado || aLer} onClick={() => deFicheiro ? setComFicheiro(!comFicheiro) : actualizar()}
            className={`${botao} col-span-2 bg-[#2B1A10] text-white`}>
            <RefreshCw className={`h-4 w-4 ${ocupado ? "animate-spin" : ""}`} /> {ocupado ?? (deFicheiro ? "Actualizar com ficheiro" : "Actualizar do site")}
          </button>
          <button type="button" disabled={!!ocupado || !loja.autorizado || !contas?.todos} onClick={porNoSite} className={`${botao} bg-[#F26A1B] text-white`}>
            <Upload className="h-4 w-4" /> {loja.publicada ? "Aplicar no site" : "Publicar loja"}
          </button>
          <button type="button" onClick={() => setAba(aba ? null : "loja")} className={`${botao} border border-[#E5DACB] text-[#2B1A10]`}>
            Editar <ChevronDown className={`h-4 w-4 transition ${aba ? "rotate-180" : ""}`} />
          </button>
          {loja.publicada ? (
            <button type="button" disabled={!!ocupado} onClick={() => rpc("esconder_loja_importada", { p_loja: loja.id }, "Loja escondida do site")}
              className={`${botao} border border-[#E5DACB] text-[#7A6A5B]`}>
              <EyeOff className="h-4 w-4" /> Esconder
            </button>
          ) : loja.seller_id ? (
            <button type="button" disabled={!!ocupado} onClick={porNoSite} className={`${botao} border border-[#E5DACB] text-[#2B1A10]`}>
              <Eye className="h-4 w-4" /> Mostrar
            </button>
          ) : <span />}
          <button type="button" disabled={!!ocupado}
            onClick={() => window.confirm(`Apagar ${loja.nome} e os produtos importados? Não se pode desfazer.`) && rpc("apagar_loja_importada", { p_loja: loja.id }, "Loja apagada")}
            className={`${botao} border border-[#F3D2D2] text-[#C62828]`}>
            <Trash2 className="h-4 w-4" /> Apagar
          </button>
        </div>

        {comFicheiro && (
          <div className="border-t border-[#F3ECE2] pt-3">
            <DeFicheiro loja={loja} categorias={categorias} feito={() => setComFicheiro(false)} />
          </div>
        )}

        {loja.plataforma !== "paginas" && !deFicheiro && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 text-xs text-[#7A6A5B]">
                <b className="text-[#2B1A10]">Lidas:</b> {loja.linhas?.length ? loja.linhas.map((l) => l.nome).join(", ") : "a loja toda"}
                {loja.filtro && ` (só com «${loja.filtro}»)`}
              </p>
              <button type="button" disabled={!!ocupado} onClick={() => setAEscolher(!aEscolher)} className="shrink-0 text-xs font-bold text-[#1D5FD1]">Mudar</button>
            </div>
            {aEscolher && (
              <>
                <Linhas link={loja.site_url} jaEscolhidas={loja.linhas ?? []} confirmar={actualizar} fechar={() => setAEscolher(false)} />
                {!!loja.linhas?.length && (
                  <button type="button" onClick={() => actualizar([])} className="text-xs font-bold text-[#1D5FD1]">Voltar a trazer a loja toda</button>
                )}
              </>
            )}
          </div>
        )}

        {!!contas?.todos && <Categorias loja={loja} aplicar={porNoSite} />}

        <label className="flex items-start gap-2 rounded-[5px] bg-[#FAF7F4] p-2.5">
          <input type="checkbox" checked={f.autorizado} className="mt-0.5 h-4 w-4 accent-[#F26A1B]"
            onChange={(e) => { setF({ ...f, autorizado: e.target.checked }); guardar({ autorizado: e.target.checked }); }} />
          <span className="text-[12.5px] text-[#2B1A10]">O dono desta loja autorizou vender os produtos dele no Zangu.</span>
        </label>
        {!loja.municipality_id && (
          <button type="button" onClick={() => setAba("loja")} className="w-full rounded-[5px] bg-[#FFF1E6] p-2.5 text-left text-xs font-bold text-[#B4530A]">
            Falta o município da loja: sem ele a entrega não é calculada. Toca para escolher.
          </button>
        )}

        {aba && (
          <div className="space-y-3 border-t border-[#F3ECE2] pt-3">
            <div className="grid grid-cols-3 gap-1.5">
              {ABAS.map(([chave, nome]) => (
                <button key={chave} type="button" onClick={() => setAba(chave)}
                  className={`rounded-[5px] py-1.5 text-xs font-bold ${aba === chave ? "bg-[#2B1A10] text-white" : "bg-[#F6F1EA] text-[#7A6A5B]"}`}>
                  {nome}
                </button>
              ))}
            </div>

            {aba === "loja" && (
              <div className="space-y-3">
                <Foto loja={loja} tipo="logo" guardar={guardar} />
                <Foto loja={loja} tipo="capa" guardar={guardar} />
                <label className="block">
                  <span className={rotulo}>Nome da loja</span>
                  <input className={caixa} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })}
                    onBlur={() => f.nome.trim() && f.nome !== loja.nome && guardar({ nome: f.nome.trim() })} />
                </label>
                <label className="block">
                  <span className={rotulo}>Sobre a loja</span>
                  <textarea className={caixa} rows={3} value={f.descricao ?? ""} onChange={(e) => setF({ ...f, descricao: e.target.value })}
                    onBlur={() => f.descricao !== loja.descricao && guardar({ descricao: f.descricao?.trim() ?? "" })} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className={rotulo}>Província</span>
                    <select className={caixa} value={provincia} onChange={(e) => setProvincia(e.target.value)}>
                      <option value="">Escolher</option>
                      {lugares?.provincias.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                  <label>
                    <span className={rotulo}>Município</span>
                    <select className={caixa} value={loja.municipality_id ?? ""} disabled={!provincia}
                      onChange={(e) => guardar({ municipality_id: e.target.value || null })}>
                      <option value="">Escolher</option>
                      {lugares?.municipios.filter((m) => m.province_id === provincia).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </label>
                </div>
                {(loja.telefone || loja.email_loja || loja.morada) && (
                  <div className="rounded-[5px] border border-[#EFE7DC] p-2.5 text-xs text-[#2B1A10]">
                    <p className="mb-1 font-bold text-[#7A6A5B]">Contactos achados no site (só tu vês)</p>
                    {loja.telefone && <a href={`tel:${loja.telefone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-1.5 py-0.5 text-[#1D5FD1]"><Phone className="h-3.5 w-3.5" /> {loja.telefone}</a>}
                    {loja.email_loja && <a href={`mailto:${loja.email_loja}`} className="flex items-center gap-1.5 py-0.5 text-[#1D5FD1]"><Mail className="h-3.5 w-3.5" /> {loja.email_loja}</a>}
                    {loja.morada && <p className="py-0.5">{loja.morada}</p>}
                  </div>
                )}
                {loja.seller_id && (
                  <div>
                    <span className={rotulo}>Passar a loja ao dono (email ou telemóvel com que ele entra no Zangu)</span>
                    <div className="flex gap-2">
                      <input className={caixa} value={dono} onChange={(e) => setDono(e.target.value)} placeholder="923 000 000" />
                      <button type="button" disabled={!!ocupado || !dono.trim()}
                        onClick={() => window.confirm(`Passar ${loja.nome} para ${dono.trim()}? Essa pessoa passa a gerir a loja.`) && rpc("dar_dono_loja_importada", { p_loja: loja.id, p_contacto: dono.trim() }, "A loja já tem dono")}
                        className={`${botao} shrink-0 border border-[#E5DACB] text-[#2B1A10]`}>
                        <UserPlus className="h-4 w-4" /> Dar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {aba === "precos" && (
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className={rotulo}>Margem (%)</span>
                  <input type="number" inputMode="decimal" min={0} max={500} className={caixa} value={f.margem}
                    onChange={(e) => setF({ ...f, margem: e.target.value as any })}
                    onBlur={() => margem !== Number(loja.margem) && guardar({ margem: Math.min(500, Math.max(0, margem)) })} />
                </label>
                <label>
                  <span className={rotulo}>Unidades por produto</span>
                  <input type="number" inputMode="numeric" min={1} className={caixa} value={f.unidades}
                    onChange={(e) => setF({ ...f, unidades: e.target.value as any })}
                    onBlur={() => guardar({ unidades: Math.max(1, Math.round(Number(f.unidades) || 1)) })} />
                </label>
                <label className="col-span-2">
                  <span className={rotulo}>Categoria</span>
                  <select className={caixa} value={loja.category_id ?? ""} onChange={(e) => guardar({ category_id: e.target.value || null })}>
                    <option value="">Automática (cada produto na sua)</option>
                    {categorias.map((c) => <option key={c.id} value={c.id}>Tudo em {c.nome}</option>)}
                  </select>
                </label>
                {precisaCambio && (
                  <label className="col-span-2">
                    <span className={rotulo}>Os preços deles estão em {loja.moeda}. Quantos Kz vale 1 {loja.moeda}?</span>
                    <input type="number" inputMode="decimal" min={1} className={caixa} value={f.cambio}
                      onChange={(e) => setF({ ...f, cambio: e.target.value as any })}
                      onBlur={() => guardar({ cambio: cambio > 0 ? cambio : 1 })} />
                  </label>
                )}
                {loja.publicada && <p className="col-span-2 text-xs text-[#7A6A5B]">Depois de mudar, toca em «Aplicar no site».</p>}
              </div>
            )}

            {aba === "produtos" && <Produtos loja={loja} categorias={categorias} />}
          </div>
        )}
        {ocupado && <p className="flex items-center gap-1.5 text-xs text-[#7A6A5B]"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Não feches esta página.</p>}
      </div>
    </div>
  );
};

export default Cartao;
