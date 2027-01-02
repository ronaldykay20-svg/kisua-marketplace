import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { podeUsar } from "@/lib/consentimento";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, Volume2, VolumeX, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// ─────────────────────────────────────────────────────────────────────────
// Histórias das lojas, empresas e vendedores. Junta o que os vendedores
// publicaram nas últimas 24 horas (tabela seller_stories) com as novidades
// de cada loja tiradas dos próprios produtos (promoção, chegada e entrega
// grátis), para a fila estar sempre actualizada.
// ─────────────────────────────────────────────────────────────────────────

export interface ProdutoHistoria {
  id: string; title: string; price: number; old_price: number | null;
  discount_percent: number | null; image_url: string | null;
  seller_id: string | null; free_shipping: boolean | null;
}
export interface LojaHistoria { id: string; name: string; slug: string; logo_url: string | null }

interface Passo {
  id: string; tipo: "foto" | "video"; media: string; etiqueta: string; cor: string; quando: string;
  produto?: { id: string; title: string; price: number; old_price: number | null };
}
interface Grupo { id: string; nome: string; logo: string | null; passos: Passo[]; fundo: [string, string]; publicou: boolean }

const DURACAO = 5000;
const CHAVE = "historias_vistas";
const FUNDOS: [string, string][] = [
  ["#101f52", "#2f5fd0"], ["#3d1024", "#a93456"], ["#0e2f2c", "#1f7a6c"], ["#2b1a10", "#9a6331"],
  ["#2c1840", "#7b449c"], ["#161a26", "#6b5428"], ["#3a1604", "#c2520f"], ["#1f2a1c", "#566f38"],
];
const kz = (n: number) => `${Number(n).toLocaleString("pt-PT", { useGrouping: "always" } as any).replace(/[.\u00a0\u202f]/g, " ")} Kz`;
const semExemplo = (n: string) => n.replace(/\s*\(exemplo\)/i, "");
const eVideo = (u: string) => /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(u) || u.includes("/videos/");
const fundoDe = (id: string) => FUNDOS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % FUNDOS.length];
const haQuanto = (d: string) => {
  const m = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 60000));
  return m >= 60 ? `há ${Math.floor(m / 60)} h` : `há ${m} min`;
};
const lerVistas = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(CHAVE) || "{}"); } catch { return {}; }
};
const assinatura = (g: Grupo) => g.passos.map((p) => p.id).join("|");

function useGrupos(lojas: LojaHistoria[], products: ProdutoHistoria[], soDestas: boolean) {
  const { data: publicadas = [] } = useQuery({
    queryKey: ["home_historias"],
    staleTime: 60_000,
    refetchInterval: 120_000,
    queryFn: async () => {
      const desde = new Date(Date.now() - 24 * 3600_000).toISOString();
      const { data, error } = await (supabase as any)
        .from("seller_stories")
        .select("id,seller_id,image_url,created_at,sellers(id,name,logo_url),products(id,title,price,old_price)")
        .eq("is_active", true).gte("created_at", desde)
        .order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      return (data || []) as any[];
    },
  });

  return useMemo(() => {
    const mapa = new Map<string, Grupo>();
    const grupo = (id: string, nome: string, logo: string | null) => {
      let g = mapa.get(id);
      if (!g) { g = { id, nome: semExemplo(nome), logo, passos: [], fundo: fundoDe(id), publicou: false }; mapa.set(id, g); }
      return g;
    };

    publicadas.forEach((s) => {
      if (!s.sellers || !s.image_url) return;
      if (soDestas && !lojas.some((l) => l.id === s.seller_id)) return;
      const g = grupo(s.seller_id, s.sellers.name, s.sellers.logo_url);
      g.publicou = true;
      g.passos.push({
        id: s.id, tipo: eVideo(s.image_url) ? "video" : "foto", media: s.image_url,
        etiqueta: "Publicado agora", cor: "#F97316", quando: haQuanto(s.created_at), produto: s.products || undefined,
      });
    });

    lojas.forEach((l) => {
      const meus = products.filter((p) => p.seller_id === l.id && p.image_url);
      if (!meus.length) return;
      const g = grupo(l.id, l.name, l.logo_url);
      const usados = new Set<string>();
      const junta = (p: ProdutoHistoria | undefined, etiqueta: string, cor: string) => {
        if (!p || usados.has(p.id)) return;
        usados.add(p.id);
        g.passos.push({ id: p.id, tipo: "foto", media: p.image_url!, etiqueta, cor, quando: "hoje", produto: p });
      };
      const promo = [...meus].filter((p) => p.discount_percent).sort((a, b) => b.discount_percent! - a.discount_percent!)[0];
      if (promo) junta(promo, `Promoção -${promo.discount_percent}%`, "#E62E3C");
      junta(meus.find((p) => !usados.has(p.id)), "Acabou de chegar", "#F97316");
      const gratis = meus.find((p) => p.free_shipping && !usados.has(p.id));
      if (gratis) junta(gratis, "Entrega grátis", "#158A4A");
      else junta([...meus].sort((a, b) => a.price - b.price).find((p) => !usados.has(p.id)), "Preço baixo", "#0053E2");
    });

    return [...mapa.values()];
  }, [publicadas, lojas, products, soDestas]);
}

