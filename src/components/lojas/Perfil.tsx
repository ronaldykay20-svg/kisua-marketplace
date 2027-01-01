import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, Check, Clock, Globe, Mail, MapPin, Pencil, Phone, Plus, Search, Share2, Star, Store, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Cartao from "@/components/home/Cartao";
import Separadores, { naSeccao } from "@/components/lojas/Separadores";
import { semExemplo, useProdutosDaLoja, type P } from "@/components/home/dados";
import { Logo } from "@/components/lojas/Diretorio";

// A página de uma loja, seja de um vendedor ou de uma empresa.

type Tipo = "vendedor" | "empresa";
const DADOS = {
  vendedor: { tabela: "sellers", coluna: "seller_id", seguidores: "seller_follows", avaliacoes: "seller_reviews", visita: "increment_seller_visits", param: "seller_id_input" },
  empresa: { tabela: "companies", coluna: "company_id", seguidores: "company_follows", avaliacoes: "company_reviews", visita: "increment_company_visits", param: "company_id_input" },
} as const;

type Ordem = "novos" | "vendidos" | "barato" | "desconto";
const ORDENS: { id: Ordem; nome: string }[] = [{ id: "novos", nome: "Novidades" }, { id: "vendidos", nome: "Mais vendidos" }, { id: "barato", nome: "Mais baratos" }, { id: "desconto", nome: "Com desconto" }];
const ABAS = ["Produtos", "Avaliações", "Sobre"] as const;
type Aba = (typeof ABAS)[number];

const Estrelas = ({ n, className = "w-3.5 h-3.5" }: { n: number; className?: string }) => (
  <span className="inline-flex gap-px" aria-label={`${n.toFixed(1)} de 5`}>
    {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`${className} ${s <= Math.round(n) ? "text-[#F5A623] fill-[#F5A623]" : "text-[#E5DACB]"}`} />)}
  </span>
);

const useLoja = (tipo: Tipo, id: string) => {
  const d = DADOS[tipo];
  return useQuery({
    queryKey: ["perfil_loja", tipo, id],
    enabled: id.length > 10,
    queryFn: async () => {
      const bd = supabase as any;
      const [l, s, r] = await Promise.all([
        bd.from(d.tabela).select("*").eq("id", id).maybeSingle(),
        bd.from(d.seguidores).select(d.coluna, { count: "exact", head: true }).eq(d.coluna, id),
        bd.from(d.avaliacoes).select("*").eq(d.coluna, id).order("created_at", { ascending: false }),
      ]);
      if (l.error) throw l.error;
      const avaliacoes: any[] = r.data || [];
      const ids = [...new Set(avaliacoes.map((x) => x.user_id))];
      const { data: perfis } = ids.length ? await bd.from("perfis_publicos").select("id,full_name,avatar_url").in("id", ids) : { data: [] };
      const nomes = new Map<string, any>((perfis || []).map((x: any) => [x.id, x]));
      return { loja: l.data as any, seguidores: s.count || 0, avaliacoes: avaliacoes.map((x) => ({ ...x, perfil: nomes.get(x.user_id) })) };
    },
  });
};