// ── Ecrã cheio ───────────────────────────────────────────────────────────
const Visor = ({ grupos, inicio, onVista, onFechar }: {
  grupos: Grupo[]; inicio: number; onVista: (g: Grupo) => void; onFechar: () => void;
}) => {
  const navigate = useNavigate();
  const [pos, setPos] = useState({ g: inicio, p: 0 });
  const [prog, setProg] = useState(0);
  const [mudo, setMudo] = useState(true);
  const parado = useRef(false);
  const toque = useRef<{ t: number; x: number; y: number } | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  const grupo = grupos[pos.g] || grupos[0];
  const passo = grupo.passos[pos.p] || grupo.passos[0];

  const seguinte = useCallback(() => {
    setProg(0);
    if (pos.p < grupo.passos.length - 1) setPos({ g: pos.g, p: pos.p + 1 });
    else if (pos.g < grupos.length - 1) setPos({ g: pos.g + 1, p: 0 });
    else onFechar();
  }, [pos, grupo, grupos.length, onFechar]);

  const anterior = useCallback(() => {
    setProg(0);
    if (pos.p > 0) setPos({ g: pos.g, p: pos.p - 1 });
    else if (pos.g > 0) setPos({ g: pos.g - 1, p: 0 });
    else if (video.current) video.current.currentTime = 0;
  }, [pos]);

  useEffect(() => { onVista(grupo); }, [grupo, onVista]);

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
      if (e.key === "ArrowRight") seguinte();
      if (e.key === "ArrowLeft") anterior();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [seguinte, anterior, onFechar]);

  // Relógio das fotografias (o vídeo avança com o próprio tempo)
  useEffect(() => {
    if (passo.tipo !== "foto") return;
    const id = window.setInterval(() => { if (!parado.current) setProg((v) => Math.min(1, v + 50 / DURACAO)); }, 50);
    return () => window.clearInterval(id);
  }, [passo.id, passo.tipo]);

  useEffect(() => { if (passo.tipo === "foto" && prog >= 1) seguinte(); }, [prog, passo.tipo, seguinte]);

  const baixar = (e: React.PointerEvent) => {
    toque.current = { t: Date.now(), x: e.clientX, y: e.clientY };
    parado.current = true; video.current?.pause();
  };
  const levantar = (e: React.PointerEvent) => {
    parado.current = false; video.current?.play().catch(() => {});
    const i = toque.current; toque.current = null;
    if (!i) return;
    const dx = e.clientX - i.x, dy = e.clientY - i.y;
    if (dy > 70 && Math.abs(dy) > Math.abs(dx)) return onFechar();
    if (Math.abs(dx) > 50) return dx < 0 ? seguinte() : anterior();
    if (Date.now() - i.t > 350) return; // segurou só para parar
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.32) anterior(); else seguinte();
  };

  const ver = (para: string) => navigate(para, { replace: true });
  const prod = passo.produto;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`História de ${grupo.nome}`}
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/95">
      <button aria-label="Anterior" onClick={anterior} className="hidden md:flex mr-3 w-11 h-11 rounded-full bg-white/15 text-white items-center justify-center"><ChevronLeft className="w-6 h-6" /></button>
      <div className="relative flex flex-col w-full h-full md:w-[420px] md:h-[min(760px,94vh)] md:rounded-xl overflow-hidden text-white select-none"
        style={{ background: `linear-gradient(165deg, ${grupo.fundo[0]}, ${grupo.fundo[1]})` }}>
        <div className="flex gap-1 px-3 pt-[max(10px,env(safe-area-inset-top))]">
          {grupo.passos.map((x, i) => (
            <span key={x.id} className="flex-1 h-[3px] rounded-full bg-white/30 overflow-hidden">
              <span className="block h-full bg-white" style={{ width: `${i < pos.p ? 100 : i === pos.p ? prog * 100 : 0}%` }} />
            </span>
          ))}
        </div>

        <div className="relative z-20 flex items-center gap-2.5 px-3 pt-2.5">
          <img src={grupo.logo || "/placeholder.svg"} alt="" className="w-9 h-9 rounded-full object-cover border-2 border-white/70" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[14px] font-extrabold truncate">{grupo.nome}</p>
            <p className="text-[11px] text-white/75">{passo.quando}</p>
          </div>
          {passo.tipo === "video" && (
            <button aria-label={mudo ? "Ligar o som" : "Desligar o som"} onClick={() => setMudo(!mudo)} className="w-10 h-10 flex items-center justify-center">
              {mudo ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          )}
          <button aria-label="Fechar" onClick={onFechar} className="w-10 h-10 flex items-center justify-center"><X className="w-6 h-6" /></button>
        </div>

        <div className="relative flex-1 min-h-0 flex flex-col items-center justify-center px-4 gap-3">
          {passo.tipo === "video" ? (
            <video key={passo.id} ref={video} src={passo.media} autoPlay playsInline muted={mudo}
              onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProg(v.currentTime / v.duration); }}
              onEnded={seguinte} className="absolute inset-0 w-full h-full object-contain" />
          ) : (
            <>
              <span className="px-3 py-1.5 rounded-md text-[15px] font-extrabold uppercase tracking-wide shadow-lg" style={{ background: passo.cor }}>{passo.etiqueta}</span>
              <span className="block w-[min(100%,48vh)] aspect-square rounded-lg bg-white overflow-hidden shadow-2xl">
                <img src={passo.media} alt={prod?.title || ""} draggable={false} className="w-full h-full object-contain" />
              </span>
            </>
          )}
          <div className="absolute inset-0 z-10 touch-none cursor-pointer" onPointerDown={baixar} onPointerUp={levantar}
            onPointerCancel={() => { parado.current = false; toque.current = null; }} />
        </div>

        <div className="relative z-20 px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]">
          {prod && (
            <>
              <p className="text-[14px] leading-snug line-clamp-2">{prod.title}</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-[24px] font-extrabold leading-none">{kz(prod.price)}</span>
                {prod.old_price && <span className="text-[13px] text-white/70 line-through">{kz(prod.old_price)}</span>}
              </p>
            </>
          )}
          <div className="mt-3 flex gap-2">
            {prod && <button onClick={() => ver(`/produto/${prod.id}`)} className="flex-1 h-12 rounded-md bg-[#F97316] text-[15px] font-extrabold">Ver produto</button>}
            <button onClick={() => ver(`/vendedor/${grupo.id}`)} className="flex-1 h-12 rounded-md border-2 border-white/80 text-[15px] font-bold">Ver loja</button>
          </div>
        </div>
      </div>
      <button aria-label="Seguinte" onClick={seguinte} className="hidden md:flex ml-3 w-11 h-11 rounded-full bg-white/15 text-white items-center justify-center"><ChevronRight className="w-6 h-6" /></button>
    </div>,
    document.body,
  );
};