const Escrever = ({ tipo, id, minha, fechar }: { tipo: Tipo; id: string; minha: any; fechar: () => void }) => {
  const d = DADOS[tipo];
  const { user } = useAuth();
  const qc = useQueryClient();
  const [nota, setNota] = useState<number>(minha?.rating || 0);
  const [texto, setTexto] = useState<string>(minha?.comment || "");
  const [ocupado, setOcupado] = useState(false);

  const enviar = async () => {
    if (!nota) { toast.error("Toca nas estrelas para dar a nota."); return; }
    setOcupado(true);
    const bd = (supabase as any).from(d.avaliacoes);
    const linha = { rating: nota, comment: texto.trim() || null };
    const { error } = minha ? await bd.update(linha).eq("id", minha.id) : await bd.insert({ ...linha, [d.coluna]: id, user_id: user!.id });
    setOcupado(false);
    if (error) { toast.error("Não deu para enviar. Tenta de novo."); return; }
    toast.success(minha ? "Avaliação atualizada" : "Obrigado pela avaliação");
    qc.invalidateQueries({ queryKey: ["perfil_loja", tipo, id] });
    qc.invalidateQueries({ queryKey: ["diretorio_lojas"] });
    fechar();
  };

  return (
    <div className="rounded-[6px] border border-[#F6D3B5] bg-[#FFF8F1] p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[14px] font-extrabold text-[#2B1A10]">{minha ? "Mudar a minha avaliação" : "Como foi comprar aqui?"}</p>
        <button onClick={fechar} aria-label="Fechar" className="w-8 h-8 flex items-center justify-center"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex gap-1.5 justify-center py-2">
        {[1, 2, 3, 4, 5].map((s) => (
          <button key={s} onClick={() => setNota(s)} aria-label={`${s} estrela${s > 1 ? "s" : ""}`} aria-pressed={nota === s} className="p-1">
            <Star className={`w-8 h-8 ${s <= nota ? "text-[#F5A623] fill-[#F5A623]" : "text-[#d8c7b3]"}`} />
          </button>
        ))}
      </div>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} rows={3} placeholder="Conta como correu (opcional)" aria-label="Comentário"
        className="w-full rounded-[6px] border border-[#E5DACB] bg-white p-2.5 text-[16px] md:text-[14px] resize-none focus:outline-none focus:border-[#F97316]" />
      <button onClick={enviar} disabled={ocupado} className="mt-2 w-full h-11 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold disabled:opacity-60">{ocupado ? "A enviar…" : "Enviar avaliação"}</button>
    </div>
  );
};

const PerfilLoja = ({ tipo }: { tipo: Tipo }) => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const d = DADOS[tipo];
  const { data, isLoading, isError, refetch } = useLoja(tipo, id);
  const { data: produtos = [], isLoading: aCarregar } = useProdutosDaLoja(d.coluna, id);
  const [aba, setAba] = useState<Aba>("Produtos");
  const [ordem, setOrdem] = useState<Ordem>("novos");
  const [procura, setProcura] = useState("");
  const [seccao, setSeccao] = useState("");
  const [quantos, setQuantos] = useState(24);
  const [estrelas, setEstrelas] = useState(0);
  const [aEscrever, setAEscrever] = useState(false);

  useEffect(() => {
    setAba("Produtos"); setProcura(""); setSeccao(""); setEstrelas(0); setAEscrever(false); setQuantos(24);
    if (id.length > 10) (supabase as any).rpc(d.visita, { [d.param]: id }).then(() => {});
  }, [id, tipo]);

  const { data: sigo = false } = useQuery({
    queryKey: ["sigo_loja", tipo, id, user?.id],
    enabled: !!user && id.length > 10,
    queryFn: async () => {
      const { data } = await (supabase as any).from(d.seguidores).select(d.coluna).eq(d.coluna, id).eq("user_id", user!.id).limit(1);
      return !!data?.length;
    },
  });

  const lista = useMemo(() => {
    const q = procura.trim().toLowerCase();
    const filtrados: P[] = produtos.filter((p) => naSeccao(p, seccao) && (!q || p.title.toLowerCase().includes(q)) && (ordem !== "desconto" || !!p.discount_percent));
    if (ordem === "vendidos") return [...filtrados].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));
    if (ordem === "barato") return [...filtrados].sort((a, b) => a.price - b.price);
    if (ordem === "desconto") return [...filtrados].sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0));
    return filtrados;
  }, [produtos, procura, ordem, seccao]);

  if (isLoading) {
    return (
      <div className="pdp-body mx-auto max-w-[1200px] px-3 md:px-6 pt-1 pb-10 animate-pulse">
        <div className="h-[140px] rounded-[6px] bg-[#F6F2EC]" />
        <div className="h-[120px] mt-2 rounded-[6px] bg-[#F6F2EC]" />
      </div>
    );
  }
  const loja = data?.loja;
  if (isError || !loja) {
    return (
      <div className="pdp-body mx-auto max-w-[600px] px-3 pt-8 pb-16 text-center">
        <Store className="w-12 h-12 mx-auto text-[#E8531F]" />
        <p className="mt-2 text-[17px] font-extrabold text-[#2B1A10]">{isError ? "Não conseguimos abrir esta loja" : "Esta loja não existe"}</p>
        <div className="mt-4 flex justify-center gap-2">
          {isError && <button onClick={() => refetch()} className="h-11 px-5 rounded-[4px] border border-[#E5DACB] text-[13px] font-extrabold">Tentar de novo</button>}
          <Link to="/vendedores" className="h-11 px-5 inline-flex items-center rounded-[4px] bg-[#F97316] text-white text-[13px] font-extrabold">Ver lojas</Link>
        </div>
      </div>
    );
  }

  const nome = semExemplo(loja.name || "Loja");
  const frase = semExemplo(loja.description || loja.bio || "").replace(/\s*Loja de exemplo do site de teste\./i, "");
  const capa = loja.banner_url || loja.cover_url;
  const zona = [loja.municipality_name, loja.city, loja.province].filter(Boolean)[0] || "";
  const avaliacoes = data!.avaliacoes;
  const nosProdutos = produtos.reduce((s, p) => s + Number(p.total_reviews || 0), 0);
  const nota = avaliacoes.length ? avaliacoes.reduce((s, r) => s + r.rating, 0) / avaliacoes.length
    : nosProdutos ? produtos.reduce((s, p) => s + Number(p.rating || 0) * Number(p.total_reviews || 0), 0) / nosProdutos : 0;
  const vendas = Math.max(Number(loja.total_sales) || 0, produtos.reduce((s, p) => s + Number(p.sales_count || 0), 0));
  const minha = avaliacoes.find((r) => r.user_id === user?.id);
  const dona = !!user && loja.user_id === user.id;
  const mostradas = estrelas ? avaliacoes.filter((r) => r.rating === estrelas) : avaliacoes;

  const seguir = async () => {
    if (!user) { navigate("/auth"); return; }
    const chave = ["sigo_loja", tipo, id, user.id];
    const bd = (supabase as any).from(d.seguidores);
    qc.setQueryData(chave, !sigo);
    const { error } = sigo ? await bd.delete().eq(d.coluna, id).eq("user_id", user.id) : await bd.insert({ [d.coluna]: id, user_id: user.id });
    if (error) toast.error("Não deu para guardar. Tenta de novo.");
    qc.invalidateQueries({ queryKey: chave });
    qc.invalidateQueries({ queryKey: ["perfil_loja", tipo, id] });
    qc.invalidateQueries({ queryKey: ["diretorio_lojas"] });
    qc.invalidateQueries({ queryKey: ["sigo_lojas"] });
  };

  const partilhar = async () => {
    try {
      if (navigator.share) await navigator.share({ title: nome, text: `Vê a loja ${nome} no Zangu`, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); toast.success("Ligação copiada"); }
    } catch (e: any) {
      if (e?.name !== "AbortError") toast.error("Não foi possível partilhar");
    }
  };

  const avaliar = () => {
    if (!user) { navigate("/auth"); return; }
    setAba("Avaliações"); setAEscrever(true);
  };

  const site = loja.website ? (/^https?:\/\//.test(loja.website) ? loja.website : `https://${loja.website}`) : "";

  return (
    <div className="pdp-body mx-auto max-w-[1200px] px-3 md:px-6 pt-1 pb-10">
      <div className="relative h-[140px] md:h-[220px] rounded-[6px] overflow-hidden" style={{ background: "linear-gradient(120deg,#6e2718,#cf7436)" }}>
        {capa && <img src={capa} alt="" className="w-full h-full object-cover" />}
        <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/vendedores"))} aria-label="Voltar" className="absolute top-2.5 left-2.5 w-9 h-9 rounded-full bg-white/95 shadow flex items-center justify-center"><ArrowLeft className="w-4 h-4" /></button>
        <button onClick={partilhar} aria-label="Partilhar a loja" className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/95 shadow flex items-center justify-center"><Share2 className="w-4 h-4" /></button>
      </div>

      <div className="relative -mt-7 mx-1.5 rounded-[6px] border border-[#EFE7DC] bg-white p-3.5 shadow-sm">
        <div className="flex gap-3">
          <Logo l={{ nome, logo: loja.logo_url }} className="w-[68px] h-[68px] -mt-9 rounded-[14px] border-[3px] border-white shadow text-[26px]" />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-1.5 text-[19px] md:text-[24px] font-extrabold leading-tight text-[#2B1A10]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              <span className="min-w-0">{nome}</span>
              {loja.is_verified && <BadgeCheck className="w-5 h-5 flex-shrink-0 text-[#0053E2]" aria-label="Loja verificada" />}
            </h1>
            <p className="text-[12.5px] text-gray-500">{tipo === "empresa" ? "Empresa" : "Vendedor"}{zona && ` · ${zona}`}{loja.is_verified && " · Verificada"}</p>
          </div>
        </div>
        {frase && <p className="mt-2 text-[13.5px] leading-snug text-[#5b5047]">{frase}</p>}

        <div className="mt-3 grid grid-cols-4 divide-x divide-[#F0E8DD] rounded-[6px] bg-[#FFF8F1] py-2 text-center">
          <button onClick={() => setAba("Avaliações")}>
            <span className="flex items-center justify-center gap-0.5 text-[16px] font-extrabold text-[#14100c]">{nota ? nota.toFixed(1) : "—"}{nota > 0 && <Star className="w-3.5 h-3.5 text-[#F5A623] fill-[#F5A623]" />}</span>
            <span className="block text-[10.5px] text-gray-500">{avaliacoes.length ? `${avaliacoes.length} opiniões` : nosProdutos ? "nos produtos" : "sem opiniões"}</span>
          </button>
          <button onClick={() => setAba("Produtos")}><span className="block text-[16px] font-extrabold text-[#14100c]">{produtos.length}</span><span className="block text-[10.5px] text-gray-500">produtos</span></button>
          <div><span className="block text-[16px] font-extrabold text-[#14100c]">{vendas}</span><span className="block text-[10.5px] text-gray-500">vendidos</span></div>
          <div><span className="block text-[16px] font-extrabold text-[#14100c]">{data!.seguidores}</span><span className="block text-[10.5px] text-gray-500">seguidores</span></div>
        </div>

        {!dona && (
          <div className="mt-2.5 flex gap-2">
            <button onClick={seguir} aria-pressed={sigo} className={`flex-1 h-11 rounded-[4px] text-[14px] font-extrabold flex items-center justify-center gap-1.5 border ${sigo ? "bg-[#E2F4E9] border-[#CDEBD9] text-[#0F5C34]" : "bg-[#F97316] border-[#F97316] text-white"}`}>
              {sigo ? <><Check className="w-4 h-4" /> A seguir</> : <><Plus className="w-4 h-4" /> Seguir</>}
            </button>
            <button onClick={avaliar} className="flex-1 h-11 rounded-full border border-[#E5DACB] text-[14px] font-extrabold text-[#3D1C08] flex items-center justify-center gap-1.5"><Pencil className="w-4 h-4" /> Avaliar</button>
          </div>
        )}
      </div>

      <div role="tablist" className="mt-2.5 grid grid-cols-3 gap-1 rounded-full bg-[#F6F2EC] p-1">
        {ABAS.map((a) => (
          <button key={a} role="tab" aria-selected={aba === a} onClick={() => setAba(a)} className={`h-10 rounded-full text-[13px] font-extrabold ${aba === a ? "bg-white text-[#2B1A10] shadow" : "text-[#8a6a4a]"}`}>{a}</button>
        ))}
      </div>

      {aba === "Produtos" && (
        <div className="mt-2.5">
          <label className="flex items-center gap-2 h-11 px-3.5 rounded-[4px] border border-[#E5DACB] bg-white">
            <Search className="w-4 h-4 text-[#8a6a4a]" />
            <input value={procura} onChange={(e) => { setProcura(e.target.value); setQuantos(24); }} placeholder="Procurar nesta loja" aria-label="Procurar nesta loja" className="flex-1 min-w-0 bg-transparent text-[16px] md:text-[14px] focus:outline-none" />
            {procura && <button onClick={() => setProcura("")} aria-label="Limpar"><X className="w-4 h-4" /></button>}
          </label>
          <Separadores produtos={produtos} escolhida={seccao} escolher={(s) => { setSeccao(s); setQuantos(24); }} />
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 py-2">
            {ORDENS.map((o) => (
              <button key={o.id} aria-pressed={ordem === o.id} onClick={() => { setOrdem(o.id); setQuantos(24); }}
                className={`flex-shrink-0 h-9 px-3.5 rounded-[4px] border text-[13px] whitespace-nowrap ${ordem === o.id ? "bg-[#2B1A10] border-[#2B1A10] text-white font-extrabold" : "bg-white border-[#E5DACB] text-[#3D1C08] font-semibold"}`}>{o.nome}</button>
            ))}
          </div>
          {aCarregar ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 animate-pulse">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[3/5] rounded-[6px] bg-[#F6F2EC]" />)}</div>
          ) : !lista.length ? (
            <p className="rounded-[6px] border border-[#EFE7DC] py-10 px-4 text-center text-[13.5px] text-gray-500">{produtos.length ? "Nada com esses filtros." : "Esta loja ainda não tem produtos."}</p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-2.5 gap-y-5">
                {lista.slice(0, quantos).map((p) => <Cartao key={p.id} p={p} grelha />)}
              </div>
              {lista.length > quantos && <button onClick={() => setQuantos(quantos + 24)} className="mt-5 mx-auto block h-11 px-8 rounded-[4px] border border-[#E5DACB] text-[14px] font-extrabold text-[#3D1C08]">Ver mais ({lista.length - quantos})</button>}
            </>
          )}
        </div>
      )}

      {aba === "Avaliações" && (
        <div className="mt-2.5 space-y-2.5 max-w-[700px] mx-auto">
          {aEscrever && !dona && <Escrever tipo={tipo} id={id} minha={minha} fechar={() => setAEscrever(false)} />}
          {avaliacoes.length > 0 && (
            <div className="rounded-[6px] border border-[#EFE7DC] p-3.5 flex gap-4">
              <div className="text-center">
                <p className="text-[34px] font-extrabold leading-none text-[#14100c]">{nota.toFixed(1)}</p>
                <Estrelas n={nota} />
                <p className="text-[11.5px] text-gray-500">{avaliacoes.length} {avaliacoes.length === 1 ? "opinião" : "opiniões"}</p>
              </div>
              <div className="flex-1 space-y-0.5">
                {[5, 4, 3, 2, 1].map((s) => {
                  const n = avaliacoes.filter((r) => r.rating === s).length;
                  return (
                    <button key={s} onClick={() => setEstrelas(estrelas === s ? 0 : s)} aria-pressed={estrelas === s} className={`w-full flex items-center gap-2 h-5 rounded px-1 text-[11.5px] ${estrelas === s ? "bg-[#FFF1E6] font-extrabold" : ""}`}>
                      <span className="w-2">{s}</span>
                      <span className="flex-1 h-1.5 rounded-full bg-[#F6F2EC]"><span className="block h-full rounded-full bg-[#F5A623]" style={{ width: `${(n / avaliacoes.length) * 100}%` }} /></span>
                      <span className="w-5 text-right text-gray-500">{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {!aEscrever && !dona && (
            <button onClick={avaliar} className="w-full h-11 rounded-[4px] border border-[#0053E2] text-[#0053E2] text-[13.5px] font-extrabold">{minha ? "Mudar a minha avaliação" : "Escrever uma avaliação"}</button>
          )}
          {!avaliacoes.length && (
            <p className="rounded-[6px] border border-[#EFE7DC] py-8 px-4 text-center text-[13.5px] text-gray-500">
              Ainda ninguém avaliou a loja.{nosProdutos > 0 && ` Os produtos dela têm ${nosProdutos} opiniões.`}
            </p>
          )}
          {mostradas.map((r) => (
            <article key={r.id} className="rounded-[6px] border border-[#EFE7DC] p-3">
              <div className="flex items-center gap-2.5">
                <Logo l={{ nome: r.perfil?.full_name || "Cliente", logo: r.perfil?.avatar_url || null }} className="w-9 h-9 rounded-full bg-[#FFF1E6] text-[14px]" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-extrabold text-[#2B1A10] truncate">{r.perfil?.full_name || "Cliente"}</p>
                  <Estrelas n={r.rating} className="w-3 h-3" />
                </div>
                <span className="text-[11px] text-gray-500">{new Date(r.created_at).toLocaleDateString("pt-PT")}</span>
              </div>
              {r.comment && <p className="mt-2 text-[13.5px] leading-snug text-[#3a322c]">{r.comment}</p>}
            </article>
          ))}
        </div>
      )}

      {aba === "Sobre" && (
        <div className="mt-2.5 max-w-[700px] mx-auto space-y-2.5">
          <div className="rounded-[6px] border border-[#EFE7DC] p-3.5">
            <p className="text-[14px] leading-relaxed text-[#3a322c]">{frase || "A loja ainda não escreveu sobre si."}</p>
          </div>
          <ul className="rounded-[6px] border border-[#EFE7DC] divide-y divide-[#F0E8DD] text-[13.5px]">
            {loja.created_at && <li className="flex items-center gap-3 p-3"><Clock className="w-4 h-4 text-[#E8531F]" /> No Zangu desde {new Date(loja.created_at).getFullYear()}</li>}
            {(loja.address || zona) && <li className="flex items-center gap-3 p-3"><MapPin className="w-4 h-4 flex-shrink-0 text-[#E8531F]" /> {[loja.address, zona].filter(Boolean).join(", ")}</li>}
            {loja.phone && <li><a href={`tel:${String(loja.phone).replace(/[^\d+]/g, "")}`} className="flex items-center gap-3 p-3 font-bold text-[#0053E2]"><Phone className="w-4 h-4" /> {loja.phone}</a></li>}
            {loja.email && <li><a href={`mailto:${loja.email}`} className="flex items-center gap-3 p-3 font-bold text-[#0053E2] break-all"><Mail className="w-4 h-4 flex-shrink-0" /> {loja.email}</a></li>}
            {site && <li><a href={site} target="_blank" rel="noreferrer noopener" className="flex items-center gap-3 p-3 font-bold text-[#0053E2] break-all"><Globe className="w-4 h-4 flex-shrink-0" /> {loja.website}</a></li>}
            {Number(loja.visits_count) > 0 && <li className="flex items-center gap-3 p-3"><Store className="w-4 h-4 text-[#E8531F]" /> {loja.visits_count} visitas à loja</li>}
          </ul>
          <div className="grid grid-cols-3 gap-2 text-center text-[12px] font-extrabold">
            {[["/entrega-frete", "Entrega"], ["/devolucoes", "Trocas"], [`/reportar-problema?tipo=vendedor&loja=${encodeURIComponent(nome)}`, "Denunciar"]].map(([para, n]) => (
              <Link key={n} to={para} className="h-11 rounded-[6px] border border-[#EFE7DC] flex items-center justify-center text-[#2B1A10]">{n}</Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PerfilLoja;