// ── Fila de histórias ────────────────────────────────────────────────────
// soVisor: sem a fila de círculos; só abre a história pedida (navigate com state.historia)
const Historias = ({ lojas, products, className = "", soDestas = false, soVisor = false }: { lojas: LojaHistoria[]; products: ProdutoHistoria[]; className?: string; soDestas?: boolean; soVisor?: boolean }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const grupos = useGrupos(lojas, products, soDestas);
  const [vistas, setVistas] = useState(lerVistas);
  // A ordem só muda na próxima visita, para a fila não saltar enquanto se vê
  const vistasAoEntrar = useRef(vistas);

  const ordem = useMemo(() => {
    const vista = (g: Grupo) => vistasAoEntrar.current[g.id] === assinatura(g);
    return [...grupos].sort((a, b) => Number(vista(a)) - Number(vista(b)) || Number(b.publicou) - Number(a.publicou));
  }, [grupos]);

  const aberta: string | undefined = (location.state as any)?.historia;
  const inicio = ordem.findIndex((g) => g.id === aberta);
  const abrir = (id: string) => navigate(location.pathname + location.search, { state: { historia: id } });
  const fechar = useCallback(() => navigate(-1), [navigate]);
  const marcar = useCallback((g: Grupo) => {
    setVistas((v) => {
      if (v[g.id] === assinatura(g)) return v;
      const novo = { ...v, [g.id]: assinatura(g) };
      if (podeUsar("personalizacao")) try { localStorage.setItem(CHAVE, JSON.stringify(novo)); } catch { /* sem armazenamento */ }
      return novo;
    });
  }, []);

  const publicar = async () => {
    if (!user) return navigate("/auth");
    const { data } = await supabase.from("sellers").select("id").eq("user_id", user.id).maybeSingle();
    navigate(data ? "/painel-vendedor?tab=stories" : "/criar-loja");
  };

  if (soVisor) return inicio >= 0 ? <Visor grupos={ordem} inicio={inicio} onVista={marcar} onFechar={fechar} /> : null;

  return (
    <section aria-label="Histórias das lojas" className={className}>
      <div className="flex gap-2.5 md:gap-4 md:justify-between overflow-x-auto scrollbar-hide -mx-3 px-3 md:mx-0 md:px-0 py-1">
        <button onClick={publicar} className="flex-shrink-0 w-[72px] md:w-[92px] flex flex-col items-center">
          <span className="flex w-[66px] h-[66px] md:w-[84px] md:h-[84px] rounded-full border-2 border-dashed border-[#F97316] bg-[#FFF6E9] items-center justify-center">
            <Plus className="w-6 h-6 text-[#F97316]" />
          </span>
          <span className="mt-1.5 text-[11px] md:text-[12px] font-semibold leading-tight text-center text-[#3D1C08]">Publicar história</span>
        </button>
        {ordem.map((g) => {
          const vista = vistas[g.id] === assinatura(g);
          const promo = g.passos.find((p) => p.etiqueta.startsWith("Promoção"));
          const selo = g.publicou ? { t: "NOVO", c: "#F97316" } : promo ? { t: promo.etiqueta.replace("Promoção ", ""), c: "#E62E3C" } : null;
          return (
            <button key={g.id} onClick={() => abrir(g.id)} className="flex-shrink-0 w-[72px] md:w-[92px] flex flex-col items-center active:scale-95 transition-transform">
              <span className="relative block w-[66px] h-[66px] md:w-[84px] md:h-[84px] rounded-full p-[3px]"
                style={{ background: vista ? "#D8D2CB" : "conic-gradient(from 210deg, #F97316, #E62E3C, #FFB020, #F97316)" }}>
                <span className="block w-full h-full rounded-full border-2 border-white overflow-hidden bg-white">
                  <img src={g.logo || "/placeholder.svg"} alt="" className="w-full h-full object-cover" />
                </span>
                {selo && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-px rounded border border-white text-[9.5px] font-extrabold text-white whitespace-nowrap" style={{ background: selo.c }}>{selo.t}</span>}
              </span>
              <span className="mt-1.5 text-[11px] md:text-[12px] leading-tight text-center text-gray-800 line-clamp-2">{g.nome}</span>
            </button>
          );
        })}
      </div>
      {inicio >= 0 && <Visor grupos={ordem} inicio={inicio} onVista={marcar} onFechar={fechar} />}
    </section>
  );
};

export default Historias;
