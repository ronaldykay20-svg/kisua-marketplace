import { pedirContacto } from "@/components/auth/CompraRapida";
import { opcaoEmFalta } from "@/lib/opcoes";
import Carro from "@/components/Carro";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft, Heart, Share2, ShoppingCart, Star, Truck, Shield,
  MapPin, ChevronRight, Minus, Plus, Store, MessageCircle,
  Send, Loader2, ShieldCheck, X, Building2, Check,
  LayoutGrid, Flame, Package, 
  Play, RotateCcw, Wallet, BadgeCheck, Search,
  Scale, ThumbsUp, Palette, Shirt, Ruler, Tag,
} from "lucide-react";
import zanguLogo from "@/assets/navbar/zangu-logo.webp";
import { useState, useRef, useEffect, useCallback, type ReactNode } from "react";
import { createPortal } from "react-dom";
import LinhaCheia from "@/components/LinhaCheia";
import { useColunas } from "@/hooks/useColunas";
import { useDeviceLayout } from "@/hooks/useDeviceLayout";
import { allProducts } from "@/data/products";
import { useProduct } from "@/hooks/useSupabaseData";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { hasAnalyticsConsent } from "@/lib/analytics";
import { useAddToCart } from "@/hooks/useCartActions";
import { useFavorites } from "@/hooks/useFavorites";
import { useProductViewers } from "@/hooks/useProductViewers";
import { toast } from "sonner";
import { trackViewedProduct, getViewedProducts } from "@/lib/recentBrowsing";
import { useCategoryTracking } from "@/hooks/useCategoryTracking";
import navegarCategoriasBtnImg from "@/assets/product-buttons/navegar-categorias-btn.webp";
import comprarBtnImg from "@/assets/product-buttons/comprar-btn.webp";
import carrinhoBtnImg from "@/assets/product-buttons/carrinho-btn.webp";
import verLojaBtnImg from "@/assets/product-buttons/ver-loja-btn-recorte.webp";
import freteGratisImg from "@/assets/product-badges/frete-gratis.webp";
import badgeGarantiaImg from "@/assets/product-badges/garantia.webp";
import faixaOfertaImg from "@/assets/product-page/faixa-oferta.webp";
import whatsappBtnImg from "@/assets/product-page/whatsapp-btn.webp";
import whatsappIconImg from "@/assets/product-page/whatsapp-icone.webp";
import entregaMotaImg from "@/assets/product-page/entrega-mota.webp";
import semAvaliacoesImg from "@/assets/product-page/sem-avaliacoes.webp";
import megafoneImg from "@/assets/product-page/megafone.webp";
import rating0Img from "@/assets/product-badges/rating-0.webp";
import rating05Img from "@/assets/product-badges/rating-0-5.webp";
import rating1Img from "@/assets/product-badges/rating-1.webp";
import rating15Img from "@/assets/product-badges/rating-1-5.webp";
import rating2Img from "@/assets/product-badges/rating-2.webp";
import rating25Img from "@/assets/product-badges/rating-2-5.webp";
import rating3Img from "@/assets/product-badges/rating-3.webp";
import rating35Img from "@/assets/product-badges/rating-3-5.webp";
import rating4Img from "@/assets/product-badges/rating-4.webp";
import rating45Img from "@/assets/product-badges/rating-4-5.webp";
import rating5Img from "@/assets/product-badges/rating-5.webp";
import badgeEnvioImg from "@/assets/product-badges/envio.webp";
import badgePagamentoImg from "@/assets/product-badges/pagamento.webp";
import badgeSuporteImg from "@/assets/product-badges/suporte.webp";
import badgeDevolucaoImg from "@/assets/product-badges/devolucao.webp";
import payTelemovelImg from "@/assets/payment-methods/telemovel.webp";
import payMulticaixaImg from "@/assets/payment-methods/multicaixa.webp";
import payEntregaImg from "@/assets/payment-methods/entrega_pgto.webp";
import VideoPagina from "@/components/VideoPagina";

// ─── Kisua Design Tokens ─────────────────────────────────────────────────────
// Identidade própria do Kisua: "Ink" (petróleo profundo, inspirado na baía de
// Luanda ao entardecer) como cor de marca, e "Flame" (laranja-vermelho vivo,
// energia de mercado) reservado só para ação/urgência. Nada de bege+terracota
// genérico — essa combinação é o "default" de qualquer gerador de IA.
const N = {
  ink:       "#0E4F4F",              // marca — títulos, cabeçalho, texto de destaque
  inkDark:   "#0A3A3A",              // hover/pressed do ink
  inkLight:  "rgba(14,79,79,0.08)",  // fundos suaves com a cor de marca
  flame:     "#E8531F",              // CTA — comprar, preço, urgência
  flameLight:"rgba(232,83,31,0.10)",
  palm:      "#1F8A5C",              // sucesso/verificado
  paper:     "#FBF8F3",              // fundo alternado entre secções
  cream:     "#FEF7EE",              // mesmo creme do fundo das imagens de ícones — as imagens fundem-se com o cartão
  ink900:    "#101B1B",              // texto principal
  // legado (mantido para não partir nada que ainda referencie N.brown/N.accent)
  brown:     "#0E4F4F",
  sand:      "#D4B896",
  sandDark:  "#B8956A",
  brownLight:"rgba(14,79,79,0.08)",
  accent:    "#E8531F",
};

const display = { fontFamily: "'Space Grotesk', sans-serif" };

// Imagens das estrelas (feitas pelo Ronaldo), de meia em meia estrela.
const RATING_IMGS = [rating0Img, rating05Img, rating1Img, rating15Img, rating2Img, rating25Img, rating3Img, rating35Img, rating4Img, rating45Img, rating5Img];
const ratingImg = (r: number) => RATING_IMGS[Math.max(0, Math.min(10, Math.round((Number(r) || 0) * 2)))];

// Título de secção no estilo das imagens do Ronaldo: faixa creme com o megafone
// 3D à esquerda, o título em castanho e uma linha laranja até ao fim.
const SectionTitle = ({ children, right, className = "" }: { children: ReactNode; right?: ReactNode; className?: string }) => (
  <div className={`flex items-center gap-2 rounded-xl pl-1 pr-3 py-1 mb-3 ${className}`} style={{ background: "#FDF6E6" }}>
    <img src={megafoneImg} alt="" className="h-9 w-auto flex-shrink-0 rounded-lg" draggable={false} />
    <p className="text-[16px] font-extrabold leading-tight whitespace-nowrap" style={{ color: "#2B1A10", ...display }}>{children}</p>
    <span className="h-[3px] flex-1 min-w-[16px] rounded-full" style={{ background: "#F97316" }} />
    {right}
  </div>
);

const fmt = (n: number) =>
  Number(n).toLocaleString("pt-AO").replace(/,/g, ".") + " Kz";

const FALLBACK_IMG = "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop";

const conditionLabels: Record<string, string> = {
  new: "Novo", like_new: "Como novo", good: "Bom estado",
  used: "Usado", refurbished: "Recondicionado",
};

// ─── Minimal Related Card — layout "à la Amazon" ───────────────────────────────
// Intervalo de entrega real: hoje até daqui a 3 dias (datas de calendário, não inventadas).
const formatDeliveryRange = (): string => {
  const start = new Date();
  const end = new Date();
  end.setDate(end.getDate() + 3);
  const startMonth = new Intl.DateTimeFormat("pt-PT", { month: "long" }).format(start);
  const endMonth = new Intl.DateTimeFormat("pt-PT", { month: "long" }).format(end);
  return startMonth === endMonth
    ? `de ${start.getDate()} a ${end.getDate()} de ${startMonth}`
    : `de ${start.getDate()} de ${startMonth} a ${end.getDate()} de ${endMonth}`;
};
const pickDeliveryLine = (p: any): { bold: string; rest: string } => ({
  bold: formatDeliveryRange(),
  rest: p.free_shipping ? " · frete grátis" : " · frete pago",
});
// Estado do produto — usa exatamente o que o vendedor escreveu (badge livre, ex.: "HOT", "Promo")
// e só recorre à condição (Novo, Usado, ...) quando não há badge definido.
const pickStatusLabel = (p: any): string | null => {
  if (p.badge && String(p.badge).trim()) return String(p.badge).trim();
  if (p.condition) return conditionLabels[p.condition] || p.condition;
  return null;
};

const MinimalProductCard = ({ product, onClick }: { product: any; onClick?: () => void }) => {
  const delivery = pickDeliveryLine(product);
  const status = pickStatusLabel(product);
  const isHot = status?.toUpperCase() === "HOT";
  return (
    <div onClick={onClick} className="cursor-pointer group flex flex-col flex-shrink-0" style={{ width: 180 }}>
      <div className="w-full rounded-[4px] overflow-hidden" style={{ aspectRatio: "1/1", background: "#f5f5f5" }}>
        <img src={product.image} alt={product.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
      </div>
      <p className="text-[15px] font-bold leading-snug line-clamp-3 mt-2 tracking-tight" style={{ color: "#0066C0" }}>{product.title}</p>

      {/* Estrelas — sempre visíveis; preenchidas conforme a avaliação real (0 = todas por preencher, honesto e nunca inventado) */}
      <div className="flex items-center gap-1 mt-1.5">
        <div className="flex gap-0.5">
          {Array.from({ length: 5 }).map((_, i) => {
            const filled = i < Math.round(product.rating || 0);
            return (
              <Star
                key={i}
                strokeWidth={1.5}
                className={`w-[18px] h-[18px] ${filled ? "text-amber-400" : "text-gray-300"}`}
                style={filled ? { fill: "#fbbf24" } : { fill: "#fff" }}
              />
            );
          })}
        </div>
        {product.total_reviews > 0 ? (
          <span className="text-xs font-medium text-gray-500">{product.total_reviews}</span>
        ) : (
          <span className="text-xs font-medium text-gray-400">Novo</span>
        )}
      </div>

      <div className="flex items-baseline gap-2 mt-1.5 flex-wrap">
        {product.discountPercent > 0 && (
          <span className="text-sm font-extrabold" style={{ color: N.accent }}>-{product.discountPercent}%</span>
        )}
        <span className="text-xl font-black tracking-tight" style={{ color: "#111" }}>{product.price}</span>
      </div>
      {product.oldPrice && (
        <p className="text-xs text-gray-500 mt-0.5">De: <span className="line-through">{product.oldPrice}</span></p>
      )}
      {status && (
        <p className="text-xs font-bold mt-1.5 flex items-center gap-1" style={{ color: isHot ? N.flame : "#0E4F4F" }}>
          {isHot && <Flame className="w-3 h-3" />}
          {status}
        </p>
      )}
      <p className="text-xs text-gray-700 mt-0.5 leading-snug">
        <span className="font-bold">{delivery.bold}</span>{delivery.rest}
      </p>
      {/* Mais linhas de informação real (condição, frete, stock) — só aparecem quando o dado existe */}
      {(product.condition || product.free_shipping || typeof product.stock === "number") && (
        <p className="text-[11px] text-gray-500 mt-1 leading-snug">
          {[
            product.condition ? (conditionLabels[product.condition] || product.condition) : null,
            product.free_shipping ? "Frete grátis" : null,
            typeof product.stock === "number" && product.stock > 0 ? `${product.stock} em stock` : null,
            typeof product.stock === "number" && product.stock === 0 ? "Esgotado" : null,
          ].filter(Boolean).join(" · ")}
        </p>
      )}
    </div>
  );
};

// ─── Tracking ─────────────────────────────────────────────────────────────────
const useProductTracking = () => {
  const { user } = useAuth();
  const trackEvent = useCallback(async (
    productId: string,
    eventType: "view"|"card_tap"|"add_to_cart"|"buy_now"|"favorite"|"share"|"image_zoom"|"variant_select"|"review_read"|"seller_view",
    metadata: Record<string, any> = {}
  ) => {
    // Respeita a escolha de cookies da pessoa — se ela rejeitou analytics,
    // não gravamos nada, tal como o resto do site já faz.
    if (!hasAnalyticsConsent()) return;
    try {
      const sessionId = sessionStorage.getItem("kw_session_id") || (() => {
        const id = `sess_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        sessionStorage.setItem("kw_session_id", id); return id;
      })();
      const { error } = await (supabase as any).from("product_tracking_events").insert({
        product_id: productId, event_type: eventType, user_id: user?.id || null, session_id: sessionId,
        metadata: { ...metadata, user_agent: navigator.userAgent, screen_width: window.innerWidth, platform: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop", timestamp: new Date().toISOString(), url: window.location.href },
      });
      if (error) console.error("Falha ao gravar evento de tracking:", error);
    } catch (err) {
      console.error("Falha ao gravar evento de tracking:", err);
    }
  }, [user?.id]);
  return { trackEvent };
};

// ─── Zoom Lightbox ─────────────────────────────────────────────────────────────
// Ecrã inteiro, desliza com o dedo (scroll nativo com "snap", fluido mesmo em
// Androids mais fracos) e toque duplo para ampliar 2,5×; ampliada, a foto
// arrasta-se com o dedo para ver os detalhes.
const ZoomLightbox = ({ images, index, onClose, onChange, onShare }: { images: { url: string; type: string }[]; index: number; onClose: () => void; onChange: (i: number) => void; onShare: () => void }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const lastTap = useRef(0);

  // Abre na foto certa, sem animação
  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = index * el.clientWidth;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const el = trackRef.current;
    if (!el || zoomed) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) onChange(i);
  };

  const goTo = (i: number) => {
    setZoomed(false);
    trackRef.current?.scrollTo({ left: i * (trackRef.current?.clientWidth || 0), behavior: "smooth" });
  };

  const handleTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      const box = e.currentTarget;
      const rect = box.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / rect.width;
      const fy = (e.clientY - rect.top) / rect.height;
      setZoomed(z => {
        const next = !z;
        if (next) requestAnimationFrame(() => {
          box.scrollLeft = fx * box.scrollWidth - rect.width / 2;
          box.scrollTop = fy * box.scrollHeight - rect.height / 2;
        });
        return next;
      });
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 flex-shrink-0" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
        <button onClick={onClose} aria-label="Fechar" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center"><X className="w-5 h-5 text-white" /></button>
        <span className="text-white/80 text-sm font-semibold tabular-nums">{index + 1} / {images.length}</span>
        <button onClick={onShare} aria-label="Partilhar" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center"><Share2 className="w-4 h-4 text-white" /></button>
      </div>
      <div ref={trackRef} onScroll={onScroll}
        className={`flex-1 flex scrollbar-hide ${zoomed ? "overflow-hidden" : "overflow-x-auto snap-x snap-mandatory"}`}
        style={{ overscrollBehavior: "contain" }}>
        {images.map((img, i) => (
          <div key={i} className="w-full h-full flex-shrink-0 snap-center snap-always flex items-center justify-center">
            {img.type === "video"
              ? <video src={img.url} controls playsInline className="max-w-full max-h-full" />
              : (
                <div onClick={handleTap}
                  className={`w-full h-full ${zoomed && i === index ? "overflow-auto" : "overflow-hidden flex items-center justify-center"}`}>
                  <img src={img.url} alt="" draggable={false}
                    className={zoomed && i === index ? "max-w-none" : "max-w-full max-h-full object-contain"}
                    style={zoomed && i === index ? { width: "250%", height: "auto" } : undefined} />
                </div>
              )}
          </div>
        ))}
      </div>
      <p className="text-center text-white/50 text-[11px] pt-2">{zoomed ? "Toque duas vezes para voltar" : "Toque duas vezes para ampliar"}</p>
      {images.length > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto scrollbar-hide px-4 py-4 flex-shrink-0" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          {images.map((img, i) => (
            <button key={i} onClick={() => goTo(i)} aria-label={`Foto ${i + 1}`}
              className="relative flex-shrink-0 w-12 h-12 rounded-md overflow-hidden transition-all"
              style={{ outline: i === index ? "2px solid #fff" : "none", opacity: i === index ? 1 : 0.45 }}>
              {img.type === "video"
                ? <><video src={img.url} muted preload="metadata" className="w-full h-full object-cover" /><Play className="absolute inset-0 m-auto w-4 h-4 text-white" /></>
                : <img src={img.url} alt="" className="w-full h-full object-cover" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Cartão da grelha "Também pode gostar" ────────────────────────────────────
// Largura fluida (ocupa a coluna da grelha), foto grande, preço em destaque.
// Só mostra o que existe de facto: desconto, preço antigo, vendas e frete grátis
// aparecem apenas quando o produto tem esses dados.
// Cartão da grelha sem fim, no estilo do AliExpress (modelo do Ronaldo): foto grande, preço,
// promoção, etiquetas, vendidos + nota e título numa linha. Cada linha só aparece quando há dados.
const ProductGridCard = ({ product, onClick, onAdd }: { product: any; onClick: () => void; onAdd: () => void }) => {
  const red = "#E62E3C";
  const promo = product.discountPercent > 0;
  return (
    <div className="relative flex flex-col min-w-0">
    <div className="absolute inset-x-0 top-0 pointer-events-none" style={{ aspectRatio: "1/1" }}>
    <button onClick={product.options?.hasOptions ? onClick : onAdd} aria-label={product.options?.hasOptions ? "Ver opções" : "Adicionar ao carrinho"}
      className="pointer-events-auto absolute right-2 bottom-2 z-10 w-10 h-10 rounded-full bg-white shadow-[0_3px_10px_rgba(60,30,5,0.22)] flex items-center justify-center active:scale-90 transition-transform">
      <Carro tipo="juntar" className="h-[23px]" />
    </button>
    </div>
    <button onClick={onClick} className="text-left flex flex-col min-w-0 active:scale-[0.98] transition-transform">
      <div className="w-full rounded-lg overflow-hidden" style={{ aspectRatio: "1/1", background: "#F5F5F5" }}>
        <img src={product.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover mix-blend-multiply" />
      </div>
      <span className="mt-1.5 w-full line-clamp-2 text-[13px] leading-snug text-gray-800">{product.title}</span>
      <span className="mt-1 flex items-baseline gap-1.5 flex-wrap">
        <span className="text-[17px] font-extrabold leading-none whitespace-nowrap" style={{ color: red }}>{product.price}</span>
        {product.oldPrice && <span className="text-[11px] leading-none text-gray-400 line-through whitespace-nowrap">{product.oldPrice}</span>}
        {promo && <span className="text-[11px] font-bold leading-none px-1 py-0.5 rounded" style={{ color: red, background: "#FDECEE" }}>-{product.discountPercent}%</span>}
      </span>
      <span className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[11px] leading-none text-gray-500">
        {product.rating > 0 && product.total_reviews > 0 && (
          <span><span style={{ color: "#F5A623" }}>★</span> {Number(product.rating).toFixed(1)} <span style={{ color: LINK }}>({product.total_reviews})</span></span>
        )}
        {product.salesCount > 0 && <span>{product.salesCount} vendido(s)</span>}
        <span className="px-1 py-0.5 rounded font-semibold" style={{ background: "#FFF3C4", color: "#6B4E00" }}>Pague na entrega</span>
        {product.free_shipping && <span className="font-semibold" style={{ color: "#1F8A4C" }}>Frete grátis</span>}
      </span>
    </button>
    </div>
  );
};

// Acordeão (abre/fecha ao tocar), como os da Walmart.
const Accordion = ({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) => (
  <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
    <button onClick={onToggle} className="w-full flex items-center justify-between px-4 py-3.5 text-left">
      <span className="text-[14.5px] font-semibold text-gray-900">{title}</span>
      <ChevronRight className="w-4 h-4 text-gray-500 transition-transform duration-200" style={{ transform: open ? "rotate(-90deg)" : "rotate(90deg)" }} />
    </button>
    {open && <div className="px-4 pb-4">{children}</div>}
  </div>
);

// Descrição com texto corrido, títulos (linhas que acabam em ":") e listas ("• ").
const RichDescription = ({ text, colunas }: { text: string; colunas?: boolean }) => {
  const blocks: { type: "h" | "p" | "ul"; items: string[] }[] = [];
  String(text).split("\n").map(l => l.trim()).filter(Boolean).forEach(l => {
    if (l.startsWith("•")) {
      const item = l.slice(1).trim(); const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(item); else blocks.push({ type: "ul", items: [item] });
    } else blocks.push({ type: l.endsWith(":") && l.length < 60 ? "h" : "p", items: [l.replace(/:$/, "")] });
  });
  const desenhar = (b: (typeof blocks)[number], i: number) => b.type === "h"
    ? <h3 key={i} className={colunas ? "text-[13.5px] font-bold text-gray-900 mt-2.5 first:mt-0 mb-0.5" : "text-[15px] font-bold text-gray-900 mt-4 mb-1"}>{b.items[0]}</h3>
    : b.type === "ul"
      ? <ul key={i} className={colunas ? "list-disc pl-4" : "list-disc pl-5 space-y-1"}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
      : <p key={i} className="mt-2 first:mt-0">{b.items[0]}</p>;

  if (colunas) {
    // Cada título fica junto do seu texto; as colunas equilibram-se sozinhas
    const partes: (typeof blocks)[] = [];
    blocks.forEach(b => { if (b.type === "h" || !partes.length) partes.push([b]); else partes[partes.length - 1].push(b); });
    return (
      <div className={`text-[13px] leading-[1.6] text-gray-700 text-justify hyphens-auto [-webkit-hyphens:auto] ${text.length > 380 ? "columns-2 xl:columns-3 gap-8 [column-rule:1px_solid_#F1ECE4]" : ""}`}>
        {partes.map((parte, k) => <div key={k} className="break-inside-avoid mb-3">{parte.map(desenhar)}</div>)}
      </div>
    );
  }
  return (
    <div className="text-[14.5px] leading-relaxed text-gray-700 text-justify hyphens-auto [-webkit-hyphens:auto]">
      {blocks.map(desenhar)}
    </div>
  );
};

const VANTAGENS_LOJA = [
  { img: badgeEnvioImg, text: "Envio para todo o país", to: "/entrega-frete" },
  { img: badgePagamentoImg, text: "Pagamento seguro", to: "/formas-pagamento" },
  { img: badgeSuporteImg, text: "Suporte 24/7", to: "/ajuda" },
  { img: badgeDevolucaoImg, text: "Devolução 3 dias", to: "/devolucoes" },
];
const PAGAMENTOS_LOJA = [
  { img: payTelemovelImg, title: "Telemóvel", sub: "Pagamento com telemóvel" },
  { img: payMulticaixaImg, title: "Multicaixa", sub: "Multicaixa Express" },
  { img: payEntregaImg, title: "Na entrega", sub: "Paga quando recebe" },
];

// "Sobre este produto" no computador: ficha em faixa, texto em colunas e três
// quadros lado a lado. Nenhuma coluna fica mais curta que a outra.
const SobreNoPC = ({ descricao, vendas, linhas, ir }: {
  descricao: string; vendas: number;
  linhas: { label: string; value: ReactNode; onClick?: () => void }[];
  ir: (para: string) => void;
}) => {
  const quadro = "rounded-md border border-gray-200 bg-white p-3.5 min-w-0";
  const cabeca = "text-[13.5px] font-bold text-gray-900 mb-2";
  return (
    <div className="space-y-3">
      {linhas.length > 0 && (
        <dl className="flex flex-wrap gap-px overflow-hidden rounded-md border border-[#EFE7DC] bg-[#EFE7DC]">
          {linhas.map(l => (
            <div key={l.label} className="flex-1 min-w-[170px] bg-[#FBF8F3] px-3 py-2">
              <dt className="text-[11.5px] leading-tight text-gray-500">{l.label}</dt>
              <dd className="mt-0.5 text-[13px] font-bold leading-tight text-gray-900">
                {l.onClick ? <button onClick={l.onClick} className="font-bold underline underline-offset-2 text-left" style={{ color: LINK }}>{l.value}</button> : l.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className={quadro}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className={cabeca}>Detalhes do produto</h3>
          {vendas > 0 && <span className="text-[12px] font-bold" style={{ color: N.palm }}>✓ Já foi vendido {vendas}+ {vendas === 1 ? "vez" : "vezes"} no ZANGU</span>}
        </div>
        <RichDescription text={descricao} colunas />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className={quadro}>
          <h3 className={cabeca}>Vantagens de comprar aqui</h3>
          <div className="grid grid-cols-4 gap-1.5">
            {VANTAGENS_LOJA.map(b => (
              <button key={b.text} onClick={() => ir(b.to)} className="flex flex-col items-center text-center rounded-md pt-1 pb-1.5 px-1" style={{ background: N.cream }}>
                <img src={b.img} alt="" className="w-[46px] h-[46px] object-contain" draggable={false} />
                <span className="text-[10.5px] font-semibold leading-tight text-gray-700">{b.text}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={quadro}>
          <h3 className={cabeca}>Formas de pagamento</h3>
          <div className="grid grid-cols-3 gap-2">
            {PAGAMENTOS_LOJA.map(x => (
              <div key={x.title} className="flex flex-col items-center text-center">
                <img src={x.img} alt="" className="h-[46px] w-full object-contain" draggable={false} />
                <p className="mt-1 text-[11.5px] font-bold leading-tight text-gray-900">{x.title}</p>
                <p className="text-[10.5px] leading-tight text-gray-500">{x.sub}</p>
              </div>
            ))}
          </div>
        </div>
        <div className={`${quadro} flex flex-col`}>
          <h3 className={cabeca}>Devoluções e garantia</h3>
          <p className="text-[13px] leading-[1.6] text-gray-700">Pode devolver grátis até 3 dias depois de receber, se o produto não for o que esperava. Guarde a embalagem e os acessórios.</p>
          <button onClick={() => ir("/devolucoes")} className="mt-auto self-start pt-1 text-[13px] font-bold underline underline-offset-2" style={{ color: LINK }}>Ver regras de devolução</button>
        </div>
      </div>
    </div>
  );
};

const PRODUCT_FAQ = [
  { q: "Como faço para comprar?", a: "Escolha a quantidade e, se houver, a cor ou o tamanho. Toque em Comprar agora ou junte ao carrinho, preencha a morada e o telefone e confirme o pedido." },
  { q: "Como posso pagar?", a: "Pode pagar na entrega, quando receber o produto, ou por telemóvel e Multicaixa Express." },
  { q: "Quanto tempo demora a chegar?", a: "Em regra chega até 3 dias depois de confirmar o pedido. A data certa depende da sua província e município." },
  { q: "Quanto custa o frete?", a: "O valor é calculado ao finalizar a compra, conforme o local de entrega. Os produtos com frete grátis têm essa indicação na página." },
  { q: "Posso devolver?", a: "Sim, pode devolver grátis até 3 dias depois de receber, se o produto não for o que esperava. Guarde a embalagem e os acessórios." },
  { q: "Tenho uma dúvida sobre o produto. O que faço?", a: "Fale com a loja antes de comprar ou contacte o apoio do Zangu na página de ajuda." },
];

// Cores que os vendedores escrevem nas variantes → bolinha no cartão.
const COLOR_HEX: Record<string, string> = {
  preto: "#111111", branco: "#FFFFFF", cinzento: "#8A8A8A", cinza: "#8A8A8A", prateado: "#C9CCD1", prata: "#C9CCD1",
  dourado: "#C9A227", vermelho: "#D32020", bordo: "#6E1423", rosa: "#F27D9B", lilas: "#B7A3D9", roxo: "#6B3FA0",
  azul: "#1F5FD0", "azul-escuro": "#15254A", "azul-claro": "#8FB8F0", verde: "#2E7D4F", "verde-escuro": "#17442F",
  amarelo: "#F2C318", laranja: "#EE7A1B", castanho: "#6B4226", bege: "#D9BF97", creme: "#F0E3CB",
};
const colorKey = (v: string) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, "-");

// Lê as variantes reais de vários produtos de uma vez: cores, se há opções e o preço mais baixo.
const fetchCardOptions = async (ids: string[]) => {
  const map: Record<string, { colors: { value: string; hex?: string; image?: string }[]; sizes: string[]; allColors: string[]; hasOptions: boolean; minPrice: number | null }> = {};
  if (!ids.length) return map;
  const { data } = await supabase.from("product_variants").select("product_id,variant_type,value,image_url,price_override")
    .in("product_id", ids).eq("is_active", true).order("sort_order");
  (data || []).forEach((v: any) => {
    const o = (map[v.product_id] ??= { colors: [], sizes: [], allColors: [], hasOptions: true, minPrice: null });
    if (v.price_override > 0) o.minPrice = o.minPrice === null ? Number(v.price_override) : Math.min(o.minPrice, Number(v.price_override));
    const tipo = String(v.variant_type || "").trim();
    if (/^(tamanho|tamanhos|size|numero|número)$/i.test(tipo) && v.value && !o.sizes.includes(v.value)) o.sizes.push(v.value);
    if (/^(cor|cores|color|colour)$/i.test(tipo)) {
      if (v.value && !o.allColors.includes(v.value)) o.allColors.push(v.value);
      const hex = COLOR_HEX[colorKey(v.value)];
      if ((hex || v.image_url) && !o.colors.some(c => c.value === v.value)) o.colors.push({ value: v.value, hex, image: v.image_url || undefined });
    }
  });
  return map;
};

// A categoria-mãe e todas as subcategorias irmãs da categoria do produto
const fetchFamilia = async (categoryId: string): Promise<string[]> => {
  const { data: cat } = await supabase.from("categories").select("id, parent_id").eq("id", categoryId).maybeSingle();
  if (!cat) return [categoryId];
  const rootId = cat.parent_id || cat.id; // se for subcategoria, a raiz da família é o pai
  const { data: family } = await supabase.from("categories").select("id").or(`id.eq.${rootId},parent_id.eq.${rootId}`);
  const ids = (family || []).map((c: any) => c.id);
  return ids.length ? ids : [categoryId];
};

// Nome da loja de cada produto (vendedor ou empresa).
const fetchStoreNames = async (list: any[]) => {
  const out: Record<string, string> = {};
  const sIds = [...new Set(list.map(p => p.seller_id).filter(Boolean))]; const cIds = [...new Set(list.map(p => p.company_id).filter(Boolean))];
  const [{ data: ss }, { data: cs }] = await Promise.all([
    sIds.length ? supabase.from("sellers").select("id,name").in("id", sIds) : Promise.resolve({ data: [] as any[] }),
    cIds.length ? (supabase as any).from("companies").select("id,name").in("id", cIds) : Promise.resolve({ data: [] as any[] }),
  ]);
  const names = Object.fromEntries([...(ss || []), ...(cs || [])].map((x: any) => [x.id, x.name]));
  list.forEach(p => { const n = names[p.company_id] || names[p.seller_id]; if (n) out[p.id] = n; });
  return out;
};

const deliveryLimit = () => {
  const d = new Date(); d.setDate(d.getDate() + 3);
  return new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long" }).format(d);
};

// Cartão dos carrosséis: etiqueta, foto com coração, cores, botão, preço, poupança, título, estrelas e entrega.
// "Mais vendido" só aparece com vendas reais; cada linha só existe quando há dados.
const CarouselCard = ({ product, onOpen, onAdd, liked, onLike, bestSeller, showColors }: { product: any; onOpen: () => void; onAdd: () => void; liked: boolean; onLike: () => void; bestSeller?: boolean; showColors?: boolean }) => {
  const saving = product.rawOldPrice > product.rawPrice ? product.rawOldPrice - product.rawPrice : 0;
  const opt = product.options;
  return (
    <div className="flex-shrink-0 snap-start w-[160px] md:w-full min-w-0 flex flex-col">
      <div className="h-7 mb-1.5 flex items-center">
        {bestSeller
          ? <span className="px-2.5 py-1 rounded-md text-[12px] font-bold leading-none" style={{ background: "#FDE8D3", color: "#8A3A10" }}>Mais vendido</span>
          : saving > 0
            ? <span className="px-2.5 py-[3px] rounded-md text-[12px] font-semibold leading-tight border" style={{ borderColor: "#B4501E", color: "#B4501E" }}>Preço reduzido</span>
            : product.badge
              ? <span className="px-2.5 py-1 rounded-md text-[12px] font-bold leading-none truncate" style={{ background: N.inkLight, color: N.ink }}>{product.badge}</span>
              : null}
      </div>
      <div className="relative w-full">
        <button onClick={onOpen} aria-label={product.title} className="block w-full rounded-xl overflow-hidden bg-white" style={{ aspectRatio: "1/1" }}>
          <img src={product.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
        </button>
        <button onClick={onLike} aria-label={liked ? "Tirar dos favoritos" : "Guardar nos favoritos"} aria-pressed={liked}
          className="absolute top-0 right-0 w-11 h-11 flex items-center justify-center active:scale-90 transition-transform">
          <span className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.8)" }}>
            <Heart className="w-[19px] h-[19px]" style={liked ? { fill: N.flame, color: N.flame } : { color: "#2B1A10" }} />
          </span>
        </button>
      </div>
      {showColors && (
        <div className="h-5 mt-2 flex items-center gap-2.5" aria-label={opt?.colors?.length ? `Cores: ${opt.colors.map((c: any) => c.value).join(", ")}` : undefined}>
          {(opt?.colors || []).slice(0, 5).map((c: any) => (
            <span key={c.value} className="w-[17px] h-[17px] rounded-full border border-black/15 bg-cover bg-center"
              style={c.hex ? { background: c.hex } : { backgroundImage: `url(${c.image})` }} />
          ))}
          {(opt?.colors?.length || 0) > 5 && <span className="text-[12px] text-gray-500">+{opt.colors.length - 5}</span>}
        </div>
      )}
      <button onClick={opt?.hasOptions ? onOpen : onAdd}
        className="self-start mt-2 h-10 px-4 rounded-[4px] text-[14px] font-bold flex items-center gap-1.5 text-white active:scale-[0.96] transition" style={{ background: "#4a2812" }}>
        {opt?.hasOptions ? "Ver opções" : <><Carro className="h-[19px]" /> Adicionar</>}
      </button>
      <button onClick={onOpen} className="text-left mt-2.5">
        <span className="flex items-baseline gap-1 whitespace-nowrap" style={{ color: saving ? N.palm : "#2B1A10", ...display }}>
          {saving > 0 && <span className="text-[14px] font-bold">Agora</span>}
          <span className="text-[19px] font-bold leading-tight">{product.price}</span>
        </span>
        {saving > 0 && (
          <>
            <span className="block text-[13px] text-gray-500 line-through leading-tight">{product.oldPrice}</span>
            <span className="flex items-center gap-1.5 mt-1 text-[12.5px] font-bold whitespace-nowrap" style={{ color: N.palm }}>
              <span className="px-1.5 py-0.5 rounded" style={{ background: "#E6F4EC" }}>Poupa</span>{fmt(saving)}
            </span>
          </>
        )}
        {opt?.minPrice != null && opt.minPrice < product.rawPrice && <span className="block text-[12.5px] text-gray-600 mt-1">Opções desde {fmt(opt.minPrice)}</span>}
        <span className="text-[14px] text-gray-900 leading-snug line-clamp-3 mt-1.5">{product.title}</span>
        {product.rating > 0 && product.total_reviews > 0 && (
          <span className="flex items-center gap-1.5 mt-1.5 text-[12.5px] text-gray-500">
            <img src={ratingImg(product.rating)} alt={`${product.rating} estrelas`} className="h-3.5 w-auto" draggable={false} />{product.total_reviews}
          </span>
        )}
        <span className="block text-[12.5px] text-gray-700 leading-snug mt-1.5">{product.free_shipping ? "Frete grátis, chega" : "Entrega, chega"} <b>até {deliveryLimit()}</b></span>
      </button>
    </div>
  );
};

// ─── Comparação "VS" ───────────────────────────────────────────────────────────
// Desenho do Ronaldo: dois cartões frente a frente, tabela com os nomes ao meio,
// dois botões e uma faixa que passa ao produto seguinte. Tudo em código (sem
// imagens coladas), e só com dados reais de cada produto.
interface CompareItem {
  id: string; isCurrent?: boolean; image: string; title: string; price: string; priceValue: number; oldPrice?: string | null;
  rating: number; reviews: number; sales: number; hasOptions: boolean; colors: string[]; sizes: string[];
  specs: Record<string, string>; stock: number | null; freeShipping: boolean;
}
// Cores do produto: das variantes; se não houver, das palavras de cor no nome.
const itemColors = (title: string, variants?: string[]) => {
  if (variants?.length) return variants;
  return String(title).split(/[\s,]+/).filter(w => COLOR_HEX[colorKey(w)]).map(w => w.charAt(0).toUpperCase() + w.slice(1));
};
const Stars = ({ value, size = 15 }: { value: number; size?: number }) => (
  <span className="inline-flex gap-px" aria-label={`${value} estrelas`}>
    {[0, 1, 2, 3, 4].map(i => {
      const fill = Math.max(0, Math.min(1, value - i));
      return (
        <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
          <Star className="absolute inset-0" style={{ width: size, height: size, color: "#E3D9CC", fill: "#E3D9CC" }} />
          <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
            <Star style={{ width: size, height: size, color: "#FF6A00", fill: "#FF6A00" }} />
          </span>
        </span>
      );
    })}
  </span>
);
const DARK = "#3D1C08";
/* Publicidade no computador: só aparece com um anúncio activo; sem anúncio a secção fica em pares. */
const DesktopAd = ({ ad, className = "" }: { ad?: any; className?: string }) => {
  if (!ad?.media_url) return null;
  return (
    <div className={`hidden lg:flex flex-col min-w-0 ${className}`}>
      <p className="text-[10px] text-right text-gray-400 uppercase tracking-wide">Publicidade</p>
      <a href={ad.destination_url || "/ajuda"} {...(ad.destination_url ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="block flex-1 min-h-[220px] rounded-md overflow-hidden">
        {ad.media_type === "video"
          ? <VideoPagina src={ad.media_url} className="w-full h-full object-cover" />
          : <img src={ad.media_url} alt={ad.title || "Anúncio"} loading="lazy" className="w-full h-full object-cover" />}
      </a>
    </div>
  );
};

const CompareTable = ({ ad, items, onOpen, onAdd }: { ad?: any; items: CompareItem[]; onOpen: (c: CompareItem) => void; onAdd: (c: CompareItem) => void }) => {
  const [sel, setSel] = useState(0);
  const [current, ...others] = items;
  const other = others[sel] || others[0];
  if (!current || !other) return null;
  const pair = [current, other];

  const badge = (c: CompareItem) => c.isCurrent ? "Este produto"
    : c.sales > 0 && c.sales > current.sales ? "Mais vendido"
    : c.oldPrice ? "Preço reduzido" : "Semelhante";

  const dot = (name: string) => <span className="w-4 h-4 rounded-full flex-shrink-0 border border-black/10" style={{ background: COLOR_HEX[colorKey(name)] || "#C9BFB2" }} />;
  const text = (v?: string | null) => <span className="min-w-0 break-words">{v || "-"}</span>;
  const specKeys = [...new Set(pair.flatMap(c => Object.keys(c.specs)))];
  type Row = { label: string; Icon: typeof Star; cell: (c: CompareItem) => ReactNode };
  const rows: Row[] = [
    ...(pair.some(c => c.colors.length) ? [{ label: "Cor", Icon: Palette, cell: (c: CompareItem) => <>{c.colors.length === 1 && dot(c.colors[0])}{text(c.colors.join(", "))}</> }] : []),
    ...specKeys.map(k => ({ label: k, Icon: k === "Estampa" ? Shirt : Package, cell: (c: CompareItem) => text(c.specs[k]) })),
    ...(pair.some(c => c.sizes.length) ? [{ label: "Tamanhos", Icon: Ruler, cell: (c: CompareItem) => text(c.sizes.join(", ")) }] : []),
    { label: "Preço", Icon: Tag, cell: c => (
      <span className="min-w-0"><b className="block whitespace-nowrap">{c.price}</b>{c.oldPrice && <span className="block text-[11px] text-gray-500 line-through whitespace-nowrap">{c.oldPrice}</span>}</span>
    ) },
    { label: "Avaliação", Icon: Star, cell: c => c.reviews > 0 ? <><Stars value={c.rating} size={12} />{c.rating.toFixed(1)}</> : <span className="text-gray-500">Sem avaliações</span> },
    { label: "Entrega", Icon: Truck, cell: c => c.stock === 0
      ? <span className="text-red-600 font-medium">Esgotado</span>
      : <span className="font-medium leading-tight" style={{ color: "#16924A" }}>{c.freeShipping ? "Entrega grátis" : "Disponível"}</span> },
  ];
  const line = "#EBE3D8";

  return (
    <div id="comparar" style={{ scrollMarginTop: 120, borderColor: "#F0EBDF" }} className="bg-white border-b px-2.5 md:px-6 pt-4 pb-5">
      <div className={`lg:grid lg:grid-cols-2 ${ad?.media_url ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_280px]" : ""} lg:gap-5 lg:items-stretch`}>
        <div className="relative grid grid-cols-2 gap-3">
          {pair.map(c => (
            <div key={c.id} className="relative min-w-0 flex flex-col rounded-2xl border px-2 pt-9 pb-3 text-center"
              style={c.isCurrent ? { background: "#F8F8FC", borderColor: "#DDDCEA" } : { background: "linear-gradient(160deg,#FFF9F0,#FFF0DC)", borderColor: "#FFC48A" }}>
              <span className="absolute top-2 left-2 z-10 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold leading-none"
                style={c.isCurrent ? { background: "#E4E3EE", color: "#1f1611" } : { background: "#FF6A00", color: "#fff" }}>
                {!c.isCurrent && <Star className="w-3 h-3 fill-current" />}{badge(c)}
              </span>
              <button onClick={() => onOpen(c)} disabled={c.isCurrent} aria-label={c.title} className="block w-full">
                <span className="relative block w-full lg:!pt-0 lg:h-[300px]" style={{ paddingTop: "100%" }}>
                  <img src={c.image} alt={c.title} loading="lazy" className="absolute inset-0 w-full h-full object-contain mix-blend-multiply" />
                </span>
              </button>
              <button onClick={() => onOpen(c)} disabled={c.isCurrent} className="mt-2 w-full min-h-[38px] flex items-center justify-center px-2 py-1 rounded-2xl text-white text-[13.5px] font-bold leading-tight" style={{ background: DARK }}>
                <span className="line-clamp-2">{c.title}</span>
              </button>
              <span className="mt-2 text-[23px] font-extrabold leading-none whitespace-nowrap" style={{ color: "#1f1008", ...display }}>{c.price}</span>
              <span className="h-4 mt-1 text-[12.5px] leading-4 text-gray-500 line-through">{c.oldPrice || ""}</span>
              <span className="mt-1 h-4 flex items-center justify-center gap-1 text-[11.5px] text-gray-600 whitespace-nowrap">
                {c.reviews > 0 ? <><Stars value={c.rating} size={13} /><b>{c.rating.toFixed(1)}</b>({c.reviews})</> : <><Stars value={0} size={13} />Sem avaliações</>}
              </span>
            </div>
          ))}
          <span aria-hidden className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full flex items-center justify-center text-white text-[17px] font-black"
            style={{ background: DARK, border: "3px solid #fff", boxShadow: "0 0 0 2px #FFB066, 0 4px 14px rgba(255,106,0,0.35)" }}>VS</span>
        </div>

        <div className="min-w-0 lg:flex lg:flex-col lg:[&>*:first-child]:mt-0">
        <div className="mt-3 rounded-2xl border overflow-hidden lg:flex-1 lg:flex lg:flex-col" style={{ borderColor: line }}>
          {rows.map(({ label, Icon, cell }, i) => (
            <div key={label} className={`grid grid-cols-[1fr_104px_1fr] lg:flex-1 ${i ? "border-t" : ""}`} style={{ borderColor: line }}>
              <div className="min-w-0 flex items-center gap-1.5 px-2 py-2.5 text-[12.5px] leading-snug">{cell(current)}</div>
              <div className="flex items-center gap-1.5 px-2 text-[12.5px] font-bold border-x" style={{ borderColor: line, background: "#FDF3E8", color: DARK }}>
                <Icon className="w-4 h-4 flex-shrink-0" />{label}
              </div>
              <div className="min-w-0 flex items-center gap-1.5 px-2 py-2.5 text-[12.5px] leading-snug">{cell(other)}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 mt-3">
          {pair.map(c => (
            <button key={c.id} onClick={() => (c.hasOptions && !c.isCurrent ? onOpen(c) : onAdd(c))} disabled={c.stock === 0}
              className="h-12 rounded-[4px] flex items-center justify-center gap-1.5 px-2 text-white text-[12.5px] font-bold whitespace-nowrap active:scale-[0.97] transition disabled:opacity-50"
              style={{ background: c.isCurrent ? DARK : "linear-gradient(180deg,#FF7A00,#F25200)", boxShadow: "0 3px 10px rgba(61,28,8,0.22)" }}>
              <ShoppingCart className="w-4 h-4 flex-shrink-0" />{c.hasOptions && !c.isCurrent ? "Ver opções" : "Adicionar ao carrinho"}
            </button>
          ))}
        </div>

        <button onClick={() => setSel(s => (s + 1) % others.length)}
          className="mt-3 w-full h-12 rounded-2xl flex items-center gap-2 px-4 text-[13.5px] font-bold active:scale-[0.98] transition" style={{ background: "#FDECCB", color: DARK }}>
          <Scale className="w-5 h-5 flex-shrink-0" />
          <span className="flex-1">Compare e escolha o melhor para si!</span>
          <ChevronRight className="w-5 h-5 flex-shrink-0" />
        </button>

        {others.length > 1 && (
          <div className="flex justify-center gap-2 mt-3 overflow-x-auto scrollbar-hide">
            {others.map((c, i) => (
              <button key={c.id} onClick={() => setSel(i)} aria-pressed={c.id === other.id} aria-label={`Comparar com ${c.title}`}
                className="flex-shrink-0 w-[50px] rounded-xl border-2 p-0.5 bg-white active:scale-95 transition" style={{ borderColor: c.id === other.id ? N.flame : line }}>
                <span className="relative block w-full" style={{ paddingTop: "100%" }}>
                  <img src={c.image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-contain" />
                </span>
              </button>
            ))}
          </div>
        )}
        </div>
        <DesktopAd ad={ad} className="lg:hidden xl:flex" />
      </div>
    </div>
  );
};

// Esqueleto cinzento enquanto os produtos carregam (sem camadas por cima que
// possam bloquear toques — só blocos simples).
const GridSkeleton = ({ count = 4 }: { count?: number }) => (
  <>
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="flex flex-col pointer-events-none" aria-hidden>
        <div className="w-full rounded-xl animate-pulse" style={{ aspectRatio: "1/1", background: "#EEEBE4" }} />
        <div className="h-3 rounded mt-2.5 animate-pulse w-11/12" style={{ background: "#EEEBE4" }} />
        <div className="h-3 rounded mt-1.5 animate-pulse w-2/3" style={{ background: "#EEEBE4" }} />
        <div className="h-4 rounded mt-2 animate-pulse w-1/3" style={{ background: "#EEEBE4" }} />
      </div>
    ))}
  </>
);

// ─── Avatar ────────────────────────────────────────────────────────────────────
const AvatarWithFallback = ({ src, name, isCompany }: { src: string | null; name: string; isCompany: boolean }) => {
  const [ok, setOk] = useState<boolean | null>(src ? null : false);
  if (src && ok !== false) return <img src={src} alt={name} className="w-9 h-9 rounded-full object-cover border border-gray-200" onLoad={() => setOk(true)} onError={() => setOk(false)} />;
  return <div className="w-9 h-9 rounded-full flex items-center justify-center bg-gray-100 border border-gray-200">{isCompany ? <Building2 className="w-4 h-4 text-gray-500" /> : <Store className="w-4 h-4 text-gray-500" />}</div>;
};

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════
const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const addToCart = useAddToCart();
  const { trackEvent } = useProductTracking();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { trackCategoryView } = useCategoryTracking();

  // Contagem de itens no carrinho (para o badge do ícone no header)
  const { data: cartCount = 0 } = useQuery({
    queryKey: ["cart_count", user?.id],
    queryFn: async () => {
      if (!user?.id) return 0;
      const { count } = await supabase
        .from("cart_items")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);
      return count || 0;
    },
    enabled: !!user?.id,
    refetchInterval: 15000,
  });

  const [qty, setQty] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [selectedSubVariants, setSelectedSubVariants] = useState<Record<string, string>>({});
  const [zoomOpen, setZoomOpen] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [openAcc, setOpenAcc] = useState<Record<string, boolean>>({ detalhes: true, specs: true, devolucao: true });
  // ── FIX 2: Estado separado para "Comprar agora" ───────────────────────────
  const [buyingNow, setBuyingNow] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const viewTracked = useRef(false);
  const isUuid = id && id.length > 10;
  const galleryRef = useRef<HTMLDivElement>(null);
  const galleryTrackRef = useRef<HTMLDivElement>(null);

  const cartIconRef = useRef<HTMLButtonElement>(null);

  // Ao passar para outro produto, as escolhas do anterior não ficam
  useEffect(() => { setSelectedVariants({}); setSelectedSubVariants({}); setQty(1); }, [id]);

  // Cabeçalho transparente por cima da galeria; fica branco quando a pessoa desce,
  // e aparecem as abas (Produto · Detalhes · Avaliações · Recomendados) que
  // acompanham a parte da página onde a pessoa está.
  const [headerSolid, setHeaderSolid] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);
  // No computador o cabeçalho é o do site; as abas entram na barra dele
  const ecraGrande = useDeviceLayout() !== "mobile";
  const [barraPc, setBarraPc] = useState<HTMLElement | null>(null);
  const [maisRef, maisCols] = useColunas(190, 12);
  useEffect(() => { setBarraPc(ecraGrande ? document.getElementById("zg-barra-extra") : null); }, [ecraGrande]);
  const [activeTab, setActiveTab] = useState("produto");
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        // As abas aparecem quando a galeria já passou por baixo do cabeçalho
        const g = galleryRef.current?.getBoundingClientRect();
        const hb = window.innerWidth >= 768 ? 112 : headerRef.current?.getBoundingClientRect().bottom ?? 64;
        setHeaderSolid(!!g && g.bottom < hb);
        let current = "produto";
        for (const sid of ["detalhes", "comparar", "avaliacoes", "recomendados"]) {
          const el = document.getElementById(sid);
          if (el && el.getBoundingClientRect().top <= 120) current = sid;
        }
        setActiveTab(current);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  // WhatsApp da loja — o mesmo link que o rodapé usa (site_settings.social_whatsapp_url).
  // Se não estiver configurado, o botão simplesmente não aparece.
  const { data: whatsappUrl = null } = useQuery({
    queryKey: ["site_settings_whatsapp"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("site_settings").select("value").eq("key", "social_whatsapp_url").maybeSingle();
      return (data?.value as string) || null;
    },
    staleTime: 5 * 60 * 1000,
  });

  // Guarda em localStorage para alimentar "Recomendado para si"
  useEffect(() => {
    if (isUuid && id) trackViewedProduct(id);
  }, [isUuid, id]);

  const { data: dbProduct, isLoading: loadingProduct } = useProduct(id || "");
  // Presença real: esta pessoa passa a contar como "a ver agora" enquanto
  // estiver nesta página (track: true). Nada de números inventados.
  const liveViewerCount = useProductViewers(isUuid ? id : null, { track: true, enabled: !!isUuid });
  // As fotos já vêm dentro de dbProduct._media (useProduct busca-as em
  // paralelo com o produto) — antes havia aqui uma segunda busca completa
  // às mesmas fotos, um pedido inteiro à base de dados desperdiçado.
  const dbMedia = (dbProduct as any)?._media || [];
  const { data: dbVariants = [] } = useQuery({ queryKey: ["product_variants", id], queryFn: async () => { const { data } = await supabase.from("product_variants").select("*").eq("product_id", id!).eq("is_active", true).order("sort_order"); return data || []; }, enabled: !!isUuid });

  // Quando só há uma cor (ou um tamanho), já vem escolhida
  useEffect(() => {
    const unicas = (lista: any[]) => {
      const porTipo: Record<string, any[]> = {};
      lista.forEach((v) => (porTipo[String(v.variant_type || "").trim().toLowerCase()] ??= []).push(v));
      return Object.fromEntries(Object.entries(porTipo).filter(([, l]) => l.length === 1 && l[0].stock !== 0).map(([tipo, l]) => [tipo, l[0].id]));
    };
    const maes = unicas((dbVariants as any[]).filter((v) => !v.parent_id));
    const filhas = unicas((dbVariants as any[]).filter((v) => v.parent_id && Object.values(maes).includes(v.parent_id)));
    if (Object.keys(maes).length) setSelectedVariants((p) => ({ ...maes, ...p }));
    if (Object.keys(filhas).length) setSelectedSubVariants((p) => ({ ...filhas, ...p }));
  }, [dbVariants]);

  // ── Anúncio banner para o espaço lateral ──────────────────────────────────
  const { data: sideBannerAd } = useQuery({
    queryKey: ["product_detail_side_ad"],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("ads")
        .select("id, title, media_url, media_type, destination_url")
        .eq("type", "banner")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data || null;
    },
  });

  const { data: productAds = [] } = useQuery({ queryKey: ["product_ads_detail"], queryFn: async () => { const { data } = await (supabase as any).from("ads").select("id, title, media_url, media_type, destination_url").eq("type", "banner").eq("is_active", true).order("created_at", { ascending: false }).limit(3); return data || []; } });

  const rawSellerId  = (dbProduct as any)?.seller_id  || (dbProduct as any)?.sellers?.id || null;
  const rawCompanyId = (dbProduct as any)?.company_id || null;
  const categoryId   = (dbProduct as any)?.category_id;

  const { data: sellerFull,  isLoading: loadingSeller  } = useQuery({ queryKey: ["seller_full",  rawSellerId],  queryFn: async () => { const { data } = await supabase.from("sellers").select("id,name,logo_url,avatar_url,banner_url,cover_url,is_verified,province,rating,total_sales,type,user_id,description,bio").eq("id", rawSellerId!).maybeSingle(); return data ? { ...data, __type: "seller" } : null; }, enabled: !!rawSellerId });
  const { data: companyFull, isLoading: loadingCompany } = useQuery({ queryKey: ["company_full", rawCompanyId], queryFn: async () => { const { data } = await (supabase as any).from("companies").select("id,name,logo_url,banner_url,cover_url,is_verified,province,rating,total_reviews,total_sales,description").eq("id", rawCompanyId!).maybeSingle(); return data ? { ...data, __type: "company" } : null; }, enabled: !!rawCompanyId });
  const loadingPublisher = (!!rawSellerId && loadingSeller) || (!!rawCompanyId && loadingCompany);
  const publisher: any = sellerFull || companyFull || null;
  // Rótulo do tipo de dono do produto — vem de dados reais (companies são sempre "Empresa";
  // sellers.type distingue vendedor individual de afiliado/dropshipper)
  const publisherKindLabel = publisher?.__type === "company"
    ? "Empresa"
    : publisher?.type === "dropship" ? "Vendedor afiliado" : "Vendedor";

  // ── Loja/empresa: seguir, contagens reais e outros produtos ──────────────
  // Mesmo padrão de VendedorPerfil.tsx/EmpresaPerfil.tsx, só que aqui o
  // "alvo" (tabela/coluna) muda consoante o produto pertence a um vendedor
  // ou a uma empresa — sem isto duplicaríamos toda a lógica duas vezes.
  const followTable  = publisher?.__type === "company" ? "company_follows" : "seller_follows";
  const followColumn = publisher?.__type === "company" ? "company_id"     : "seller_id";
  const publisherField = publisher?.__type === "company" ? "company_id"   : "seller_id";

  const { data: storeProductCount = 0 } = useQuery({
    queryKey: ["store_product_count", publisher?.__type, publisher?.id],
    queryFn: async () => {
      const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq(publisherField, publisher!.id).eq("is_active", true);
      return count || 0;
    },
    enabled: !!publisher?.id,
  });

  const { data: storeOtherProducts = [] } = useQuery({
    queryKey: ["store_other_products", publisher?.__type, publisher?.id, id],
    queryFn: async () => {
      const { data } = await supabase.from("products").select("*").eq(publisherField, publisher!.id).eq("is_active", true).neq("id", id!).order("sales_count", { ascending: false }).limit(12);
      const ids = (data || []).map((p: any) => p.id); const cMap: Record<string, string> = {};
      if (ids.length) { const { data: m } = await supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true); (m || []).forEach((x: any) => { cMap[x.product_id] = x.url; }); }
      return (data || []).map((p: any) => ({ id: p.id, title: p.title, price: fmt(p.price), image: cMap[p.id] || p.image_url || FALLBACK_IMG, description: p.description || "", badge: p.badge || null, freeShipping: !!p.free_shipping, condition: p.condition || null, salesCount: p.sales_count || 0, weightKg: p.weight_kg || null, categoryId: p.category_id || null, rating: Number(p.rating) || 0, reviews: p.total_reviews || 0 }));
    },
    enabled: !!publisher?.id && !!isUuid,
  });

  // Nota da loja = média das avaliações dos produtos dela
  const { data: storeRating } = useQuery({
    queryKey: ["store_rating", publisher?.__type, publisher?.id],
    queryFn: async () => {
      const { data } = await supabase.from("products").select("rating,total_reviews").eq(publisherField, publisher!.id).eq("is_active", true).gt("total_reviews", 0).limit(1000);
      const n = (data || []).reduce((t: number, p: any) => t + (p.total_reviews || 0), 0);
      const avg = n ? (data || []).reduce((t: number, p: any) => t + Number(p.rating || 0) * p.total_reviews, 0) / n : 0;
      return { n, avg };
    },
    enabled: !!publisher?.id,
  });

  // ── Lojas recomendadas — lojas activas verificadas ou em destaque, cada uma
  // com os seus 3 produtos mais vendidos e o número real de produtos.
  // Nunca inclui a loja deste produto.
  const { data: suggestedStores = [] } = useQuery({
    queryKey: ["suggested_stores", publisher?.__type, publisher?.id],
    queryFn: async () => {
      const load = async (table: "companies" | "sellers", type: "company" | "seller") => {
        const { data } = await (supabase as any).from(table).select("*").eq("is_active", true)
          .or("is_verified.eq.true,is_featured.eq.true")
          .order("total_sales", { ascending: false }).order("featured_order", { ascending: true }).limit(7);
        return ((data as any[]) || []).map((x: any) => ({ ...x, __type: type }));
      };
      const [comps, sells] = await Promise.all([load("companies", "company"), load("sellers", "seller")]);
      const stores = [...comps, ...sells]
        .filter((x: any) => !(x.id === publisher?.id && x.__type === publisher?.__type))
        .sort((x: any, y: any) => (y.total_sales || 0) - (x.total_sales || 0) || (x.featured_order || 0) - (y.featured_order || 0))
        .slice(0, 6);
      if (!stores.length) return [];
      const lists = await Promise.all(stores.map((st: any) =>
        supabase.from("products").select("id,title,image_url,price", { count: "exact" }).eq("is_active", true)
          .eq(st.__type === "company" ? "company_id" : "seller_id", st.id)
          .order("sales_count", { ascending: false }).order("created_at", { ascending: false }).limit(3)
      ));
      const ids = lists.flatMap((l: any) => (l.data || []).map((x: any) => x.id)); const cMap: Record<string, string> = {};
      if (ids.length) { const { data: m } = await supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true); (m || []).forEach((x: any) => { cMap[x.product_id] = x.url; }); }
      return stores.map((st: any, i: number) => ({
        ...st,
        productCount: lists[i].count || 0,
        products: ((lists[i].data as any[]) || []).map((x: any) => ({ id: x.id, title: x.title, image: cMap[x.id] || x.image_url || FALLBACK_IMG, price: fmt(x.price) })),
      })).filter((st: any) => st.products.length > 0);
    },
    enabled: !!isUuid && !loadingPublisher,
    staleTime: 5 * 60 * 1000,
  });

  const { data: isFollowingPublisher, refetch: refetchFollowPublisher } = useQuery({
    queryKey: ["publisher_follow", followTable, publisher?.id, user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any).from(followTable).select("id").eq(followColumn, publisher!.id).eq("user_id", user!.id).maybeSingle();
      return !!data;
    },
    enabled: !!publisher?.id && !!user,
  });

  const { data: publisherFollowersCount = 0, refetch: refetchPublisherFollowers } = useQuery({
    queryKey: ["publisher_followers_count", followTable, publisher?.id],
    queryFn: async () => {
      const { count } = await (supabase as any).from(followTable).select("id", { count: "exact", head: true }).eq(followColumn, publisher!.id);
      return count || 0;
    },
    enabled: !!publisher?.id,
  });

  const togglePublisherFollow = useMutation({
    mutationFn: async () => {
      if (!user) { navigate("/auth"); return; }
      if (isFollowingPublisher) {
        const { error } = await (supabase as any).from(followTable).delete().eq(followColumn, publisher!.id).eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from(followTable).insert({ [followColumn]: publisher!.id, user_id: user.id });
        if (error) throw error;
      }
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["publisher_followers_count", followTable, publisher?.id] });
      await queryClient.cancelQueries({ queryKey: ["publisher_follow", followTable, publisher?.id, user?.id] });
      const prevCount = queryClient.getQueryData<number>(["publisher_followers_count", followTable, publisher?.id]);
      const prevFollowing = queryClient.getQueryData<boolean>(["publisher_follow", followTable, publisher?.id, user?.id]);
      queryClient.setQueryData(["publisher_follow", followTable, publisher?.id, user?.id], !isFollowingPublisher);
      queryClient.setQueryData(["publisher_followers_count", followTable, publisher?.id], (old: number = 0) => isFollowingPublisher ? Math.max(0, old - 1) : old + 1);
      return { prevCount, prevFollowing };
    },
    onError: (err: any, _vars, context) => {
      if (context) {
        queryClient.setQueryData(["publisher_followers_count", followTable, publisher?.id], context.prevCount);
        queryClient.setQueryData(["publisher_follow", followTable, publisher?.id, user?.id], context.prevFollowing);
      }
      toast.error(err?.message || "Não foi possível atualizar. Tenta novamente.");
    },
    onSuccess: () => { toast.success(isFollowingPublisher ? "Deixou de seguir" : "A seguir!"); },
    onSettled: () => { refetchFollowPublisher(); refetchPublisherFollowers(); },
  });

  // ── Comprados juntos com frequência — dados reais de order_items via RPC ──
  const { data: boughtTogether = [] } = useQuery({
    queryKey: ["frequently_bought_with", id],
    queryFn: async () => {
      const { data: pairs } = await supabase.rpc("get_frequently_bought_with", { p_product_id: id!, p_limit: 8 } as any);
      const ids = ((pairs as any[]) || []).map((x: any) => x.product_id);
      if (!ids.length) return [];
      const { data: prods } = await supabase.from("products").select("id,title,price,image_url").in("id", ids).eq("is_active", true);
      const cMap: Record<string, string> = {};
      const { data: media } = await supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true);
      (media || []).forEach((m: any) => { cMap[m.product_id] = m.url; });
      return ids
        .map((pid: string) => (prods || []).find((p: any) => p.id === pid))
        .filter(Boolean)
        .map((p: any) => ({ id: p.id, title: p.title, price: fmt(p.price), image: cMap[p.id] || p.image_url || FALLBACK_IMG }));
    },
    enabled: !!isUuid,
  });

  // ── Produtos em promoção — dados reais e activos de promotions/promotion_products ──
  const { data: activePromotions = [] } = useQuery({
    queryKey: ["product_page_active_promotions", id],
    queryFn: async () => {
      const nowIso = new Date().toISOString();
      const { data: promos } = await (supabase as any).from("promotions").select("id,title,discount_percent,ends_at").eq("is_active", true).lte("starts_at", nowIso).gte("ends_at", nowIso).order("ends_at", { ascending: true }).limit(4);
      if (!promos || promos.length === 0) return [];
      const promoIds = promos.map((p: any) => p.id);
      const { data: pp } = await (supabase as any).from("promotion_products").select("id,product_id,promo_price,stock_limit,stock_sold,promotion_id").in("promotion_id", promoIds).limit(24);
      const prodIds = [...new Set((pp || []).map((x: any) => x.product_id))];
      if (!prodIds.length) return [];
      const { data: prods } = await supabase.from("products").select("id,title,price,image_url").in("id", prodIds).eq("is_active", true);
      const prodMap: Record<string, any> = {}; (prods || []).forEach((p: any) => { prodMap[p.id] = p; });
      const cMap: Record<string, string> = {};
      const { data: media } = await supabase.from("product_media").select("product_id,url").in("product_id", prodIds).eq("is_cover", true);
      (media || []).forEach((m: any) => { cMap[m.product_id] = m.url; });
      return (pp || [])
        .filter((x: any) => prodMap[x.product_id] && x.product_id !== id)
        .map((x: any) => {
          const p = prodMap[x.product_id];
          const promo = promos.find((pr: any) => pr.id === x.promotion_id);
          const pct = p.price > 0 ? Math.round((1 - x.promo_price / p.price) * 100) : (promo?.discount_percent ?? 0);
          return {
            id: p.id,
            title: p.title,
            image: cMap[p.id] || p.image_url || FALLBACK_IMG,
            price: fmt(x.promo_price),
            oldPrice: fmt(p.price),
            discountPercent: pct,
            stockLeft: x.stock_limit != null ? Math.max(0, x.stock_limit - (x.stock_sold || 0)) : null,
          };
        });
    },
  });

  const { data: categoryName } = useQuery({ queryKey: ["category_name_detail", categoryId], queryFn: async () => { const { data } = await supabase.from("categories").select("name").eq("id", categoryId!).maybeSingle(); return data?.name || null; }, enabled: !!categoryId });

  // Regista a categoria deste produto como "a última vista" — alimenta o
  // "Recomendado para si" na home (ver useCategoryTracking.ts).
  useEffect(() => {
    if (categoryId) trackCategoryView(categoryId, "product");
  }, [categoryId]);

  // Resolve a "família" de categorias: se o produto está numa subcategoria (ex: Roupa > Vestidos),
  // a família inclui o pai (Roupa) e todas as subcategorias irmãs (Vestidos, Calças, Camisas...).
  // Sem isto, produtos em subcategorias diferentes da mesma família nunca se "encontram".
  const { data: familyCategoryIds = [], isLoading: familyCategoryIdsLoading } = useQuery({
    queryKey: ["category_family", categoryId],
    queryFn: () => fetchFamilia(categoryId!),
    enabled: !!categoryId,
  });
  const { data: userOrders = [] } = useQuery({ queryKey: ["user_purchased_orders_for_product", id, user?.id], queryFn: async () => { const { data } = await supabase.from("orders").select("id, status, order_items!inner(product_id)").eq("user_id", user!.id).in("status", ["confirmed", "shipped", "delivered"]).eq("order_items.product_id", id!); return data || []; }, enabled: !!user && !!isUuid });

  // Candidatos à tabela de comparação — têm de ser EXATAMENTE a mesma categoria e
  // subcategoria do produto atual (category_id é a subcategoria/folha; ao bater certo,
  // a categoria-mãe bate automaticamente). Query própria, sem os fallbacks relaxados de
  // "related_products" (mesmo vendedor, título parecido, mais vendidos em geral) — aqui
  // é tudo ou nada: mesma subcategoria, ponto final.
  // NOTA: este hook TEM de ficar aqui, antes dos "early returns" mais abaixo — chamar hooks
  // depois deles faz o número de hooks variar entre o render "a carregar" e o normal, e
  // rebenta a página com "Algo correu mal".
  const { data: compareData } = useQuery({
    queryKey: ["compare_same_category", id, categoryId],
    queryFn: async () => {
      const { data } = await supabase.from("products").select("*")
        .eq("category_id", categoryId!).eq("is_active", true).neq("id", id!)
        .order("sales_count", { ascending: false }).order("id").limit(60);
      // Primeiro os do mesmo tipo (capa com capa, cabo com cabo), depois os de preço mais próximo
      const words = (t: string) => colorKey(t).split("-").filter(w => w.length > 3).map(w => w.replace(/s$/, ""));
      const cur = dbProduct as any; const curWords = words(cur?.title || "");
      const score = (p: any) => { const w = words(p.title); return (w[0] && w[0] === curWords[0] ? 10 : 0) + w.slice(1).filter(x => curWords.includes(x)).length; };
      const gap = (p: any) => Math.abs(Math.log((Number(p.price) || 1) / (Number(cur?.price) || 1)));
      const list = (data || []).sort((x: any, y: any) => score(y) - score(x) || gap(x) - gap(y)).slice(0, 6);
      const ids = list.map((p: any) => p.id);
      const cMap: Record<string, string> = {};
      if (ids.length) {
        const { data: m } = await supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true);
        (m || []).forEach((x: any) => { cMap[x.product_id] = x.url; });
      }
      const [opts, storeNames] = await Promise.all([fetchCardOptions([id!, ...ids]), fetchStoreNames(list)]);
      return {
        currentOptions: opts[id!] || null,
        items: list.map((p: any) => ({
          ...p, priceLabel: fmt(p.price), oldLabel: Number(p.old_price) > Number(p.price) ? fmt(p.old_price) : null,
          image: cMap[p.id] || p.image_url || FALLBACK_IMG, options: opts[p.id] || null, storeName: storeNames[p.id] || null,
        })),
      };
    },
    enabled: !!isUuid && !!categoryId && !!dbProduct,
  });
  // Encomendas já confirmadas/enviadas pelo vendedor mas ainda não confirmadas como recebidas pelo comprador — mostram o botão "Já recebi"
  const { data: pendingReceiptOrders = [] } = useQuery({ queryKey: ["user_pending_receipt_orders_for_product", id, user?.id], queryFn: async () => { const { data } = await supabase.from("orders").select("id, status, order_items!inner(product_id)").eq("user_id", user!.id).in("status", ["confirmed", "shipped"]).eq("order_items.product_id", id!); return data || []; }, enabled: !!user && !!isUuid });
  const { data: dbReviews = [] } = useQuery({
    queryKey: ["product_reviews_detail", id],
    queryFn: async () => {
      const { data } = await supabase.from("product_reviews").select("*").eq("product_id", id!).order("created_at", { ascending: false });
      const uids = [...new Set((data || []).map((r: any) => r.user_id))];
      let pMap: Record<string, any> = {};
      if (uids.length) { const { data: profs } = await (supabase as any).from("perfis_publicos").select("id,full_name,avatar_url").in("id", uids); pMap = Object.fromEntries((profs || []).map((p: any) => [p.id, p])); }
      const rids = (data || []).map((r: any) => r.id);
      let repMap: Record<string, any[]> = {};
      if (rids.length) {
        const { data: reps } = await supabase.from("review_replies").select("*").in("review_id", rids).order("created_at");
        if (reps) {
          const ruids = [...new Set(reps.map((r: any) => r.user_id))]; let rpMap: Record<string, any> = {};
          if (ruids.length) { const { data: rp } = await (supabase as any).from("perfis_publicos").select("id,full_name").in("id", ruids); rpMap = Object.fromEntries((rp || []).map((p: any) => [p.id, p])); }
          reps.forEach((r: any) => { if (!repMap[r.review_id]) repMap[r.review_id] = []; repMap[r.review_id].push({ ...r, profile: rpMap[r.user_id] || null }); });
        }
      }
      return (data || []).map((r: any) => ({ ...r, profile: pMap[r.user_id] || null, replies: repMap[r.id] || [] }));
    },
    enabled: !!isUuid,
  });

  // "Veja também" (coluna da direita no computador): um só pedido, com a
  // fotografia incluída, para aparecer logo a seguir ao produto.
  const { data: vejaTambem = [], isLoading: vejaACarregar } = useQuery({
    queryKey: ["veja_tambem", id, categoryId],
    queryFn: async () => {
      const campos = "id,title,price,image_url,category_id,product_media(url,is_cover)";
      const base = () => supabase.from("products").select(campos).eq("is_active", true).neq("id", id!).order("sales_count", { ascending: false }).order("id").limit(4);
      let lista: any[] = categoryId ? ((await base().eq("category_id", categoryId)).data as any[]) || [] : [];
      if (lista.length < 4) {
        const mais = ((await base()).data as any[]) || [];
        lista = [...lista, ...mais.filter((p) => !lista.some((x) => x.id === p.id))].slice(0, 4);
      }
      return lista.map((p: any) => ({ id: p.id, title: p.title, price: fmt(p.price), image: p.product_media?.find((m: any) => m.is_cover)?.url || p.image_url || FALLBACK_IMG }));
    },
    enabled: !!isUuid && !!dbProduct,
    staleTime: 5 * 60 * 1000,
  });

  const { data: relatedDb = [] } = useQuery({
    queryKey: ["related_products", id, categoryId, rawSellerId, (dbProduct as any)?.title],
    queryFn: async () => {
      // A família de categorias é a mesma resposta usada acima (fica em cache)
      const familia: string[] = categoryId
        ? await queryClient.ensureQueryData({ queryKey: ["category_family", categoryId], queryFn: () => fetchFamilia(categoryId) })
        : [];
      const pedir = async (usar: boolean, filter: (q: any) => any, limit: number): Promise<any[]> => {
        if (!usar) return [];
        const { data } = await filter(supabase.from("products").select("*").eq("is_active", true).neq("id", id!).limit(limit));
        return data || [];
      };
      const keyword = ((dbProduct as any)?.title as string | undefined)?.split(" ").filter((w) => w.length > 3)[0];
      // Os quatro pedidos vão ao mesmo tempo; a ordem de prioridade mantém-se
      const grupos = await Promise.all([
        pedir(familia.length > 0, (q) => q.in("category_id", familia).order("sales_count", { ascending: false }), 30), // 1) mesma família
        pedir(!!rawSellerId, (q) => q.eq("seller_id", rawSellerId).order("sales_count", { ascending: false }), 20),    // 2) mesmo vendedor
        pedir(!!keyword, (q) => q.ilike("title", `%${keyword}%`).order("sales_count", { ascending: false }), 20),      // 3) título parecido
        pedir(true, (q) => q.order("sales_count", { ascending: false }), 30),                                          // 4) mais vendidos
      ]);
      const collected: any[] = []; const seen = new Set<string>([id!]);
      grupos.forEach((g, i) => {
        if (i > 0 && collected.length >= 30) return;
        g.forEach((p: any) => { if (!seen.has(p.id)) { seen.add(p.id); collected.push(p); } });
      });

      const ids = collected.map((p: any) => p.id); const cMap: Record<string, string> = {};
      const [{ data: m }, opts] = await Promise.all([
        ids.length ? supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true) : Promise.resolve({ data: [] as any[] }),
        fetchCardOptions(ids),
      ]);
      (m || []).forEach((x: any) => { cMap[x.product_id] = x.url; });
      return collected.map((p: any) => ({
        id: p.id, title: p.title, price: fmt(p.price), rawPrice: Number(p.price), rating: p.rating || 0,
        image: cMap[p.id] || p.image_url || "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop",
        condition: p.condition || null, weight_kg: p.weight_kg || null,
        length_cm: p.length_cm || null, width_cm: p.width_cm || null, height_cm: p.height_cm || null,
        free_shipping: !!p.free_shipping, stock: typeof p.stock === "number" ? p.stock : null,
        total_reviews: p.total_reviews || 0,
        oldPrice: p.old_price ? fmt(p.old_price) : null,
        discountPercent: p.discount_percent || 0,
        badge: p.badge || null,
        category_id: p.category_id || null, salesCount: p.sales_count || 0,
        rawOldPrice: Number(p.old_price) || 0, options: opts[p.id] || null,
      }));
    },
    enabled: !!isUuid && !!dbProduct,
  });

  // ── Vistos recentemente — histórico guardado neste aparelho, do mais recente para o mais antigo ──
  const { data: viewedDb = [] } = useQuery({
    queryKey: ["recently_viewed_detail", id],
    queryFn: async () => {
      const ids = getViewedProducts().filter((x) => x !== id && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 14);
      if (!ids.length) return [];
      const [{ data }, { data: m }, opts] = await Promise.all([
        supabase.from("products").select("*").in("id", ids).eq("is_active", true),
        supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true),
        fetchCardOptions(ids),
      ]);
      const cMap: Record<string, string> = {}; (m || []).forEach((x: any) => { cMap[x.product_id] = x.url; });
      return (data || []).sort((a: any, b: any) => ids.indexOf(a.id) - ids.indexOf(b.id)).map((p: any) => ({
        id: p.id, title: p.title, price: fmt(p.price), rawPrice: Number(p.price), rawOldPrice: Number(p.old_price) || 0, oldPrice: p.old_price ? fmt(p.old_price) : null,
        image: cMap[p.id] || p.image_url || FALLBACK_IMG, rating: p.rating || 0, total_reviews: p.total_reviews || 0,
        free_shipping: !!p.free_shipping, badge: p.badge || null, salesCount: p.sales_count || 0, options: opts[p.id] || null,
      }));
    },
    enabled: !!isUuid,
  });

  // ── Preços reduzidos — produtos de outras categorias com desconto real (preço antigo na BD) ──
  const { data: reducedDb = [] } = useQuery({
    queryKey: ["reduced_products", id, familyCategoryIds.join(",")],
    queryFn: async () => {
      let q = supabase.from("products").select("*").eq("is_active", true).neq("id", id!).gt("discount_percent", 0).not("old_price", "is", null);
      if (familyCategoryIds.length) q = q.not("category_id", "in", `(${familyCategoryIds.join(",")})`);
      const { data } = await q.order("discount_percent", { ascending: false }).order("id").limit(14);
      const ids = (data || []).map((p: any) => p.id); const cMap: Record<string, string> = {};
      const [{ data: m }, opts] = await Promise.all([
        ids.length ? supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true) : Promise.resolve({ data: [] as any[] }),
        fetchCardOptions(ids),
      ]);
      (m || []).forEach((x: any) => { cMap[x.product_id] = x.url; });
      return (data || []).map((p: any) => ({
        id: p.id, title: p.title, price: fmt(p.price), rawPrice: Number(p.price), rawOldPrice: Number(p.old_price) || 0, oldPrice: fmt(p.old_price),
        image: cMap[p.id] || p.image_url || FALLBACK_IMG, rating: p.rating || 0, total_reviews: p.total_reviews || 0,
        free_shipping: !!p.free_shipping, badge: p.badge || null, salesCount: p.sales_count || 0, options: opts[p.id] || null,
      }));
    },
    enabled: !!isUuid && !!dbProduct,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!dbProduct || !isUuid || viewTracked.current) return;
    viewTracked.current = true;
    const p = dbProduct as any;
    trackEvent(id!, "view", { title: p.title, price: p.price, category_id: p.category_id });
  }, [dbProduct, id, isUuid, trackEvent]);

  // ── MAIS PRODUTOS — grelha 2 colunas, carrega mais ao aproximar do fim, até acabarem os produtos ──
  // (Hooks têm de ficar ANTES dos "early returns" mais abaixo — chamar hooks depois deles
  // faz o número de hooks variar entre o render "a carregar" e o render normal, e rebenta a página.)
  const MORE_PAGE_SIZE = 8;
  const [moreProducts, setMoreProducts] = useState<any[]>([]);
  const [moreProductsPage, setMoreProductsPage] = useState(0);
  const [moreProductsLoading, setMoreProductsLoading] = useState(false);
  const [moreProductsDone, setMoreProductsDone] = useState(false);
  const [moreProductsError, setMoreProductsError] = useState(false);
  // Primeiro mostra produtos da mesma família de categorias; quando acabam,
  // continua com o resto da loja — a lista só termina quando não há mais nada.
  const [moreScope, setMoreScope] = useState<"family" | "all">("family");
  const moreSentinelRef = useRef<HTMLDivElement>(null);

  const loadMoreProducts = useCallback(async () => {
    if (moreProductsLoading || moreProductsDone || !isUuid) return;
    setMoreProductsLoading(true);
    setMoreProductsError(false);
    try {
      const seenIds = [id!, ...relatedDb.map((p: any) => p.id), ...moreProducts.map((p: any) => p.id)];
      let q = supabase.from("products").select("*").eq("is_active", true)
        .order("created_at", { ascending: false })
        .range(moreProductsPage * MORE_PAGE_SIZE, moreProductsPage * MORE_PAGE_SIZE + MORE_PAGE_SIZE - 1);
      const useFamily = moreScope === "family" && familyCategoryIds.length > 0;
      if (useFamily) q = q.in("category_id", familyCategoryIds);
      else if (moreScope === "all" && familyCategoryIds.length > 0) q = q.or(`category_id.is.null,category_id.not.in.(${familyCategoryIds.join(",")})`);
      const { data, error } = await q;
      if (error) throw error;
      const fresh = (data || []).filter((p: any) => !seenIds.includes(p.id));
      const ids = fresh.map((p: any) => p.id);
      const cMap: Record<string, string> = {};
      if (ids.length) {
        const { data: m } = await supabase.from("product_media").select("product_id,url").in("product_id", ids).eq("is_cover", true);
        (m || []).forEach((x: any) => { cMap[x.product_id] = x.url; });
      }
      const options = await fetchCardOptions(ids);
      const mapped = fresh.map((p: any) => ({
        options: options[p.id], seller_id: p.seller_id, company_id: p.company_id,
        id: p.id, title: p.title, price: fmt(p.price), rating: p.rating || 0,
        image: cMap[p.id] || p.image_url || FALLBACK_IMG,
        condition: p.condition || null, free_shipping: !!p.free_shipping,
        stock: typeof p.stock === "number" ? p.stock : null,
        total_reviews: p.total_reviews || 0,
        oldPrice: p.old_price ? fmt(p.old_price) : null,
        discountPercent: p.discount_percent || 0,
        badge: p.badge || null,
        salesCount: p.sales_count || 0,
      }));
      setMoreProducts(prev => [...prev, ...mapped]);
      if (!data || data.length < MORE_PAGE_SIZE) {
        if (useFamily) { setMoreScope("all"); setMoreProductsPage(0); }
        else setMoreProductsDone(true);
      } else {
        setMoreProductsPage(prev => prev + 1);
      }
    } catch (e: any) {
      console.error("[mais_produtos]", e?.message || e);
      // Erro passageiro (rede, etc.) — NÃO marca como concluído, para não
      // ficar preso a "sem produtos" para sempre. Mostra opção de tentar de novo.
      setMoreProductsError(true);
    } finally {
      setMoreProductsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moreProductsLoading, moreProductsDone, isUuid, id, moreProductsPage, moreScope, familyCategoryIds.join(",")]);

  const moreProductsStartedRef = useRef(false);
  // Carrega a primeira página assim que o produto E a família de categorias estiverem prontos
  // (só uma vez). Esperar pela família evita a corrida em que, ao voltar para uma página de
  // produto já visitada (dbProduct vem logo da cache), a 1ª chamada dispara antes de
  // familyCategoryIds estar pronta e a lista fica vazia.
  useEffect(() => {
    const familyReady = !categoryId || !familyCategoryIdsLoading;
    if (isUuid && dbProduct && familyReady && !moreProductsStartedRef.current) {
      moreProductsStartedRef.current = true;
      loadMoreProducts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUuid, dbProduct, categoryId, familyCategoryIdsLoading]);

  // Infinite scroll: assim que a sentinela entra na vista, pede a página seguinte
  useEffect(() => {
    const el = moreSentinelRef.current;
    if (!el || moreProductsDone) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !moreProductsLoading) loadMoreProducts();
    }, { rootMargin: "300px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMoreProducts, moreProductsDone, moreProductsLoading]);

  const handlePublisherNavigate = () => {
    if (!publisher) return;
    trackEvent(id!, "seller_view", { seller_id: publisher.id });
    if (publisher.__type === "company") navigate(`/empresa/${publisher.id ?? rawCompanyId}`);
    else navigate(`/vendedor/${publisher.id ?? rawSellerId}`);
  };

  const handleFavorite = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!user) { navigate("/auth"); return; }
    trackEvent(id!, "favorite", { action: isFavorite(id!) ? "remove" : "add" });
    toggleFavorite(id!);
  };

  const handleShare = async () => {
    trackEvent(id!, "share", {});

    const title = (dbProduct as any)?.title || "Produto";
    const price = activePrice;
    const desc = `${(dbProduct as any)?.description?.slice(0, 100) || ""}${price ? `\n💰 ${price}` : ""}`;
    const url = window.location.href;

    try {
      if (navigator.share) {
        // Tenta partilhar com imagem como ficheiro
        if (currentImageUrl) {
          try {
            const res = await fetch(currentImageUrl);
            const blob = await res.blob();
            const ext = blob.type.includes("png") ? "png" : "jpg";
            const file = new File([blob], `produto.${ext}`, { type: blob.type });

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
              await navigator.share({ title, text: `${desc}\n\n${url}`, files: [file] });
              return;
            }
          } catch (_) {
            // Se falhar o download da imagem, continua sem imagem
          }
        }

        // Partilha sem imagem mas com título, descrição e link
        await navigator.share({ title, text: `${desc}\n\n${url}` });
        return;
      }

      // Fallback: copia tudo para a área de transferência
      await navigator.clipboard.writeText(`${title}\n${desc}\n\n${url}`);
      toast.success("Link copiado!");
    } catch (err: any) {
      if (err?.name !== "AbortError") toast.error("Não foi possível partilhar");
    }
  };

  const getVariantId = () => Object.values(selectedSubVariants).find(Boolean) || Object.values(selectedVariants).find(Boolean) || undefined;

  const goToSection = (sid: string) => {
    if (sid === "produto") { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    document.getElementById(sid)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Quem chega por «…#avaliacoes» (do pedido entregue, por exemplo) vai direito lá
  useEffect(() => {
    if (window.location.hash !== "#avaliacoes") return;
    let tentativas = 0;
    const t = setInterval(() => {
      const el = document.getElementById("avaliacoes");
      if (el) el.scrollIntoView({ block: "start" });
      if (el || ++tentativas > 20) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [id]);

  // Animação "voa para o carrinho": a foto do produto encolhe e voa até ao ícone
  // do carrinho, que dá um pequeno salto. Desligada se o telemóvel pedir menos movimento.
  const flyToCart = (imgUrl: string) => {
    const alvo = window.innerWidth >= 768
      ? [...document.querySelectorAll<HTMLElement>("[data-cesto]")].find((d) => d.getBoundingClientRect().width > 0)
      : cartIconRef.current;
    const target = alvo?.getBoundingClientRect();
    if (!target || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const g = galleryRef.current?.getBoundingClientRect();
    const fromVisible = g && g.bottom > 80 && g.top < window.innerHeight;
    const size = 72;
    const sx = fromVisible ? g!.left + g!.width / 2 - size / 2 : window.innerWidth / 2 - size / 2;
    const sy = fromVisible ? g!.top + g!.height / 2 - size / 2 : window.innerHeight - 140;
    const el = document.createElement("img");
    el.src = imgUrl;
    Object.assign(el.style, { position: "fixed", left: `${sx}px`, top: `${sy}px`, width: `${size}px`, height: `${size}px`, objectFit: "cover", borderRadius: "14px", zIndex: "200", pointerEvents: "none", boxShadow: "0 8px 24px rgba(0,0,0,.25)" });
    document.body.appendChild(el);
    const dx = target.left + target.width / 2 - (sx + size / 2);
    const dy = target.top + target.height / 2 - (sy + size / 2);
    const anim = el.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(0.7)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.15)`, opacity: 0.6 },
    ], { duration: 650, easing: "cubic-bezier(.5,0,.3,1)" });
    anim.onfinish = () => {
      el.remove();
      alvo?.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 300 });
    };
  };

  // Com tamanhos ou cores, é preciso escolher antes de comprar
  const faltaEscolher = () => {
    const falta = opcaoEmFalta(dbVariants as any[], selectedVariants, selectedSubVariants);
    if (!falta) return false;
    toast.info(`Escolhe ${falta === "cor" || falta === "opção" ? "a" : "o"} ${falta} primeiro.`);
    document.getElementById("opcoes")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  };

  // ── FIX 2: Carrinho — não bloqueia "Comprar agora" ───────────────────────
  const handleAddToCart = () => {
    if (!isUuid) { toast.info("Produto de demonstração"); return; }
    if (faltaEscolher()) return;
    if (!user) { pedirContacto(navigate, juntarAoCarrinho); return; }
    juntarAoCarrinho();
  };

  const juntarAoCarrinho = () => {
    trackEvent(id!, "add_to_cart", { quantity: qty });
    const imgUrl = currentImageUrl;
    addToCart.mutate({ productId: id!, quantity: qty, variantId: getVariantId() }, {
      onSuccess: () => {
        flyToCart(imgUrl);
        // Actualiza já o número no ícone do carrinho (antes só mudava ao fim de 15 s)
        queryClient.invalidateQueries({ queryKey: ["cart_count"] });
      },
    });
  };

  // ── FIX 2: Comprar agora — estado próprio, ignora carrinho ───────────────
  const handleBuyNow = () => {
    if (!isUuid) { toast.info("Produto de demonstração"); return; }
    if (faltaEscolher()) return;
    if (!user) { pedirContacto(navigate, irComprar); return; }
    irComprar();
  };

  const irComprar = () => {
    setBuyingNow(true);
    trackEvent(id!, "buy_now", { quantity: qty });
    navigate("/checkout", {
      state: {
        soloProduct: {
          productId: id!,
          quantity: qty,
          variantId: getVariantId() || null,
        },
      },
    });
    setBuyingNow(false);
  };

  const handleZoom = () => { trackEvent(id!, "image_zoom", { image_index: selectedImage }); setZoomOpen(true); };

  if (!dbProduct && isUuid && loadingProduct)
    return (
      // Esqueleto com a forma da página — parece mais rápido do que um ícone a girar
      <div className="min-h-screen bg-white md:max-w-6xl md:mx-auto md:grid md:grid-cols-2 md:gap-10 md:px-6 md:pt-20" aria-busy>
        <div className="w-full animate-pulse md:rounded-2xl" style={{ aspectRatio: "1/1", background: "#EEEBE4" }} />
        <div className="px-4 pt-4 md:px-0 space-y-3">
          <div className="h-9 w-40 rounded-lg animate-pulse" style={{ background: "#EEEBE4" }} />
          <div className="h-4 w-full rounded animate-pulse" style={{ background: "#EEEBE4" }} />
          <div className="h-4 w-3/4 rounded animate-pulse" style={{ background: "#EEEBE4" }} />
          <div className="h-16 w-full rounded-xl animate-pulse" style={{ background: "#EEEBE4" }} />
        </div>
      </div>
    );

  const staticProduct = allProducts.find(p => p.id === Number(id));
  const productBase: any = dbProduct || staticProduct;
  if (!productBase) return (
    <div className="min-h-screen flex items-center justify-center text-center px-6 bg-white">
      <div>
        <h2 className="text-lg font-bold mb-2 text-gray-900">Produto não encontrado</h2>
        <button onClick={() => navigate("/")} className="text-sm font-semibold" style={{ color: N.accent }}>Voltar à home</button>
      </div>
    </div>
  );

  const coverUrl = dbMedia.find((m: any) => m.is_cover)?.url || dbMedia[0]?.url || productBase.image_url || "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop";
  const product = {
    id: productBase.id, title: productBase.title, price: fmt(productBase.price),
    oldPrice: productBase.old_price ? fmt(productBase.old_price) : undefined,
    discount: productBase.discount_percent ? `-${productBase.discount_percent}%` : undefined,
    image: coverUrl, rating: productBase.rating || undefined, reviews: productBase.total_reviews || undefined,
    freeShipping: productBase.free_shipping || false, badge: productBase.badge || undefined,
    description: productBase.description || "", category_id: productBase.category_id,
    sku: productBase.sku || null, condition: productBase.condition || null,
    weight_kg: productBase.weight_kg || null, length_cm: productBase.length_cm || null,
    width_cm: productBase.width_cm || null, height_cm: productBase.height_cm || null,
  };

  // ── FIX: normaliza o tipo de variante (trim + lowercase) para evitar que
  // "Estilo", "estilo" ou "Estilo " virem grupos diferentes. O texto original
  // (primeira ocorrência) é guardado em *Labels para continuar a exibir bonito.
  const normType = (t: string) => (t || "").trim().toLowerCase();

  const parentVariants = (dbVariants as any[]).filter((v: any) => !v.parent_id);
  const childVariants  = (dbVariants as any[]).filter((v: any) =>  v.parent_id);
  const variantGroups: Record<string, any[]> = {};
  const variantGroupLabels: Record<string, string> = {};
  parentVariants.forEach((v: any) => {
    const key = normType(v.variant_type);
    if (!variantGroups[key]) { variantGroups[key] = []; variantGroupLabels[key] = v.variant_type; }
    variantGroups[key].push(v);
  });

  const selectedParentIds = Object.values(selectedVariants).filter(Boolean);
  const activeChildren = childVariants.filter((c: any) =>
    selectedParentIds.length > 0 ? selectedParentIds.includes(c.parent_id) : true
  );
  const childGroups: Record<string, any[]> = {};
  const childGroupLabels: Record<string, string> = {};
  activeChildren.forEach((v: any) => {
    const key = normType(v.variant_type);
    if (!childGroups[key]) { childGroups[key] = []; childGroupLabels[key] = v.variant_type; }
    if (!childGroups[key].some((x: any) => x.name === v.name)) {
      childGroups[key].push(v);
    }
  });

  // A opção filha (ex.: tamanho) manda no preço, tal como no servidor; a fotografia pode vir da mãe (a cor)
  const escolhida = (ids: Record<string, string>) => (dbVariants as any[]).find((v: any) => Object.values(ids).includes(v.id));
  const filhaEscolhida = escolhida(selectedSubVariants);
  const maeEscolhida = escolhida(selectedVariants);
  const precoDaOpcao = Number((filhaEscolhida ?? maeEscolhida)?.price_override || 0);
  const activePrice   = precoDaOpcao ? fmt(precoDaOpcao) : product.price;
  const variantImage  = filhaEscolhida?.image_url || maeEscolhida?.image_url || null;
  const images        = dbMedia.length > 0 ? dbMedia.map((m: any) => ({ url: m.url, type: m.type || "image" })) : [{ url: product.image, type: "image" }];
  const displayImages = variantImage ? [{ url: variantImage, type: "image" }, ...images.filter(i => i.url !== variantImage)] : images;
  const currentImageUrl = displayImages[selectedImage]?.url || product.image;
  const isFavorited = isFavorite(id!);

  // ── Galeria: índice da foto visível acompanha o dedo; botões levam a uma foto ──
  const onGalleryScroll = () => {
    const el = galleryTrackRef.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== selectedImage) setSelectedImage(i);
  };
  const scrollGalleryTo = (i: number, smooth = true) => {
    const el = galleryTrackRef.current;
    setSelectedImage(i);
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  };
  const videoIndex = displayImages.findIndex(img => img.type === "video");

  // ── Preço: números reais para a faixa de oferta e o "Poupa X Kz" ──
  const activePriceNum = precoDaOpcao || Number(productBase.price || 0);
  const oldPriceNum = Number(productBase.old_price || 0);
  const savingKz = oldPriceNum > activePriceNum ? oldPriceNum - activePriceNum : 0;
  const hasDeal = !!product.discount || savingKz > 0;
  const salesCount = Number(productBase.sales_count || 0);

  // ── WhatsApp: abre a conversa já com o nome do produto e o link ──
  const whatsappLink = (() => {
    if (!whatsappUrl) return "";
    const msg = `Olá! Tenho interesse neste produto: ${product.title} (${activePrice})\n${typeof window !== "undefined" ? window.location.href : ""}`;
    const isWa = /^https:\/\/(wa\.me|api\.whatsapp\.com|(www\.)?whatsapp\.com)\//i.test(whatsappUrl);
    if (!isWa) return whatsappUrl;
    return `${whatsappUrl}${whatsappUrl.includes("?") ? "&" : "?"}text=${encodeURIComponent(msg)}`;
  })();

  // ── Stock baixo (dado real) ──
  const stockLeft = typeof productBase.stock === "number" ? productBase.stock : null;
  const lowStock = stockLeft !== null && stockLeft > 0 && stockLeft <= 5;

  // ── Características principais: frases/linhas da própria descrição ──
  const bulletLines = String(product.description || "").split("\n").filter(l => l.trim().startsWith("•"));
  const keyFeatures: string[] = (bulletLines.length > 1 ? bulletLines.join("\n") : String(product.description || ""))
    .split(/\n+|(?<=[.!?])\s+/)
    .map(t => t.replace(/^[\s•\-*✓✔·]+/, "").trim())
    .filter(t => t.length > 3);

  // ── Destaques: só factos reais do produto ──
  const highlightChips: string[] = [
    product.condition ? (conditionLabels[product.condition] || product.condition) : null,
    product.freeShipping ? "Frete grátis" : null,
    stockLeft !== null && stockLeft > 0 ? "Em stock" : null,
    "Pague na entrega",
    "Devolução grátis",
    product.weight_kg ? `${product.weight_kg} kg` : null,
  ].filter(Boolean) as string[];

  // ── "+ Adicionar" dos carrosséis ──
  const quickAdd = (p: any) => {
    if (!user) { pedirContacto(navigate, () => juntarOutro(p)); return; }
    juntarOutro(p);
  };

  const juntarOutro = (p: any) => {
    trackEvent(id!, "add_to_cart", { quantity: 1, from_product_id: p.id, section: "carousel" });
    addToCart.mutate({ productId: p.id, quantity: 1 }, {
      onSuccess: () => { flyToCart(p.image); queryClient.invalidateQueries({ queryKey: ["cart_count"] }); },
    });
  };

  // ── Bloco de etiquetas + título + estrelas (no telemóvel vem antes da galeria) ──
  const titleBlock = (
    <>
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        {product.discount && <span className="px-2 py-0.5 rounded text-[11px] font-black text-white" style={{ background: "#C8102E" }}>Desconto {product.discount}</span>}
        {product.badge && String(product.badge).trim() && (
          <span className="px-2 py-0.5 rounded text-[11px] font-black text-white flex items-center gap-1" style={{ background: String(product.badge).toUpperCase() === "HOT" ? N.flame : N.ink }}>
            {String(product.badge).toUpperCase() === "HOT" && <Flame className="w-3 h-3" />}{product.badge}
          </span>
        )}
        {salesCount > 0 && <span className="px-2 py-0.5 rounded border text-[11px] font-semibold" style={{ borderColor: "#93C5FD", color: "#1D4ED8" }}>{salesCount}+ vendidos</span>}
        {liveViewerCount > 1 && <span className="px-2 py-0.5 rounded border text-[11px] font-semibold" style={{ borderColor: "#86EFAC", color: N.palm }}>{liveViewerCount} a ver agora</span>}
      </div>
      {/* loja à esquerda, favorito e partilhar à direita; o título usa a largura toda */}
      <div className="flex items-center justify-between gap-3 min-h-9">
        <div className="min-w-0">
          {publisher && !loadingPublisher && (
            <button onClick={handlePublisherNavigate} className="text-[13.5px] font-semibold underline underline-offset-2 flex items-center gap-1 text-left" style={{ color: LINK }}>
              {publisher.name}{publisher.is_verified && <BadgeCheck className="w-3.5 h-3.5 text-blue-500" />}
            </button>
          )}
        </div>
        <div className="flex md:hidden flex-shrink-0 gap-2">
          <button onClick={handleFavorite} aria-label="Favorito" className="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center bg-white active:scale-90 transition-transform">
            <Heart className="w-[18px] h-[18px]" style={{ color: isFavorited ? N.flame : LINK, fill: isFavorited ? N.flame : "none" }} />
          </button>
          <button onClick={handleShare} aria-label="Partilhar" className="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center bg-white active:scale-90 transition-transform">
            <Share2 className="w-[18px] h-[18px]" style={{ color: LINK }} />
          </button>
        </div>
      </div>
      <h1 className="text-[21px] md:text-[26px] font-extrabold leading-tight tracking-tight text-gray-900 mt-1.5" style={{ textWrap: "balance" } as any}>{product.title}</h1>
      <button onClick={() => goToSection("avaliacoes")} className="flex items-center gap-1.5 mt-1.5 text-[12.5px] text-gray-600">
        <img src={ratingImg(product.rating || 0)} alt="" className="h-3.5 w-auto" draggable={false} />
        {product.rating
          ? <><span>({Number(product.rating).toFixed(1)})</span><span className="text-gray-300">|</span><span className="underline underline-offset-2 font-semibold" style={{ color: "#0053E2" }}>{product.reviews || 0} avaliações</span></>
          : <span>Sem avaliações ainda</span>}
      </button>
      <div className="flex items-center gap-3 mt-2 text-[12px] text-gray-700 flex-wrap">
        <span className="flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> {product.freeShipping ? "Frete grátis" : "Entrega em todo o país"}</span>
        <span className="flex items-center gap-1"><RotateCcw className="w-3.5 h-3.5" /> Devolução grátis 3 dias</span>
      </div>
    </>
  );

  const typeLabels: Record<string, string> = { color: "Cor", size: "Tamanho", material: "Material", style: "Estilo", weight: "Peso", capacity: "Capacidade", model: "Modelo", voltage: "Voltagem", pack: "Pacote", other: "Opção" };
  const dimensionsStr = (product.length_cm && product.width_cm && product.height_cm) ? `${product.length_cm} × ${product.width_cm} × ${product.height_cm} cm` : null;

  const specRows: { label: string; value: string; onClick?: () => void }[] = [
    ...Object.entries(((dbProduct as any)?.specs || {}) as Record<string, string>).map(([label, value]) => ({ label, value })),
    categoryName       ? { label: "Categoria",  value: categoryName, onClick: () => navigate(`/categoria/${encodeURIComponent(categoryName)}`) } : null,
    product.condition  ? { label: "Condição",   value: conditionLabels[product.condition] || product.condition }  : null,
    product.sku        ? { label: "SKU",         value: product.sku }                                              : null,
    product.weight_kg  ? { label: "Peso",        value: `${product.weight_kg} kg` }                               : null,
    dimensionsStr      ? { label: "Dimensões",   value: dimensionsStr }                                            : null,
    product.freeShipping ? { label: "Frete",     value: "Grátis para Luanda" }                                    : null,
    { label: "Devolução",  value: "Grátis até 3 dias" },
    { label: "Pagamento",  value: "Seguro e encriptado" },
    { label: "Entrega",    value: "Até 3 dias" },
    publisher?.name    ? { label: "Vendedor",    value: publisher.name, onClick: handlePublisherNavigate }         : null,
    publisher?.province? { label: "Localização", value: String(publisher.province).replace(/0+$/, "").trim() }    : null,
  ].filter(Boolean) as { label: string; value: string; onClick?: () => void }[];

  // Candidatos à tabela de comparação — têm de ser EXATAMENTE a mesma categoria e
  // subcategoria do produto atual (category_id é a subcategoria/folha; ao bater certo,
  // a categoria-mãe bate automaticamente). Query própria, sem os fallbacks relaxados de
  // "related_products" (mesmo vendedor, título parecido, mais vendidos em geral) — aqui
  // é tudo ou nada: mesma subcategoria, ponto final.
  const familyProducts = relatedDb.filter((p: any) => p.category_id && familyCategoryIds.includes(p.category_id));
  const relatedIsCategory = familyProducts.length >= 3;
  const relatedProducts = [...(relatedIsCategory ? familyProducts : relatedDb)]
    .sort((a: any, b: any) => b.salesCount - a.salesCount || b.discountPercent - a.discountPercent).slice(0, 14);
  const relatedHasSales = relatedProducts.some((p: any) => p.salesCount > 0);

  // Fila de cartões usada em "Mais nesta categoria" e em "Preços reduzidos"
  // Convite que ocupa o resto da linha quando há poucos produtos (computador)
  const conviteDe = (section: string) =>
    section === "reduced" ? { titulo: "Mais preços baixos", texto: "Vê tudo o que está com desconto esta semana.", botao: "Ver promoções", ir: () => navigate("/promocoes") }
    : section === "related" && relatedIsCategory && categoryName ? { titulo: `Há mais em ${categoryName}`, texto: "Vê a categoria toda e compara preços.", botao: "Ver categoria", ir: () => navigate(`/categoria/${encodeURIComponent(categoryName)}`) }
    : { titulo: "Continua a explorar", texto: "Há muito mais à tua espera nas categorias do Zangu.", botao: "Ver categorias", ir: () => navigate("/categorias") };

  const renderCarousel = (items: any[], section: string) => {
    const top = Math.max(0, ...items.map((p: any) => p.salesCount || 0));
    const showColors = items.some((p: any) => p.options?.colors?.length);
    return (
      <LinhaCheia convite={conviteDe(section)} celular="flex gap-4 overflow-x-auto scrollbar-hide snap-x pb-1 -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:grid md:gap-x-3 md:gap-y-5 md:overflow-visible">
        {items.map((p: any) => (
          <CarouselCard key={p.id} product={p} showColors={showColors} bestSeller={top > 0 && p.salesCount === top}
            liked={isFavorite(p.id)}
            onLike={() => { if (!user) { navigate("/auth"); return; } toggleFavorite(p.id); }}
            onOpen={() => { trackEvent(id!, "card_tap", { tapped_product_id: p.id, section }); navigate(`/produto/${p.id}`); }}
            onAdd={() => quickAdd(p)} />
        ))}
      </LinhaCheia>
    );
  };
  const popularityBadge = product.reviews && product.reviews > 200 ? `Em ${Math.floor(product.reviews / 5)}+ carrinhos` : null;

  const VariantPill = ({ v, selected, onSelect, esgotada }: { v: any; selected: boolean; onSelect: () => void; esgotada: boolean }) => {
    const contorno = { border: selected ? "2px solid #111827" : "1px solid #D1D5DB" };
    if (v.image_url) {
      return (
        <button onClick={onSelect} disabled={esgotada} aria-pressed={selected} aria-label={v.name} title={v.name}
          className="relative w-14 h-14 rounded-[4px] overflow-hidden bg-white disabled:opacity-40" style={contorno}>
          <img src={v.image_url} alt="" loading="lazy" className="w-full h-full object-cover" />
          {selected && <span className="absolute right-0 top-0 bg-[#111827] text-white"><Check className="w-3 h-3" strokeWidth={3} /></span>}
        </button>
      );
    }
    return (
      <button onClick={onSelect} disabled={esgotada} aria-pressed={selected}
        className={`min-w-[46px] h-10 px-3 rounded-[4px] flex items-center justify-center gap-1.5 text-[13.5px] bg-white text-gray-900 disabled:text-gray-400 disabled:line-through disabled:bg-gray-50 ${selected ? "font-bold" : "font-medium"}`} style={contorno}>
        {v.value?.startsWith("#") && <span className="w-4 h-4 rounded-full border border-gray-300" style={{ background: v.value }} />}
        {v.name}
      </button>
    );
  };

  const totalVariantGroupCount = Object.keys(variantGroups).length + Object.keys(childGroups).length;

  // Todos os grupos à vista (cor e, por baixo, tamanho): escolhe-se com dois toques
  const allVariantGroupEntries = [
    ...Object.entries(variantGroups).map(([type, variants]) => ({
      key: `parent:${type}`, type, variants, isChild: false,
      label: typeLabels[type] || variantGroupLabels[type] || type,
    })),
    ...Object.entries(childGroups).map(([type, variants]) => ({
      key: `child:${type}`, type, variants, isChild: true,
      label: typeLabels[type] || childGroupLabels[type] || type,
    })),
  ];

  const handleVariantSelect = (entry: { type: string; isChild: boolean }, v: any) => {
    if (v.image_url) requestAnimationFrame(() => scrollGalleryTo(0, false));
    if (entry.isChild) {
      setSelectedSubVariants(p => ({ ...p, [entry.type]: p[entry.type] === v.id ? "" : v.id }));
      trackEvent(id!, "variant_select", { variant_id: v.id, variant_type: entry.type, is_sub: true });
      return;
    }
    const maes = { ...selectedVariants, [entry.type]: selectedVariants[entry.type] === v.id ? "" : v.id };
    setSelectedVariants(maes);
    // Mantém o mesmo tamanho na nova cor, se houver; senão pede para escolher outra vez
    setSelectedSubVariants(filhas => Object.fromEntries(Object.entries(filhas).map(([tipo, idAnterior]) => {
      const nome = childVariants.find((c: any) => c.id === idAnterior)?.name;
      const nova = childVariants.find((c: any) => Object.values(maes).includes(c.parent_id) && c.name === nome && c.stock !== 0);
      return [tipo, nova?.id ?? ""];
    })));
    trackEvent(id!, "variant_select", { variant_id: v.id, variant_type: entry.type });
  };

  // Abas da página: no telemóvel ficam por baixo do cabeçalho do produto;
  // no computador ocupam a barra dos departamentos do cabeçalho do site
  const abas = (
    <div className={`absolute left-0 right-0 top-full md:inset-0 border-b transition-all duration-200 ${headerSolid ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"}`}
      style={{ background: "#FFF9F1", borderColor: "#FFD9B0" }}>
      <div className="flex justify-between md:justify-start gap-0.5 md:gap-4 px-1 md:px-6 h-12 md:h-11 md:max-w-[1920px] md:mx-auto items-center text-[12px] md:text-[14px] font-semibold overflow-x-auto scrollbar-hide">
        {[
          { id: "produto", label: "Produto", Icon: Package },
          compareData?.items.length ? { id: "comparar", label: "Comparar", Icon: Scale } : { id: "detalhes", label: "Detalhes", Icon: LayoutGrid },
          { id: "avaliacoes", label: "Avaliações", Icon: Star },
          { id: "recomendados", label: "Recomendados", Icon: ThumbsUp },
        ].map(t => (
          <button key={t.id} onClick={() => goToSection(t.id)}
            className="flex items-center gap-1 h-9 px-1.5 rounded-full transition-colors whitespace-nowrap"
            style={activeTab === t.id ? { background: "#3D1C08", color: "#fff", boxShadow: "0 4px 0 -1px #FF6A00" } : { color: "#3D1C08" }}>
            <t.Icon className="w-3.5 h-3.5" style={{ color: "#FF6A00" }} />{t.label}
          </button>
        ))}
        <div className="hidden md:flex ml-auto items-center gap-3">
          <span className="hidden xl:block max-w-[380px] truncate text-[13px]" style={{ color: "#3D1C08" }}>{product.title}</span>
          <span className="text-[19px] font-black whitespace-nowrap" style={{ color: "#FF6A00" }}>{fmt(activePriceNum)}</span>
          <button onClick={handleAddToCart} disabled={addToCart.isPending} className="h-9 px-4 rounded-lg border-2 font-bold text-[13px] whitespace-nowrap disabled:opacity-60" style={{ borderColor: "#3D1C08", color: "#3D1C08" }}>Carrinho</button>
          <button onClick={handleBuyNow} disabled={buyingNow} className="h-9 px-5 rounded-lg font-bold text-[13px] text-white whitespace-nowrap disabled:opacity-60" style={{ background: N.flame }}>Comprar agora</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="pdp-texto min-h-screen bg-white">
      {zoomOpen && <ZoomLightbox images={displayImages} index={selectedImage} onClose={() => { setZoomOpen(false); requestAnimationFrame(() => scrollGalleryTo(selectedImage, false)); }} onChange={setSelectedImage} onShare={handleShare} />}

      {/* ── CABEÇALHO ── com as cores da marca (creme + castanho), igual ao resto do site.
           No topo: voltar · logótipo Zangu · partilhar · carrinho, e a barra de pesquisa.
           Quando a pessoa passa a galeria, o logótipo dá lugar à miniatura do produto com o
           preço, a pesquisa recolhe e aparecem as abas Produto · Detalhes · Avaliações · Recomendados. */}
      <div ref={headerRef} className="md:hidden sticky top-0 z-50" style={{
        background: "#FDF1E2",
        paddingTop: "env(safe-area-inset-top)",
        boxShadow: headerSolid ? "0 2px 16px rgba(74,46,10,0.16)" : "0 1px 0 rgba(74,46,10,0.08)",
        transition: "box-shadow .25s ease",
      }}>
        <div className="w-full flex items-center gap-2 md:gap-4 px-3 md:px-6 h-[68px]">
          <button onClick={() => navigate(-1)} aria-label="Voltar"
            className="w-10 h-10 flex-shrink-0 rounded-2xl flex items-center justify-center active:scale-95 transition-transform"
            style={{ background: "#4A2E0A", boxShadow: "0 2px 6px rgba(74,46,10,0.25)" }}>
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>

          <div className="relative flex-1 md:flex-none md:w-[150px] min-w-0 h-[52px]">
            {/* Logótipo (no topo da página) */}
            <a href="/" aria-label="Zangu Shopping — início"
              className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ${headerSolid ? "md:opacity-100 opacity-0 -translate-y-2 pointer-events-none md:pointer-events-auto md:translate-y-0" : "opacity-100 translate-y-0"}`}>
              <img src={zanguLogo} alt="Zangu Shopping" style={{ height: 28, width: "auto", maxWidth: 130, objectFit: "contain" }} />
            </a>
            {/* Miniatura + nome + preço (depois de passar a galeria, no telemóvel) */}
            <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className={`md:hidden absolute inset-0 flex items-center gap-2.5 text-left transition-all duration-200 ${headerSolid ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"}`}>
              {displayImages[0]?.url && displayImages[0]?.type !== "video" && (
                <img src={displayImages[0].url} alt="" className="w-[50px] h-[50px] rounded-lg object-contain flex-shrink-0 bg-white" style={{ border: "1px solid #E8D9C2" }} />
              )}
              <span className="min-w-0 leading-tight">
                <span className="block text-[15.5px] font-bold truncate" style={{ color: "#2B1A10" }}>{product.title}</span>
                <span className="block text-[19px] font-black mt-0.5" style={{ color: "#FF6A00" }}>{fmt(activePriceNum)}</span>
              </span>
            </button>
          </div>

          {/* Pesquisa no computador */}
          <form onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get("q") || "").trim(); if (q) navigate(`/pesquisa?q=${encodeURIComponent(q)}`); }}
            className="hidden md:flex flex-1 min-w-0 items-center h-11 rounded-2xl bg-white" style={{ boxShadow: "0 1px 6px rgba(74,46,10,0.14)" }}>
            <Search className="w-4 h-4 ml-3.5 flex-shrink-0" style={{ color: "#8A6A45" }} />
            <input name="q" type="search" placeholder="Pesquisar no Zangu Shopping" className="flex-1 min-w-0 h-full px-2.5 bg-transparent text-[15px] focus:outline-none" style={{ color: "#4A2E0A" }} />
            <button type="submit" className="h-9 px-6 mr-1 rounded-xl text-[13px] font-bold text-white flex-shrink-0" style={{ background: N.flame }}>Procurar</button>
          </form>

          <button onClick={handleShare} aria-label="Partilhar"
            className="w-10 h-10 flex-shrink-0 rounded-2xl flex items-center justify-center bg-white active:scale-95 transition-transform"
            style={{ boxShadow: "0 1px 6px rgba(74,46,10,0.15)" }}>
            <Share2 className="w-[18px] h-[18px]" style={{ color: "#4A2E0A" }} />
          </button>
          <button ref={cartIconRef} onClick={() => navigate("/carrinho")} aria-label="Carrinho"
            className="relative w-10 h-10 flex-shrink-0 rounded-2xl flex items-center justify-center active:scale-95 transition-transform"
            style={{ background: "#fff", boxShadow: "0 1px 6px rgba(74,46,10,0.15)" }}>
            <Carro className="h-[25px]" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center text-[10px] font-bold text-white leading-none"
                style={{ background: "#E53935", border: "2px solid #FDF1E2" }}>
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </button>
        </div>

        {!ecraGrande && abas}
      </div>
      {barraPc && headerSolid && createPortal(abas, barraPc)}

      {/* Barra de pesquisa — logo abaixo do cabeçalho; sobe com a página (não salta) */}
      <div className="md:hidden px-3 pb-2.5" style={{ background: "#FDF1E2" }}>
        <form onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get("q") || "").trim(); if (q) navigate(`/pesquisa?q=${encodeURIComponent(q)}`); }}
          className="flex items-center h-11 rounded-2xl bg-white" style={{ boxShadow: "0 1px 6px rgba(74,46,10,0.14)" }}>
          <Search className="w-4 h-4 ml-3.5 flex-shrink-0" style={{ color: "#8A6A45" }} />
          <input name="q" type="search" enterKeyHint="search" placeholder="Pesquisar no Zangu Shopping"
            className="flex-1 min-w-0 h-full px-2.5 bg-transparent focus:outline-none placeholder:text-[#A08B74]"
            style={{ color: "#4A2E0A", fontSize: 16 }} />
          <button type="submit" className="h-9 px-4 mr-1 rounded-xl text-[13px] font-bold text-white flex-shrink-0" style={{ background: N.flame }}>
            Procurar
          </button>
        </form>
      </div>

      <div className="pdp-body w-full">

        {/* ── TOPO (ordem da Walmart): etiquetas, título e estrelas → galeria → preço →
             opções → destaques → como vai receber → botões → características. ── */}
        <div className="md:grid md:grid-cols-2 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(320px,380px)] md:gap-6 2xl:gap-8 md:px-6 md:pt-5 md:pb-6">

          {/* GALERIA (+ no telemóvel, o título vem antes dela) */}
          <div className="min-w-0 md:sticky md:top-[124px] md:self-start">
            <div className="md:hidden px-4 pt-3 pb-3">{titleBlock}</div>

            <div ref={galleryRef} className="relative md:rounded-xl md:overflow-hidden md:border md:border-gray-200 md:!bg-white" style={{ background: "#F6F4EF" }}>
              <div ref={galleryTrackRef} onScroll={onGalleryScroll}
                className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide"
                style={{ overscrollBehaviorX: "contain" }}>
                {displayImages.map((img, i) => (
                  <div key={`${img.url}-${i}`} className="w-full flex-shrink-0 snap-center snap-always md:!aspect-auto md:h-[calc(100vh-270px)] md:min-h-[400px]" style={{ aspectRatio: "1/1" }}>
                    {img.type === "video"
                      ? <video src={img.url} controls playsInline muted preload="metadata" className="w-full h-full object-contain bg-black" />
                      : <img src={img.url} alt={i === 0 ? product.title : ""} onClick={handleZoom}
                          loading={i === 0 ? "eager" : "lazy"} decoding="async" draggable={false}
                          className="w-full h-full object-contain cursor-zoom-in select-none" />}
                  </div>
                ))}
              </div>
              <div className="hidden md:flex absolute right-3 top-3 z-10 flex-col gap-2">
                <button onClick={handleFavorite} aria-label="Favorito" className="w-10 h-10 rounded-full border border-gray-200 shadow-sm flex items-center justify-center bg-white">
                  <Heart className="w-[17px] h-[17px]" style={{ color: isFavorited ? N.flame : "#374151", fill: isFavorited ? N.flame : "none" }} />
                </button>
                <button onClick={handleShare} aria-label="Partilhar" className="w-10 h-10 rounded-full border border-gray-200 shadow-sm flex items-center justify-center bg-white">
                  <Share2 className="w-4 h-4 text-gray-700" />
                </button>
              </div>
              {product.discount && (
                <span className="absolute left-3 top-3 px-2 py-1 rounded-md text-xs font-black text-white shadow pointer-events-none" style={{ background: N.flame }}>{product.discount}</span>
              )}
              {videoIndex >= 0 && videoIndex !== selectedImage && (
                <button onClick={() => scrollGalleryTo(videoIndex)}
                  className="absolute right-3 bottom-3 flex items-center gap-1 px-2.5 h-7 rounded-[4px] text-[11px] font-bold text-white" style={{ background: "rgba(0,0,0,0.55)" }}>
                  <Play className="w-3 h-3 fill-white" /> Vídeo
                </button>
              )}
            </div>

            {/* Pontos da galeria, por baixo da foto */}
            <div className="relative flex items-center justify-center px-4 h-12">
              {displayImages.length > 1 && (
                <div className="flex items-center gap-1.5">
                  {displayImages.map((_, i) => (
                    <button key={i} onClick={() => scrollGalleryTo(i)} aria-label={`Foto ${i + 1}`}
                      className="rounded-full transition-all" style={{ width: i === selectedImage ? 18 : 7, height: 7, background: i === selectedImage ? N.ink : "#D1D5DB" }} />
                  ))}
                </div>
              )}
            </div>

            {/* Miniaturas — no computador */}
            {displayImages.length > 1 && (
              <div className="hidden md:flex gap-2 overflow-x-auto scrollbar-hide">
                {displayImages.map((img, i) => (
                  <button key={i} onClick={() => scrollGalleryTo(i)} onMouseEnter={() => scrollGalleryTo(i)}
                    className="relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden transition-all"
                    style={{ outline: i === selectedImage ? `2px solid ${N.flame}` : "1px solid #e5e7eb", outlineOffset: i === selectedImage ? 1 : 0 }}>
                    {img.type === "video"
                      ? <><video src={img.url} muted preload="metadata" className="w-full h-full object-cover" /><Play className="absolute inset-0 m-auto w-5 h-5 text-white fill-white drop-shadow" /></>
                      : <img src={img.url} alt="" loading="lazy" className="w-full h-full object-cover" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* INFORMAÇÃO */}
          <div className="min-w-0">
            <div className="hidden md:block mb-4">{titleBlock}</div>

            {/* PREÇO — "Agora", quanto poupa e preço antigo; com desconto usa a faixa do Ronaldo */}
            {hasDeal ? (
              <div className="mx-4 md:mx-0 px-4 py-3 text-white rounded-2xl" style={{ backgroundColor: N.flame, backgroundImage: `url(${faixaOfertaImg})`, backgroundSize: "cover", backgroundPosition: "center" }}>
                <div className="flex items-end gap-2 flex-wrap">
                  <span className="text-sm font-bold mb-1">Agora</span>
                  <span className="text-[34px] md:text-[38px] font-black leading-none tracking-tight" style={display}>
                    {activePrice.replace(/\s*Kz$/, "")}<span className="text-base md:text-xl font-bold ml-1">Kz</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs">
                  {savingKz > 0 && <span className="px-1.5 py-0.5 rounded-md font-black bg-white" style={{ color: N.palm }}>Poupa {fmt(savingKz)}</span>}
                  {product.oldPrice && <span className="line-through opacity-90">{product.oldPrice}</span>}
                  {product.discount && <span className="font-bold">{product.discount}</span>}
                </div>
              </div>
            ) : (
              <div className="px-4 md:px-0">
                <span className="text-[32px] md:text-5xl font-black leading-none tracking-tight" style={{ color: N.flame, ...display }}>
                  {activePrice.replace(/\s*Kz$/, "")}<span className="text-base md:text-xl font-bold ml-1">Kz</span>
                </span>
              </div>
            )}

            <div className="px-4 md:px-0">
              {/* Linha de oferta: pagar na entrega */}
              <button onClick={() => navigate("/formas-pagamento")} className="w-full flex items-center gap-2 mt-3 text-left">
                <img src={badgePagamentoImg} alt="" className="w-10 h-auto rounded-md flex-shrink-0" draggable={false} />
                <span className="flex-1 text-[13px] text-gray-800"><b>Pague quando receber</b> · Telemóvel ou Multicaixa também</span>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </button>

              {/* OPÇÕES — cor e tamanho, em botões compactos */}
              {totalVariantGroupCount > 0 && (
                <div id="opcoes" className="mt-4 space-y-3">
                  {allVariantGroupEntries.map(entry => {
                    const escolha = entry.isChild ? selectedSubVariants[entry.type] : selectedVariants[entry.type];
                    const nome = entry.variants.find((v: any) => v.id === escolha)?.name;
                    return (
                      <div key={entry.key}>
                        <p className="text-[13px] text-gray-700 mb-2"><b>{entry.label}:</b> {nome || "escolha uma opção"}</p>
                        <div className="flex gap-2 flex-wrap">
                          {entry.variants.map((v: any) => (
                            <VariantPill key={v.id} v={v} selected={escolha === v.id} onSelect={() => handleVariantSelect(entry, v)}
                              esgotada={v.stock === 0 && (!entry.isChild || !!maeEscolhida)} />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {(filhaEscolhida ?? maeEscolhida)?.stock > 0 && (filhaEscolhida ?? maeEscolhida).stock <= 3 && (
                    <p className="text-[12px] font-semibold text-amber-600">Restam {(filhaEscolhida ?? maeEscolhida).stock}</p>
                  )}
                </div>
              )}

              {/* DESTAQUES — chips com visto, só com dados reais do produto */}
              {highlightChips.length > 0 && (
                <div className="mt-4">
                  <p className="text-[13px] font-bold text-gray-900 mb-2">Destaques</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {highlightChips.map(h => (
                      <span key={h} className="flex items-center gap-1 text-[12.5px] text-gray-700">
                        <Check className="w-3.5 h-3.5" style={{ color: N.palm }} strokeWidth={3} /> {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* FICHA RÁPIDA — só no computador */}
              {specRows.length > 0 && (
                <div className="hidden lg:block mt-4">
                  <p className="text-[13px] font-bold text-gray-900 mb-1.5">Ficha rápida</p>
                  <div className="grid grid-cols-2 gap-x-5 text-[12.5px] border-t border-gray-100">
                    {specRows.map(row => (
                      <div key={row.label} className="flex justify-between gap-2 py-1.5 border-b border-gray-100 min-w-0">
                        <span className="text-gray-500">{row.label}</span>
                        {row.onClick
                          ? <button onClick={row.onClick} className="font-semibold underline truncate" style={{ color: LINK }}>{row.value}</button>
                          : <span className="font-semibold text-gray-900 truncate">{row.value}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* COMO VAI RECEBER */}
              <div className="mt-5">
                <p className="text-[15px] font-bold text-gray-900 mb-2">Como vai receber</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { img: entregaMotaImg, title: "Entrega", sub: product.freeShipping ? "Frete grátis" : "Em todo o país", active: true, to: "/entrega-frete" },
                    { img: badgePagamentoImg, title: "Pague ao receber", sub: "Na entrega", to: "/formas-pagamento" },
                    { img: badgeDevolucaoImg, title: "Devolução", sub: "Grátis 3 dias", to: "/devolucoes" },
                  ].map(c => (
                    <button key={c.title} onClick={() => navigate(c.to)}
                      className="rounded-xl px-1 pt-1.5 pb-2 flex flex-col items-center text-center active:scale-[0.97] transition"
                      style={{ background: "#FDF6E6", border: c.active ? `2px solid ${N.ink}` : "2px solid transparent" }}>
                      <img src={c.img} alt="" className="w-full max-w-[64px] md:max-w-[40px] h-auto" draggable={false} />
                      <span className="text-[12px] font-bold text-gray-900 leading-tight mt-0.5">{c.title}</span>
                      <span className="text-[10.5px] text-gray-500 leading-tight">{c.sub}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-3 space-y-1.5 text-[13px] text-gray-700">
                  <p>Chega <b className="text-gray-900">{formatDeliveryRange()}</b> · {product.freeShipping ? "frete grátis" : "frete calculado no checkout"}</p>
                  {publisher && !loadingPublisher && (
                    <p className="flex items-center gap-1 flex-wrap">
                      <Store className="w-3.5 h-3.5 text-gray-500" /> Vendido por
                      <button onClick={handlePublisherNavigate} className="font-bold underline underline-offset-2" style={{ color: LINK }}>{publisher.name}</button>
                      {publisher.is_verified && <BadgeCheck className="w-4 h-4 text-blue-500" />}
                    </p>
                  )}
                  <button onClick={() => navigate("/devolucoes")} className="flex items-center gap-1 text-left">
                    <RotateCcw className="w-3.5 h-3.5 text-gray-500" /> Devolução grátis até 3 dias <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                  </button>
                </div>
              </div>

              {/* Banner publicitário — só no telemóvel */}
              {sideBannerAd?.media_url && (
                <div className="md:hidden mt-4">
                  <p className="text-[10px] text-gray-400 text-right mb-0.5 uppercase tracking-wide">Pub</p>
                  {sideBannerAd.destination_url ? (
                    <a href={sideBannerAd.destination_url} target="_blank" rel="noopener noreferrer" className="block"><SideBannerContent ad={sideBannerAd} /></a>
                  ) : (
                    <SideBannerContent ad={sideBannerAd} />
                  )}
                </div>
              )}

              {/* QUANTIDADE + BOTÕES GRANDES */}
              <div className="xl:hidden">
              <div className="flex items-center justify-between mt-5">
                <span className="text-sm font-semibold text-gray-700">Quantidade</span>
                <div className="flex items-stretch h-9 rounded-full overflow-hidden border border-gray-300">
                  <button onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Menos" className="w-10 flex items-center justify-center text-gray-700 active:bg-gray-100"><Minus className="w-4 h-4" /></button>
                  <span className="w-9 flex items-center justify-center text-sm font-bold text-gray-900 leading-none tabular-nums">{qty}</span>
                  <button onClick={() => setQty(q => q + 1)} aria-label="Mais" className="w-10 flex items-center justify-center text-gray-700 active:bg-gray-100"><Plus className="w-4 h-4" /></button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <button onClick={handleAddToCart} disabled={addToCart.isPending}
                  className="relative disabled:opacity-60 transition hover:brightness-105 active:scale-[0.98]">
                  <img src={carrinhoBtnImg} alt="Adicionar ao carrinho" draggable={false} className="w-full h-auto select-none pointer-events-none" />
                  {addToCart.isPending && <span className="absolute inset-0 flex items-center justify-center bg-white/70 rounded-xl"><Loader2 className="w-5 h-5 animate-spin" style={{ color: N.ink }} /></span>}
                </button>
                <button onClick={handleBuyNow} disabled={buyingNow}
                  className="relative disabled:opacity-60 transition hover:brightness-105 active:scale-[0.98]">
                  <img src={comprarBtnImg} alt="Comprar agora" draggable={false} className="w-full h-auto select-none pointer-events-none" />
                  {buyingNow && <span className="absolute inset-0 flex items-center justify-center bg-black/25 rounded-xl"><Loader2 className="w-5 h-5 animate-spin text-white" /></span>}
                </button>
              </div>
              {whatsappUrl && (
                <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="block mt-2 active:scale-[0.98] transition hover:brightness-105">
                  <img src={whatsappBtnImg} alt="Pedir no WhatsApp" className="w-full h-auto" draggable={false} />
                </a>
              )}
              {lowStock && <p className="text-[13px] font-bold mt-2" style={{ color: "#C8102E" }}>Stock baixo: restam só {stockLeft}</p>}
              </div>

              {/* Favoritos / partilhar (como "Adicionar à lista" da Walmart) */}
              <div className="flex items-center gap-6 mt-4 text-[13px] text-gray-700">
                <button onClick={handleFavorite} className="flex items-center gap-1.5 underline underline-offset-2">
                  <Heart className="w-4 h-4" style={{ color: isFavorited ? N.flame : "#374151", fill: isFavorited ? N.flame : "none" }} /> {isFavorited ? "Nos favoritos" : "Adicionar aos favoritos"}
                </button>
                <button onClick={handleShare} className="flex items-center gap-1.5 underline underline-offset-2">
                  <Share2 className="w-4 h-4" /> Partilhar
                </button>
              </div>

              {/* CARACTERÍSTICAS PRINCIPAIS — tiradas da descrição real */}
              {keyFeatures.length > 1 && (
                <div className="mt-5 pt-4 border-t border-gray-200">
                  <p className="text-[15px] font-bold text-gray-900 mb-2">Características principais</p>
                  <ul className="list-disc pl-5 space-y-1 text-[13.5px] text-gray-700 leading-snug">
                    {keyFeatures.slice(0, 5).map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                  <button onClick={() => { setOpenAcc(o => ({ ...o, detalhes: true })); goToSection("detalhes"); }} className="text-[14px] font-semibold underline underline-offset-2 mt-2" style={{ color: LINK }}>
                    Ver todos os detalhes
                  </button>
                </div>
              )}

              {/* Resumo das avaliações — atalho */}
              <button onClick={() => goToSection("avaliacoes")} className="w-full flex items-center justify-between mt-4 py-3 border-t border-b border-gray-200 text-left">
                <span className="text-[15px] font-bold text-gray-900">Resumo das avaliações</span>
                <span className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: LINK }}>
                  <img src={ratingImg(product.rating || 0)} alt="" className="h-3.5 w-auto" draggable={false} />
                  {product.rating ? `(${Number(product.rating).toFixed(1)})` : "Ainda sem avaliações"}
                  <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          </div>

          {/* PAINEL DE COMPRA — só no ecrã grande; acompanha a página */}
          <aside className="hidden xl:block xl:self-start min-w-0 space-y-3">
          <div className="border border-gray-200 rounded-xl p-4 bg-white" style={{ boxShadow: "0 4px 18px rgba(74,46,10,0.08)" }}>
            <p className="text-[36px] font-black leading-none tracking-tight" style={{ color: N.flame, ...display }}>{fmt(activePriceNum)}</p>
            {hasDeal && (
              <p className="mt-1.5 text-[13px] text-gray-500">
                {product.oldPrice && <span className="line-through">{product.oldPrice}</span>}
                {savingKz > 0 && <b className="ml-2" style={{ color: N.palm }}>Poupa {fmt(savingKz)}</b>}
              </p>
            )}
            <p className="mt-3 text-[14px] text-gray-800">Chega <b>{formatDeliveryRange()}</b></p>
            <p className="text-[12.5px] text-gray-500">{product.freeShipping ? "Frete grátis" : "Frete calculado no checkout"}</p>
            {publisher && !loadingPublisher && (
              <p className="mt-2 text-[13px] text-gray-700">Vendido por <button onClick={handlePublisherNavigate} className="font-bold underline underline-offset-2" style={{ color: LINK }}>{publisher.name}</button></p>
            )}
            {lowStock && <p className="text-[13px] font-bold mt-2" style={{ color: "#C8102E" }}>Stock baixo: restam só {stockLeft}</p>}
            <div className="flex items-center justify-between mt-4">
              <span className="text-sm font-semibold text-gray-700">Quantidade</span>
              <div className="flex items-stretch h-9 rounded-full overflow-hidden border border-gray-300">
                <button onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Menos" className="w-10 flex items-center justify-center text-gray-700 hover:bg-gray-100"><Minus className="w-4 h-4" /></button>
                <span className="w-9 flex items-center justify-center text-sm font-bold text-gray-900 tabular-nums">{qty}</span>
                <button onClick={() => setQty(q => q + 1)} aria-label="Mais" className="w-10 flex items-center justify-center text-gray-700 hover:bg-gray-100"><Plus className="w-4 h-4" /></button>
              </div>
            </div>
            <button onClick={handleBuyNow} disabled={buyingNow} className="block w-full mt-3 disabled:opacity-60 transition hover:brightness-105">
              <img src={comprarBtnImg} alt="Comprar agora" draggable={false} className="w-full h-auto" />
            </button>
            <button onClick={handleAddToCart} disabled={addToCart.isPending} className="block w-full mt-2 disabled:opacity-60 transition hover:brightness-105">
              <img src={carrinhoBtnImg} alt="Adicionar ao carrinho" draggable={false} className="w-full h-auto" />
            </button>
            {whatsappUrl && (
              <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="block mt-2 hover:brightness-105">
                <img src={whatsappBtnImg} alt="Pedir no WhatsApp" className="w-full h-auto" draggable={false} />
              </a>
            )}
            <div className="mt-4 pt-3 border-t border-gray-100 space-y-2 text-[13px] text-gray-700">
              <p className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 flex-shrink-0" /> Pague quando receber</p>
              <p className="flex items-center gap-2"><Truck className="w-4 h-4 flex-shrink-0" /> Entrega em todo o país</p>
              <p className="flex items-center gap-2"><RotateCcw className="w-4 h-4 flex-shrink-0" /> Devolução grátis até 3 dias</p>
            </div>
          </div>
          {(vejaACarregar || vejaTambem.length > 0) && (
            <div className="border border-gray-200 rounded-xl p-3 bg-white">
              <p className="text-[14px] font-bold text-gray-900 mb-1">Veja também</p>
              {vejaACarregar && [0, 1, 2, 3].map((i) => (
                <div key={i} aria-hidden className="flex items-center gap-3 py-2 border-t border-gray-100 animate-pulse">
                  <span className="w-16 h-16 rounded bg-gray-100 flex-shrink-0" />
                  <span className="flex-1 space-y-2"><span className="block h-3 rounded bg-gray-100" /><span className="block h-3 w-1/2 rounded bg-gray-100" /></span>
                </div>
              ))}
              {vejaTambem.map((p: any) => (
                <button key={p.id} onClick={() => navigate(`/produto/${p.id}`)} className="w-full flex items-center gap-3 py-2 border-t border-gray-100 text-left hover:bg-gray-50">
                  <img src={p.image} alt="" className="w-16 h-16 object-contain flex-shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-[12.5px] leading-tight text-gray-800 line-clamp-2">{p.title}</span>
                    <span className="block text-[15px] font-extrabold mt-0.5" style={{ color: N.flame }}>{p.price}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          </aside>
        </div>

        <div className="h-2" style={{ background: "#F4F2ED" }} />

        {/* ── MAIS NESTA CATEGORIA — só diz "mais vendidos" quando há vendas reais ── */}
        {relatedProducts.length > 0 && (
          <div className="bg-white px-3 md:px-6 pt-5 pb-5">
            <SectionTitle className="!mb-1.5">{relatedIsCategory ? (relatedHasSales ? "Populares nesta categoria" : "Mais nesta categoria") : "Itens semelhantes"}</SectionTitle>
            <p className="text-[13.5px] mb-2.5" style={{ color: "#6b5a4d" }}>
              {relatedIsCategory ? (relatedHasSales ? "Os mais vendidos primeiro" : "Compara e escolhe o melhor para ti") : "Produtos parecidos com este"}
            </p>
            {renderCarousel(relatedProducts, "related")}
          </div>
        )}

        <div className="h-2" style={{ background: "#F4F2ED" }} />

        {/* ── SOBRE ESTE PRODUTO — acordeões como a Walmart (abre e fecha ao tocar) ── */}
        <div id="detalhes" style={{ scrollMarginTop: 120 }} className="bg-white px-3 md:px-6 py-5">
          <SectionTitle className="lg:[&_img]:h-7 lg:[&_p]:text-[15px]">Sobre este produto</SectionTitle>
          <div className="flex flex-col gap-2 lg:hidden">
            <div className="contents lg:flex lg:flex-col lg:gap-2 lg:min-w-0">
            <Accordion title="Detalhes do produto" open={!!openAcc.detalhes} onToggle={() => setOpenAcc(o => ({ ...o, detalhes: !o.detalhes }))}>
              <RichDescription text={product.description || "Produto disponível no ZANGU."} />
              {(dbProduct as any)?.sales_count > 0 && (
                <p className="mt-3 text-xs font-bold" style={{ color: N.palm }}>
                  ✓ Já foi vendido {(dbProduct as any).sales_count}+ {(dbProduct as any).sales_count === 1 ? "vez" : "vezes"} no ZANGU
                </p>
              )}
            </Accordion>
            <div className="order-2 min-w-0 space-y-2">
            <Accordion title="Vantagens de comprar aqui" open={!!openAcc.vantagens} onToggle={() => setOpenAcc(o => ({ ...o, vantagens: !o.vantagens }))}>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { img: badgeEnvioImg, text: "Envio para todo o país", to: "/entrega-frete" },
                  { img: badgePagamentoImg, text: "Pagamento seguro", to: "/formas-pagamento" },
                  { img: badgeSuporteImg, text: "Suporte 24/7", to: "/ajuda" },
                  { img: badgeDevolucaoImg, text: "Devolução 3 dias", to: "/devolucoes" },
                ].map(b => (
                  <button key={b.text} onClick={() => navigate(b.to)} className="flex flex-col items-center text-center rounded-lg pt-1 pb-1.5 px-0.5" style={{ background: N.cream }}>
                    <img src={b.img} alt="" className="w-full max-w-[64px] h-auto" draggable={false} />
                    <span className="text-[10px] font-semibold leading-tight text-gray-700">{b.text}</span>
                  </button>
                ))}
              </div>
            </Accordion>
            <Accordion title="Formas de pagamento" open={!!openAcc.pagamento} onToggle={() => setOpenAcc(o => ({ ...o, pagamento: !o.pagamento }))}>
              <div className="grid grid-cols-3 gap-2 md:max-w-md">
                {[
                  { img: payTelemovelImg, title: "Telemóvel", sub: "Pagamento com telemóvel" },
                  { img: payMulticaixaImg, title: "Multicaixa", sub: "Multicaixa Express" },
                  { img: payEntregaImg, title: "Na entrega", sub: "Paga quando recebe" },
                ].map(item => (
                  <div key={item.title} className="flex flex-col items-center text-center">
                    <img src={item.img} alt={item.title} className="w-full h-auto object-contain rounded-md mb-1" draggable={false} />
                    <p className="text-xs font-bold text-gray-900 leading-tight">{item.title}</p>
                    <p className="text-[10px] text-gray-500 leading-tight">{item.sub}</p>
                  </div>
                ))}
              </div>
            </Accordion>
            <Accordion title="Devoluções e garantia" open={!!openAcc.devolucao} onToggle={() => setOpenAcc(o => ({ ...o, devolucao: !o.devolucao }))}>
              <p className="text-[13.5px] text-gray-700 leading-relaxed text-justify hyphens-auto [-webkit-hyphens:auto]">
                Pode devolver grátis até 3 dias depois de receber, se o produto não for o que esperava.{" "}
                <button onClick={() => navigate("/devolucoes")} className="font-semibold underline underline-offset-2" style={{ color: LINK }}>Ver regras de devolução</button>
              </p>
            </Accordion>
            </div>
            </div>
            <div className="order-1 min-w-0 space-y-2">
            {specRows.length > 0 && (
              <Accordion title="Especificações" open={!!openAcc.specs} onToggle={() => setOpenAcc(o => ({ ...o, specs: !o.specs }))}>
                <div className="divide-y divide-gray-100 text-[13.5px]">
                  {specRows.map(row => (
                    <div key={row.label} className="flex justify-between gap-4 py-2">
                      <span className="text-gray-500">{row.label}</span>
                      {row.onClick
                        ? <button onClick={row.onClick} className="font-semibold underline underline-offset-2 text-right" style={{ color: LINK }}>{row.value}</button>
                        : <span className="font-semibold text-gray-900 text-right">{row.value}</span>}
                    </div>
                  ))}
                </div>
              </Accordion>
            )}
            </div>
          </div>
          <div className="hidden lg:block">
            <SobreNoPC descricao={product.description || "Produto disponível no ZANGU."} vendas={Number((dbProduct as any)?.sales_count) || 0} linhas={specRows} ir={navigate} />
          </div>
          <div className="pt-4 lg:pt-3">
              <h3 className="text-[16px] lg:text-[14px] font-bold text-gray-900 mb-2" style={display}>Perguntas frequentes</h3>
              <div className="border border-gray-200 rounded-xl divide-y divide-gray-200 lg:grid lg:grid-cols-2 xl:grid-cols-4 lg:gap-px lg:divide-y-0 lg:bg-gray-200 lg:overflow-hidden">
                {PRODUCT_FAQ.map(f => (
                  <div key={f.q} className="px-4 py-3 lg:bg-white">
                    <p className="text-[14px] lg:text-[13px] font-bold text-gray-900">{f.q}</p>
                    <p className="text-[13.5px] lg:text-[12.5px] text-gray-700 leading-relaxed mt-1 text-justify hyphens-auto [-webkit-hyphens:auto]">{f.a}</p>
                  </div>
                ))}
              </div>
            </div>
            <DesktopAd ad={productAds[2] || sideBannerAd} className="mt-3 lg:h-[260px]" />
        </div>

        {/* ── COMPARAR COM PRODUTOS SEMELHANTES ── */}
        {/* ── COMPARAR SEMELHANTES — só produtos exactamente da mesma categoria ── */}
        {!!compareData?.items.length && (() => {
          const cur = dbProduct as any;
          const fields = (p: any, o: any, title: string) => ({
            colors: itemColors(title, o?.allColors), sizes: o?.sizes || [], specs: (p.specs || {}) as Record<string, string>,
            sales: Number(p.sales_count) || 0, stock: typeof p.stock === "number" ? p.stock : null, freeShipping: !!p.free_shipping,
            rating: Number(p.rating) || 0, reviews: Number(p.total_reviews) || 0,
          });
          const items: CompareItem[] = [
            {
              id: id!, isCurrent: true, image: displayImages.find(i => i.type !== "video")?.url || product.image, title: product.title,
              price: activePrice, priceValue: Number(String(activePrice).replace(/\D/g, "")), oldPrice: product.oldPrice || null,
              hasOptions: !!compareData.currentOptions?.hasOptions, ...fields(cur || {}, compareData.currentOptions, product.title),
            },
            ...compareData.items.map((p: any) => ({
              id: p.id, image: p.image, title: p.title, price: p.priceLabel, priceValue: Number(p.price), oldPrice: p.oldLabel,
              hasOptions: !!p.options?.hasOptions, ...fields(p, p.options, p.title),
            })),
          ];
          return (
            <CompareTable key={id} items={items} ad={productAds[0] || sideBannerAd}
              onOpen={(c) => { trackEvent(id!, "card_tap", { tapped_product_id: c.id, section: "compare" }); navigate(`/produto/${c.id}`); }}
              onAdd={(c) => (c.isCurrent ? handleAddToCart() : quickAdd(c))} />
          );
        })()}

        <div>
        {/* ── SOBRE A LOJA / DONO DO PRODUTO — reaproveita dados que já eram pedidos
             à base de dados (nome, tipo, avaliação, vendas, seguidores, descrição
             própria da loja, outros produtos) mas nunca chegavam a aparecer no ecrã.
             NUNCA mostra contacto direto (email, telefone, morada, site) — só o que
             a loja escreveu sobre si própria e números reais de reputação. ── */}
        {publisher && !loadingPublisher && (
          <StoreShowcase
            publisher={publisher}
            current={{ id: product.id, title: product.title, price: product.price, image: product.image, rating: Number(product.rating) || 0, reviews: Number(product.reviews) || 0, features: featureList(product.description) }}
            others={[...storeOtherProducts]
              .sort((x: any, y: any) => Number(y.categoryId === product.category_id) - Number(x.categoryId === product.category_id))
              .slice(0, 5).map((p: any) => ({ ...p, features: featureList(p.description) }))}
            adSlot={(productAds[1] || sideBannerAd)?.media_url ? <DesktopAd ad={productAds[1] || sideBannerAd} className="lg:col-start-2 lg:row-start-4 lg:mt-3" /> : null}
            rating={storeRating}
            productCount={storeProductCount}
            followers={publisherFollowersCount}
            canFollow={!!user && publisher.id !== user.id}
            following={!!isFollowingPublisher}
            followPending={togglePublisherFollow.isPending}
            onFollow={() => togglePublisherFollow.mutate()}
            onStore={handlePublisherNavigate}
            onOpen={(pid: string) => { trackEvent(id!, "card_tap", { tapped_product_id: pid, section: "store" }); navigate(`/produto/${pid}`); }}
            onAdd={(pid: string) => addToCart.mutate({ productId: pid, quantity: 1 })}
          />
        )}

        </div>
        {/* ── COMPRADOS JUNTOS COM FREQUÊNCIA ── */}
        {boughtTogether.length > 0 && (
          <div className="border-b px-3 md:px-6 py-4" style={{ background: N.paper, borderColor: "#EEE6D8" }}>
            <SectionTitle>Comprados juntos</SectionTitle>
            <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
              {boughtTogether.map((p: any) => (
                <div key={p.id} className="flex flex-col flex-shrink-0" style={{ width: 118 }}>
                  <div onClick={() => { trackEvent(id!, "card_tap", { tapped_product_id: p.id, section: "bought_together" }); navigate(`/produto/${p.id}`); }} className="relative w-full rounded-[4px] overflow-hidden cursor-pointer" style={{ aspectRatio: "1/1", background: "#f5f5f5" }}>
                    <img src={p.image} alt={p.title} className="w-full h-full object-cover" />
                    <button
                      onClick={(e) => { e.stopPropagation(); addToCart.mutate({ productId: p.id, quantity: 1 }); }}
                      className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center"
                    >
                      <ShoppingCart className="w-3 h-3" style={{ color: N.brown }} />
                    </button>
                  </div>
                  <button onClick={() => navigate(`/produto/${p.id}`)} className="text-left">
                    <p className="text-[11px] font-semibold leading-snug line-clamp-2 mt-1 text-gray-900">{p.title}</p>
                    <p className="text-[11px] font-black mt-0.5" style={{ color: N.accent }}>{p.price}</p>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── PRODUTOS EM PROMOÇÃO ── */}
        {activePromotions.length > 0 && (
          <div className="bg-white border-b px-3 md:px-6 py-4" style={{ borderColor: "#F0EBDF" }}>
            <SectionTitle>Produtos em promoção</SectionTitle>
            <LinhaCheia min={210} convite={conviteDe("reduced")} celular="grid grid-cols-2 gap-2.5">
              {activePromotions.slice(0, 8).map((p: any) => (
                <div key={p.id} className="rounded-[4px] overflow-hidden">
                  <div onClick={() => { trackEvent(id!, "card_tap", { tapped_product_id: p.id, section: "promotions" }); navigate(`/produto/${p.id}`); }} className="relative w-full cursor-pointer" style={{ aspectRatio: "1/1", background: "#f5f5f5" }}>
                    <img src={p.image} alt={p.title} className="w-full h-full object-cover" />
                    {p.discountPercent > 0 && (
                      <span className="absolute top-1.5 left-1.5 text-[10px] font-black text-white px-1.5 py-0.5 rounded-[3px]" style={{ background: N.accent }}>-{p.discountPercent}%</span>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); addToCart.mutate({ productId: p.id, quantity: 1 }); }}
                      className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center"
                    >
                      <ShoppingCart className="w-3 h-3" style={{ color: N.brown }} />
                    </button>
                  </div>
                  <button onClick={() => navigate(`/produto/${p.id}`)} className="block w-full text-left p-1.5">
                    <p className="text-[10.5px] font-semibold leading-snug line-clamp-2 text-gray-900">{p.title}</p>
                    <div className="flex items-baseline gap-1 mt-0.5 flex-wrap">
                      <span className="text-[11px] font-black" style={{ color: N.accent }}>{p.price}</span>
                      <span className="text-[10px] text-gray-400 line-through">{p.oldPrice}</span>
                    </div>
                    {p.stockLeft != null && p.stockLeft <= 10 && (
                      <p className="text-[10px] font-bold text-red-500 mt-0.5">Só {p.stockLeft} restantes</p>
                    )}
                  </button>
                </div>
              ))}
            </LinhaCheia>
          </div>
        )}


        {/* ── PREÇOS REDUZIDOS — descontos noutras categorias ── */}
        {reducedDb.length >= 3 && (
          <div className="bg-white border-b px-3 md:px-6 pt-5 pb-5" style={{ borderColor: "#F0EBDF" }}>
            <SectionTitle className="!mb-1.5">Preços reduzidos</SectionTitle>
            <p className="text-[13.5px] mb-2.5" style={{ color: "#6b5a4d" }}>Aproveita também noutras categorias</p>
            {renderCarousel(reducedDb, "reduced")}
          </div>
        )}

        {/* ── VISTOS RECENTEMENTE ── */}
        {viewedDb.length >= 2 && (
          <div className="bg-white border-b px-3 md:px-6 pt-5 pb-5" style={{ borderColor: "#F0EBDF" }}>
            <SectionTitle className="!mb-1.5">Vistos recentemente</SectionTitle>
            <p className="text-[13.5px] mb-2.5" style={{ color: "#6b5a4d" }}>Os últimos produtos que abriste</p>
            {renderCarousel(viewedDb, "recently_viewed")}
          </div>
        )}

        {/* ── AVALIAÇÕES ── */}
        <div id="avaliacoes" style={{ scrollMarginTop: 120 }} />
        <ProductReviewsSection productId={id || ""} product={product} dbReviews={dbReviews} userOrders={userOrders} pendingReceiptOrders={pendingReceiptOrders} trackEvent={trackEvent} />


        {/* ── ADS (fundo de página) ── */}
        {productAds.length > 0 && (
          <div className="bg-white px-3 md:px-6 py-3 space-y-3">
            <p className="text-[10px] text-right text-gray-400">Publicidade</p>
            {productAds.map((ad: any) => {
              const inner = (
                <div className="rounded-xl overflow-hidden border border-gray-200 md:max-w-lg">
                  {ad.media_url ? (
                    <div className="relative">
                      {ad.media_type === "video" ? <VideoPagina src={ad.media_url} className="w-full object-cover max-h-36" /> : <img src={ad.media_url} alt={ad.title || ""} className="w-full object-cover max-h-36" />}
                      {ad.title && <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent px-3 py-2"><p className="text-white text-xs font-bold truncate">{ad.title}</p></div>}
                      <span className="absolute top-2 right-2 text-[10px] font-bold text-white/80 bg-black/40 px-1.5 py-0.5 rounded-[3px]">Patrocinado</span>
                    </div>
                  ) : (
                    <div className="px-4 py-3 flex items-center justify-between gap-3 bg-gray-50">
                      <p className="text-sm font-bold truncate text-gray-800">{ad.title}</p>
                      <span className="text-[10px] font-bold border rounded-[4px] px-2 py-0.5 text-gray-600 border-gray-300">Ver mais</span>
                    </div>
                  )}
                </div>
              );
              return ad.destination_url ? <a key={ad.id} href={ad.destination_url} target="_blank" rel="noopener noreferrer" className="block">{inner}</a> : <div key={ad.id}>{inner}</div>;
            })}
          </div>
        )}

        {/* ── LOJAS RECOMENDADAS — capa, legenda da loja e fotos grandes ── */}
        {suggestedStores.length > 0 && (
          <div className="bg-white px-3 md:px-6 pt-6 pb-6">
            <SectionTitle>Lojas recomendadas</SectionTitle>
            <LinhaCheia min={300} linhas={1} convite={{ titulo: "Tens uma loja?", texto: "Abre a tua loja no Zangu e vende para todo o país.", botao: "Abrir loja", ir: () => navigate("/criar-loja") }}
              celular="flex items-stretch gap-3 overflow-x-auto scrollbar-hide snap-x -mx-3 px-3 scroll-px-3 md:mx-0 md:px-0 md:scroll-px-0 pb-1 md:grid md:overflow-visible">
              {suggestedStores.map((st: any) => {
                const goStore = () => { trackEvent(id!, "seller_view", { seller_id: st.id, section: "suggested_stores" }); navigate(st.__type === "company" ? `/empresa/${st.id}` : `/vendedor/${st.id}`); };
                const cover = st.cover_url || st.banner_url;
                const legenda = st.description || st.bio;
                const n = st.products.length;
                return (
                  <div key={`${st.__type}-${st.id}`}
                    className={`flex-shrink-0 snap-start flex flex-col rounded-2xl overflow-hidden border bg-white ${suggestedStores.length === 1 ? "w-full max-w-[420px]" : "w-[84%] max-w-[330px]"} md:w-full md:max-w-none`}
                    style={{ borderColor: LINK }}>
                    <button onClick={goStore} className="block w-full text-left">
                      <div className="relative w-full h-[112px]" style={{ background: "linear-gradient(120deg,#4a2812,#c8642a)" }}>
                        {cover && <img src={cover} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
                      </div>
                      <div className="px-3.5">
                        <div className="relative w-[60px] h-[60px] -mt-[30px] rounded-2xl border-[3px] border-white bg-white overflow-hidden [&>*]:!w-full [&>*]:!h-full [&>*]:!rounded-none [&>*]:!border-0">
                          <AvatarWithFallback src={st.logo_url || st.avatar_url || null} name={st.name} isCompany={st.__type === "company"} />
                        </div>
                        <p className="flex items-center gap-1 mt-2 text-[17px] font-bold leading-tight" style={{ color: "#2B1A10", ...display }}>
                          <span className="truncate">{st.name}</span>
                          {st.is_verified && <BadgeCheck className="w-[18px] h-[18px] text-blue-500 flex-shrink-0" />}
                        </p>
                        {legenda && <p className="text-[13px] leading-snug mt-1 line-clamp-2" style={{ color: "#5d4c40" }}>{legenda}</p>}
                        <p className="flex items-center flex-wrap gap-x-2.5 gap-y-1 mt-2 text-[12px] font-semibold" style={{ color: "#7a5a44" }}>
                          {st.rating > 0 && <img src={ratingImg(st.rating)} alt={`${st.rating} estrelas`} className="h-3.5 w-auto" draggable={false} />}
                          <span className="flex items-center gap-1"><Package className="w-3.5 h-3.5" />{st.productCount} {st.productCount === 1 ? "produto" : "produtos"}</span>
                          {st.total_sales > 0 && <span>{st.total_sales} vendas</span>}
                          {st.province && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{st.province}</span>}
                        </p>
                      </div>
                    </button>
                    {/* 3 fotos: uma grande e duas ao lado; 2 fotos: lado a lado; 1 foto: inteira */}
                    <div className={`grid gap-2 px-3.5 pt-3 ${n >= 3 ? "grid-cols-3 grid-rows-2" : n === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                      {st.products.map((sp: any, i: number) => (
                        <button key={sp.id} aria-label={`${sp.title}, ${sp.price}`}
                          onClick={() => { trackEvent(id!, "card_tap", { tapped_product_id: sp.id, section: "suggested_stores" }); navigate(`/produto/${sp.id}`); }}
                          className={`relative block aspect-square rounded-xl overflow-hidden border bg-white ${n >= 3 && i === 0 ? "col-span-2 row-span-2" : ""}`}
                          style={{ borderColor: "#F0E7DB" }}>
                          <img src={sp.image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                          <span className="absolute left-1.5 bottom-1.5 px-1.5 py-0.5 rounded-md bg-white text-[12px] font-bold leading-tight" style={{ color: N.flame }}>{sp.price}</span>
                        </button>
                      ))}
                    </div>
                    <button onClick={goStore} className="block mx-auto mt-auto pt-3.5 pb-4">
                      <img src={verLojaBtnImg} alt="Ver loja" className="h-10 w-auto rounded-md" draggable={false} />
                    </button>
                  </div>
                );
              })}
            </LinhaCheia>
          </div>
        )}

        {/* ── TAMBÉM PODE GOSTAR — grelha sem fim no fundo da página (como AliExpress/Shein).
             Começa pela mesma família de categorias e continua com o resto da loja;
             só acaba quando não há mais produtos. Fica no fim para não esconder
             as avaliações e a loja. ── */}
        <div id="recomendados" className="px-3 md:px-6 pt-6 pb-4 bg-white" style={{ scrollMarginTop: 120 }}>
          <SectionTitle className="mb-4">Também pode gostar</SectionTitle>
          <div ref={maisRef} className="grid grid-cols-2 gap-x-3 gap-y-6" style={ecraGrande && maisCols ? { gridTemplateColumns: `repeat(${maisCols}, minmax(0, 1fr))` } : undefined}>
            {(ecraGrande && maisCols && !moreProductsDone && !moreProductsLoading && moreProducts.length >= maisCols ? moreProducts.slice(0, Math.floor(moreProducts.length / maisCols) * maisCols) : moreProducts).map((p: any) => (
              <ProductGridCard key={p.id} product={p} onAdd={() => quickAdd(p)}
                onClick={() => { trackEvent(id!, "card_tap", { tapped_product_id: p.id, section: "more_products" }); navigate(`/produto/${p.id}`); }} />
            ))}
            {!moreProductsDone && !moreProductsError && (moreProductsLoading || moreProducts.length === 0) && <GridSkeleton count={ecraGrande && maisCols ? maisCols - (moreProducts.length % maisCols) : 4} />}
            {ecraGrande && maisCols > 0 && moreProductsDone && moreProducts.length % maisCols > 0 && (
              <button type="button" onClick={() => navigate("/categorias")} style={{ gridColumn: `span ${maisCols - (moreProducts.length % maisCols)}`, background: "linear-gradient(135deg,#2B1A10 0%,#5a2f12 60%,#a8501c 100%)" }}
                className="min-h-[200px] flex flex-col items-center justify-center gap-2 rounded-xl px-5 text-center text-white">
                <span className="text-[20px] font-extrabold leading-tight">Chegaste ao fim</span>
                <span className="text-[14px] font-semibold underline underline-offset-4">Explorar categorias</span>
              </button>
            )}
          </div>

          {!moreProductsDone && (
            <div ref={moreSentinelRef} className="flex flex-col items-center gap-2 py-6">
              {!moreProductsLoading && moreProductsError && (
                <>
                  <p className="text-xs text-gray-400">Não foi possível carregar mais produtos.</p>
                  <button onClick={() => loadMoreProducts()} className="text-xs font-bold px-4 py-2 rounded-[4px] text-white" style={{ background: N.ink }}>
                    Tentar novamente
                  </button>
                </>
              )}
            </div>
          )}

          {moreProductsDone && (
            <div className="pt-6">
              <p className="text-center text-xs text-gray-400 mb-3">Já viu todos os produtos</p>
              <button
                onClick={() => navigate("/categorias")}
                className="w-full md:max-w-sm md:mx-auto relative transition hover:brightness-105 active:scale-[0.98] block"
              >
                <img src={navegarCategoriasBtnImg} alt="Navegar em categorias" draggable={false}
                  className="w-full h-auto select-none pointer-events-none rounded-2xl" />
              </button>
            </div>
          )}
        </div>

      </div>{/* /max-w-6xl */}

      <div className="h-24 md:hidden" aria-hidden />

      {/* ── BARRA FIXA EM BAIXO (telemóvel) — preço, WhatsApp, carrinho e comprar sempre à mão ── */}
      <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-white border-t border-gray-200"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))", boxShadow: "0 -6px 20px rgba(0,0,0,0.07)" }}>
        <div className="flex items-center gap-2 px-3 pt-2">
          <span className="flex-shrink-0 whitespace-nowrap text-[23px] font-black leading-none" style={{ color: "#FF6A00" }}>{activePrice}</span>
          <span className="flex-1" />
          {whatsappUrl && (
            <a href={whatsappLink} target="_blank" rel="noopener noreferrer" aria-label="Pedir no WhatsApp" className="w-10 h-10 flex-shrink-0 flex items-center justify-center">
              <img src={whatsappIconImg} alt="" className="w-8 h-8" draggable={false} />
            </a>
          )}
          <button onClick={handleAddToCart} disabled={addToCart.isPending} aria-label="Adicionar ao carrinho"
            className="w-11 h-11 flex-shrink-0 rounded-full border-2 flex items-center justify-center disabled:opacity-60 active:scale-[0.95] transition"
            style={{ borderColor: "#F97316", background: "#FFF8F1" }}>
            {addToCart.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Carro tipo="juntar" className="h-[23px]" />}
          </button>
          <button onClick={handleBuyNow} disabled={buyingNow} aria-label="Comprar agora"
            className="relative w-[40%] max-w-[200px] min-w-0 disabled:opacity-60 active:scale-[0.97] transition">
            <img src={comprarBtnImg} alt="Comprar agora" draggable={false} className="w-full h-auto select-none pointer-events-none" />
            {buyingNow && <span className="absolute inset-0 flex items-center justify-center bg-black/25 rounded-xl"><Loader2 className="w-4 h-4 animate-spin text-white" /></span>}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Banner lateral content ────────────────────────────────────────────────────
const SideBannerContent = ({ ad }: { ad: any }) => (
  <div className="rounded-xl overflow-hidden relative" style={{ aspectRatio: "1/1", maxWidth: 160 }}>
    {ad.media_type === "video"
      ? <VideoPagina src={ad.media_url} className="w-full h-full object-cover" />
      : <img src={ad.media_url} alt={ad.title || "Anúncio"} className="w-full h-full object-cover" />}
    {ad.title && (
      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1.5">
        <p className="text-white text-[10px] font-bold leading-tight line-clamp-2">{ad.title}</p>
      </div>
    )}
    <span className="absolute top-1.5 right-1.5 text-[10px] font-bold text-white/80 bg-black/40 px-1 py-0.5 rounded-full">Pub</span>
  </div>
);

// ─── Reviews Section ───────────────────────────────────────────────────────────
const LINK = "#0053E2";

const featureList = (text?: string | null): string[] => {
  const lines = (text || "").split("\n").map(l => l.trim());
  return lines.filter(l => l.startsWith("• ")).map(l => l.slice(2)).slice(0, 3);
};

// Parte da loja: cabeçalho, este produto lado a lado com dois da loja, confiança e banner
const StoreShowcase = ({ adSlot, publisher, current, others, rating, productCount, followers, canFollow, following, followPending, onFollow, onStore, onOpen, onAdd }: any) => {
  const logo = publisher.logo_url || publisher.avatar_url;
  const about = publisher.description || publisher.bio;
  const province = publisher.province ? String(publisher.province).replace(/0+$/, "").trim() : "";
  const isExample = /exemplo/i.test(publisher.name);
  const dark = "#3D1C08", orange = "#FF6A00";
  const capa = publisher.cover_url || publisher.banner_url;
  const quantos = 1 + others.length;
  // Loja com poucos produtos: em vez de colunas vazias, a capa ocupa o resto
  const poucos = quantos < 6;
  const paired = !poucos && !adSlot && !!capa;
  return (
    <section className="border-b" style={{ background: "#FFF9F1", borderColor: "#F0EBDF" }}>
      <button onClick={onStore} className="w-full flex items-center gap-2.5 px-3 md:px-6 py-3 text-left" style={{ background: "#FDF1E2" }}>
        <span className="w-[72px] h-[72px] rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center text-2xl font-black text-white" style={{ background: dark }}>
          {logo ? <img src={logo} alt="" className="w-full h-full object-cover" /> : publisher.name.charAt(0)}
        </span>
        <span className="flex-1 lg:flex-none lg:max-w-[520px] min-w-0">
          <span className="block text-[17px] leading-tight font-extrabold text-gray-900">
            {publisher.name}{publisher.is_verified && <BadgeCheck className="inline w-4 h-4 ml-1 -mt-0.5 text-white" style={{ fill: "#1D8CF0" }} />}
          </span>
          {about && <span className="block text-[11.5px] leading-snug italic text-gray-600 mt-1 line-clamp-3">{about}</span>}
        </span>
        <span className="flex-shrink-0 w-[96px] pl-2.5 border-l flex flex-col gap-1 lg:w-auto lg:flex-row lg:items-center lg:gap-3 lg:pl-5 lg:ml-3" style={{ borderColor: "#D9C7AE" }}>
          {province && <span className="flex items-center gap-1 text-[12px] font-semibold text-gray-800"><MapPin className="w-3.5 h-3.5" />{province}</span>}
          {rating?.n ? (
            <>
              <Stars value={rating.avg} size={14} />
              <span className="text-[10.5px] leading-tight underline" style={{ color: LINK }}>{rating.avg.toFixed(1)} ({rating.n >= 1000 ? (rating.n / 1000).toFixed(1) + "k" : rating.n} avaliações{isExample ? " de exemplo" : ""})</span>
            </>
          ) : <span className="text-[10.5px] leading-tight text-gray-500">Ainda sem avaliações</span>}
        </span>
        <span className="hidden lg:flex ml-auto items-center gap-6 text-[13px] text-gray-700">
          <span><b className="text-[18px] text-gray-900">{productCount}</b> produtos</span>
          {followers > 0 && <span><b className="text-[18px] text-gray-900">{followers}</b> {followers === 1 ? "seguidor" : "seguidores"}</span>}
          <span className="font-bold underline underline-offset-2" style={{ color: LINK }}>Visitar a loja</span>
        </span>
      </button>

      <div className="px-3 md:px-6 py-3 lg:grid lg:grid-cols-2 lg:gap-x-6 lg:content-start">
        <p className="text-[11.5px] text-gray-500 mb-2 lg:col-span-2">
          {productCount} {productCount === 1 ? "produto" : "produtos"} à venda{followers > 0 ? ` · ${followers} ${followers === 1 ? "seguidor" : "seguidores"}` : ""}
        </p>
        <div className={poucos ? "lg:col-span-2 lg:row-start-2 lg:flex lg:gap-5 lg:items-stretch" : "contents"} style={{ "--k": quantos, "--r": 6 - quantos } as any}>
        <div className={`grid grid-cols-3 gap-1.5 md:gap-3 items-stretch ${poucos ? "md:[grid-template-columns:repeat(var(--k),minmax(0,1fr))] lg:[flex:var(--k)_1_0%]" : "md:grid-cols-6 lg:col-span-2 lg:row-start-2"}`}>
          {[current, ...others].map((p: any, i: number) => (
            <article key={p.id} className={`relative ${i > 2 ? "hidden md:flex" : "flex"} flex-col min-w-0 rounded-xl bg-white overflow-hidden`}
              style={{ border: i === 0 ? `2px solid ${orange}` : "1px solid #E8DFD2" }}>
              {i === 0 && <span className="absolute top-0 left-0 z-10 px-1.5 py-1 text-[9.5px] font-bold text-white rounded-br-lg flex items-center gap-0.5" style={{ background: orange }}><Star className="w-2.5 h-2.5 fill-white" />Este produto</span>}
              <button onClick={() => i > 0 && onOpen(p.id)} className="flex flex-col flex-1 text-center">
                <span className="relative block w-full mt-3 lg:!pt-0 lg:h-[170px]" style={{ paddingTop: "100%" }}>
                  <img src={p.image} alt={p.title} loading="lazy" className="absolute inset-0 w-full h-full object-contain p-1" />
                </span>
                <span className="block px-1 mt-1 text-[12px] leading-tight text-gray-900 line-clamp-2 min-h-[30px]">{p.title}</span>
                <span className="block mt-0.5 text-[15px] font-extrabold whitespace-nowrap" style={{ color: orange }}>{p.price}</span>
                <span className="flex items-center justify-center gap-0.5 mt-0.5 min-h-[14px] text-[10px] text-gray-700">
                  {p.reviews > 0 ? <><Stars value={p.rating} size={9} /><b>{p.rating.toFixed(1)}</b>({p.reviews})</> : "Sem avaliações"}
                </span>
                <span className="block text-left px-1.5 mt-1.5 pb-1.5">
                  {p.features.map((f: string) => (
                    <span key={f} className="flex items-start gap-1 py-1 border-t text-[10px] leading-tight text-gray-700" style={{ borderColor: "#F1EAE0" }}>
                      <span className="w-3 h-3 mt-px rounded-full flex items-center justify-center flex-shrink-0 text-white text-[8px] font-bold" style={{ background: dark }}>✓</span>
                      <span className="min-w-0">{f}</span>
                    </span>
                  ))}
                </span>
              </button>
              <button onClick={() => onAdd(p.id)} aria-label={`Adicionar ${p.title} ao carrinho`} className="m-1 h-9 rounded-full flex items-center justify-center gap-1 text-[11px] font-bold text-white active:scale-95 transition" style={{ background: dark }}>
                <ShoppingCart className="w-3.5 h-3.5" /> Adicionar
              </button>
            </article>
          ))}
        </div>

        {poucos && (
          <div className="lg:[flex:var(--r)_1_0%] lg:min-w-[300px] flex flex-col">
            <div className="mt-3 lg:mt-0 flex items-center justify-between lg:justify-around rounded-xl px-2 py-2.5 lg:py-3 text-[10.5px] lg:text-[13px] font-semibold" style={{ background: "#FDF1E2", color: dark }}>
              <span className="flex items-center gap-1"><ShieldCheck className="w-4 h-4" />Compra segura</span>
              <span className="w-px h-5" style={{ background: "#D9C7AE" }} />
              <span className="flex items-center gap-1"><Truck className="w-4 h-4" />Entrega disponível</span>
              <span className="w-px h-5" style={{ background: "#D9C7AE" }} />
              <span className="flex items-center gap-1"><MessageCircle className="w-4 h-4" />Apoio ao cliente</span>
            </div>
            <button onClick={onStore} aria-label={`Abrir a loja ${publisher.name}`} className="relative block w-full mt-3 aspect-[1200/460] lg:aspect-auto lg:flex-1 lg:min-h-[180px] rounded-xl overflow-hidden" style={{ background: "linear-gradient(120deg,#4a2812,#c8642a)" }}>
              {capa
                ? <img src={capa} alt={`Capa da loja ${publisher.name}`} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                : <span className="absolute inset-0 flex items-center justify-center text-white text-[24px] font-extrabold">{publisher.name}</span>}
            </button>
            {adSlot}
            <div className="flex items-center justify-center gap-5 mt-3 text-[14px] font-semibold underline underline-offset-2" style={{ color: LINK }}>
              <button onClick={onStore} className="py-1">Ver a loja completa</button>
              {canFollow && <button onClick={onFollow} disabled={followPending} className="py-1 disabled:opacity-60">{following ? "A seguir" : "Seguir a loja"}</button>}
            </div>
          </div>
        )}
        </div>

        {!poucos && (<>
        <div className={`mt-3 ${paired ? "lg:col-start-2 lg:row-start-4 lg:flex-col lg:items-start lg:justify-center lg:gap-6 lg:px-8 lg:mb-10 lg:text-[16px]" : "lg:col-span-2 lg:row-start-3 lg:justify-around lg:text-[13px]"} flex items-center justify-between rounded-xl px-2 py-2.5 text-[10.5px] font-semibold`} style={{ background: "#FDF1E2", color: dark }}>
          <span className="flex items-center gap-1"><ShieldCheck className="w-4 h-4" />Compra segura</span>
          <span className={`w-px h-5 ${paired ? "lg:hidden" : ""}`} style={{ background: "#D9C7AE" }} />
          <span className="flex items-center gap-1"><Truck className="w-4 h-4" />Entrega disponível</span>
          <span className={`w-px h-5 ${paired ? "lg:hidden" : ""}`} style={{ background: "#D9C7AE" }} />
          <span className="flex items-center gap-1"><MessageCircle className="w-4 h-4" />Apoio ao cliente</span>
        </div>

        {(publisher.cover_url || publisher.banner_url) && (
          <button onClick={onStore} className="block w-full mt-3 lg:col-start-1 lg:row-start-4 lg:self-end" aria-label={`Abrir a loja ${publisher.name}`}>
            <img src={publisher.cover_url || publisher.banner_url} alt={`Capa da loja ${publisher.name}`} loading="lazy" className="w-full rounded-xl object-cover" style={{ aspectRatio: "1200/460" }} />
          </button>
        )}

        {adSlot}
        <div className={`${paired ? "lg:col-start-2 lg:row-start-4 lg:self-end" : "lg:col-span-2"} flex items-center justify-center gap-5 mt-3 text-[14px] font-semibold underline underline-offset-2`} style={{ color: LINK }}>
          <button onClick={onStore} className="py-1">Ver a loja completa</button>
          {canFollow && <button onClick={onFollow} disabled={followPending} className="py-1 disabled:opacity-60">{following ? "A seguir" : "Seguir a loja"}</button>}
        </div>
        </>)}
      </div>
    </section>
  );
};

const ProductReviewsSection = ({ productId, product, dbReviews, userOrders, pendingReceiptOrders, trackEvent }: { productId: string; product: any; dbReviews: any[]; userOrders: any[]; pendingReceiptOrders: any[]; trackEvent: (productId: string, event: any, meta?: any) => Promise<void> }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [replyingTo, setReplyingTo]     = useState<string | null>(null);
  const [replyText, setReplyText]       = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [showForm, setShowForm]         = useState(false);
  const MAX_REVIEW_PHOTOS = 6;
  const MIN_REVIEW_PHOTOS_SUGGESTED = 4;

  const reviews            = dbReviews.length > 0 ? dbReviews : null;
  const alreadyReviewed    = reviews?.some((r: any) => r.user_id === user?.id);
  const canReview          = user && userOrders.length > 0 && !alreadyReviewed;
  const canConfirmReceipt  = user && pendingReceiptOrders.length > 0;
  const totalReviews    = dbReviews.length;
  const ratingCounts    = [5, 4, 3, 2, 1].map(star => ({ star, count: (dbReviews || []).filter((r: any) => r.rating === star).length }));
  const average = totalReviews ? dbReviews.reduce((t: number, r: any) => t + (Number(r.rating) || 0), 0) / totalReviews : 0;
  const hasExamples = dbReviews.some((r: any) => r.is_example);
  const photosOf = (r: any): string[] => r.image_urls?.length ? r.image_urls : (r.image_url ? [r.image_url] : []);
  const allPhotos: string[] = dbReviews.flatMap(photosOf);
  const [filter, setFilter] = useState("todas");
  const [topic, setTopic] = useState("");
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState("relevantes");
  const firstPage = typeof window !== "undefined" && window.innerWidth >= 1024 ? 8 : 5;
  const [visible, setVisible] = useState(firstPage);
  const [zoomPhoto, setZoomPhoto] = useState<{ list: string[]; i: number } | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [openReplies, setOpenReplies] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const goToList = (k: string) => { setTopic(""); setSearch(""); pickFilter(k); setTimeout(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60); };
  const toggleIn = (set: (f: (l: string[]) => string[]) => void, v: string) => set(l => l.includes(v) ? l.filter(x => x !== v) : [...l, v]);
  const shareReview = async (r: any) => {
    const text = `${r.rating}/5 — ${r.comment || ""}\n${window.location.href}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast.success("Copiado."); } } catch { /* a pessoa fechou a janela de partilha */ }
  };
  const pickFilter = (k: string) => { setFilter(k); setVisible(firstPage); };
  useEffect(() => { setFilter("todas"); setTopic(""); setSearch(""); setOrder("relevantes"); setVisible(firstPage); setZoomPhoto(null); }, [productId]);

  // Votos "Útil": um por pessoa em cada avaliação
  const reviewIds = dbReviews.map((r: any) => r.id);
  const { data: votesBy = {} } = useQuery({
    queryKey: ["review_votes", productId, reviewIds.length],
    queryFn: async () => {
      const { data } = await (supabase as any).from("product_review_votes").select("review_id,user_id").in("review_id", reviewIds);
      const map: Record<string, string[]> = {};
      (data || []).forEach((v: any) => (map[v.review_id] ??= []).push(v.user_id));
      return map;
    },
    enabled: reviewIds.length > 0,
  });
  const toggleVote = useMutation({
    mutationFn: async ({ reviewId, voted }: { reviewId: string; voted: boolean }) => {
      const t = (supabase as any).from("product_review_votes");
      const { error } = voted ? await t.delete().eq("review_id", reviewId).eq("user_id", user!.id) : await t.insert({ review_id: reviewId, user_id: user!.id });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["review_votes", productId] }),
    onError: () => toast.error("Não foi possível registar o voto."),
  });

  const TYPES: [string, string, (r: any) => boolean][] = [
    ["todas", "Todas", () => true],
    ["fotos", "Com fotos", r => photosOf(r).length > 0],
    ["varias", "Com várias fotos", r => photosOf(r).length > 1],
    ["positivas", "Gostaram", r => r.rating >= 4],
    ["neutras", "Neutras", r => Math.round(r.rating) === 3],
    ["negativas", "Não gostaram", r => r.rating <= 2],
    ["respondidas", "Com resposta da loja", r => r.replies?.length > 0],
  ];
  const TOPICS: [string, RegExp][] = [
    ["Entrega", /entreg|prazo|chegou|estafeta|atras/i],
    ["Qualidade", /qualidade|acabamento|cumpre|prático|serve|estado/i],
    ["Embalagem", /embal|caixa/i],
    ["Cor e aspecto", /\bcor\b|bonit|fotos/i],
    ["Preço", /preço|valor|paguei/i],
    ["Devolução", /devolu|reclama/i],
  ];
  const matches = (r: any) => {
    const type = TYPES.find(t => t[0] === filter);
    if (type ? !type[2](r) : Math.round(r.rating) !== Number(filter)) return false;
    if (topic && !TOPICS.find(t => t[0] === topic)![1].test(r.comment || "")) return false;
    return !search.trim() || (r.comment || "").toLowerCase().includes(search.trim().toLowerCase());
  };
  const filtering = filter !== "todas" || !!topic || !!search.trim();
  const clearFilters = () => { setFilter("todas"); setTopic(""); setSearch(""); setVisible(firstPage); };
  const byDate = (a: any, b: any) => +new Date(b.created_at) - +new Date(a.created_at);
  const shownReviews = dbReviews.filter(matches).sort((a: any, b: any) =>
    order === "melhores" ? b.rating - a.rating || byDate(a, b)
    : order === "piores" ? a.rating - b.rating || byDate(a, b)
    : order === "uteis" ? (votesBy[b.id]?.length || 0) - (votesBy[a.id]?.length || 0) || byDate(a, b)
    : order === "recentes" ? byDate(a, b)
    : photosOf(b).length - photosOf(a).length || byDate(a, b));

  useEffect(() => {
    if (reviews && reviews.length > 0 && productId) trackEvent(productId, "review_read", { review_count: reviews.length, avg_rating: product.rating });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviews?.length, productId]);

  const uploadImgs = async (files: FileList) => {
    setUploadingImg(true);
    try {
      const room = MAX_REVIEW_PHOTOS - reviewImages.length;
      const toUpload = Array.from(files).slice(0, Math.max(0, room));
      const uploaded: string[] = [];
      for (const file of toUpload) {
        const ext = file.name.split(".").pop();
        const path = `reviews/${user!.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error } = await supabase.storage.from("products").upload(path, file, { cacheControl: "31536000" });
        if (error) throw error;
        const { data } = supabase.storage.from("products").getPublicUrl(path);
        uploaded.push(data.publicUrl);
      }
      setReviewImages(prev => [...prev, ...uploaded]);
    } catch (e: any) { console.error(e.message); }
    setUploadingImg(false);
  };

  const submitReview = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("product_reviews").insert({
        product_id: productId, user_id: user!.id, order_id: userOrders[0]?.id, rating: reviewRating,
        comment: reviewComment || null,
        image_url: reviewImages[0] || null,
        image_urls: reviewImages,
      });
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["product_reviews_detail", productId] }); queryClient.invalidateQueries({ queryKey: ["product", productId] }); setReviewComment(""); setReviewRating(5); setReviewImages([]); setShowForm(false); },
  });

  const confirmReceipt = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("confirm_order_received", { p_order_id: pendingReceiptOrders[0].id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Receção confirmada! Já pode avaliar este produto.");
      queryClient.invalidateQueries({ queryKey: ["user_purchased_orders_for_product", productId] });
      queryClient.invalidateQueries({ queryKey: ["user_pending_receipt_orders_for_product", productId] });
    },
    onError: (e: any) => toast.error(e.message || "Não foi possível confirmar a receção."),
  });

  const submitReply = useMutation({
    mutationFn: async (reviewId: string) => {
      const { error } = await supabase.from("review_replies").insert({ review_id: reviewId, review_type: "product", user_id: user!.id, content: replyText });
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["product_reviews_detail", productId] }); setReplyText(""); setReplyingTo(null); },
  });

  return (
    <div className="border-b px-3 md:px-6 py-4" style={{ background: N.paper, borderColor: "#EEE6D8" }}>
      <SectionTitle right={
        canReview ? (
          <button onClick={() => setShowForm(!showForm)} className="text-xs font-bold px-3 py-1.5 rounded-lg text-white flex-shrink-0" style={{ background: N.brown }}>
            Avaliar
          </button>
        ) : canConfirmReceipt ? (
          <button onClick={() => confirmReceipt.mutate()} disabled={confirmReceipt.isPending} className="text-xs font-bold px-3 py-1.5 rounded-lg text-white disabled:opacity-50 flex items-center gap-1 flex-shrink-0" style={{ background: N.brown }}>
            {confirmReceipt.isPending && <Loader2 className="w-3 h-3 animate-spin" />} Já recebi
          </button>
        ) : null
      }>Avaliações</SectionTitle>
      {!canReview && canConfirmReceipt && (
        <p className="text-xs mb-2 text-gray-400">Confirme que recebeu o produto para poder avaliá-lo.</p>
      )}

      <div className={totalReviews > 0 ? "lg:grid lg:grid-cols-[minmax(340px,420px)_minmax(0,1fr)] lg:gap-6 lg:items-start" : ""}>
      <div className="min-w-0 lg:sticky lg:top-[124px] lg:max-h-[calc(100vh-132px)] lg:overflow-y-auto scrollbar-hide">
      {hasExamples && (
        <p className="mb-3 rounded-lg px-3 py-2 text-[12.5px] font-semibold" style={{ background: "#FFF1D6", color: "#7A4A00" }}>
          Site de teste: as avaliações marcadas "Exemplo" não são de clientes reais.
        </p>
      )}

      {totalReviews > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-3 mb-3">
          <div className="flex gap-4 items-center">
            <div className="flex flex-col items-center flex-shrink-0 w-[96px]">
              <span className="text-[40px] leading-none font-black text-gray-900">{average.toFixed(1).replace(".", ",")}</span>
              <span className="mt-1.5"><Stars value={average} size={15} /></span>
              <span className="text-[11.5px] text-gray-500 mt-1">{totalReviews} {totalReviews === 1 ? "avaliação" : "avaliações"}</span>
            </div>
            <div className="flex-1 space-y-1">
              {ratingCounts.map(({ star, count }) => (
                <button key={star} onClick={() => pickFilter(filter === String(star) ? "todas" : String(star))} aria-pressed={filter === String(star)}
                  className="w-full flex items-center gap-1.5 py-0.5">
                  <span className="text-[12px] w-2 text-gray-700">{star}</span>
                  <Star className="w-3 h-3 flex-shrink-0" style={{ color: "#FF6A00", fill: "#FF6A00" }} />
                  <span className="flex-1 h-2 rounded-full overflow-hidden bg-gray-200">
                    <span className="block h-full" style={{ width: `${(count / totalReviews) * 100}%`, background: "#FF6A00" }} />
                  </span>
                  <span className="text-[11.5px] text-gray-500 w-5 text-right">{count}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2.5 pt-2.5 border-t border-gray-100 text-[13px] text-gray-700">
            <b>{Math.round((dbReviews.filter((r: any) => r.rating >= 4).length / totalReviews) * 100)}%</b> deram 4 ou 5 estrelas
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-[13.5px] font-semibold underline underline-offset-2" style={{ color: LINK }}>
            <button onClick={() => goToList("todas")} className="py-1">Ver as {totalReviews} avaliações</button>
            {dbReviews.some((r: any) => r.rating <= 2) && <button onClick={() => goToList("negativas")} className="py-1">Ver quem não gostou ({dbReviews.filter((r: any) => r.rating <= 2).length})</button>}
          </div>
        </div>
      )}

      {allPhotos.length > 0 && (
        <div className="mb-3">
          <p className="text-[14px] font-bold text-gray-900 mb-2">Fotos das avaliações ({allPhotos.length})</p>
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
            {allPhotos.slice(0, 20).map((u, i) => (
              <button key={i} onClick={() => setZoomPhoto({ list: allPhotos, i })} aria-label={`Ver foto ${i + 1}`} className="flex-shrink-0 w-[84px] h-[84px] rounded-lg overflow-hidden border border-gray-200 bg-white">
                <img src={u} alt="" loading="lazy" className="w-full h-full object-contain" />
              </button>
            ))}
          </div>
        </div>
      )}

      {!canReview && (
        <button onClick={() => { if (alreadyReviewed) toast("Já avaliou este produto."); else if (!user) toast("Entre na sua conta para avaliar."); else toast("Pode avaliar depois de receber a sua compra."); }}
          className={`block mb-3 py-1 text-[14px] font-semibold underline underline-offset-2 ${totalReviews === 0 ? "md:hidden" : ""}`} style={{ color: LINK }}>
          Escrever avaliação
        </button>
      )}

      {totalReviews > 0 && (
        <>
          <div className="rounded-xl border border-gray-200 bg-white p-3 mb-2.5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[13.5px] font-bold text-gray-900">Filtrar comentários</p>
              {filtering && <button onClick={clearFilters} className="text-[13px] font-bold underline" style={{ color: LINK }}>Limpar filtros</button>}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {TYPES.map(([key, label, test]) => {
                const n = dbReviews.filter(test).length;
                if (!n) return null;
                return (
                  <button key={key} onClick={() => pickFilter(key)} aria-pressed={filter === key} className={`h-8 px-1.5 rounded text-[13.5px] ${filter === key ? "font-extrabold" : "font-semibold underline underline-offset-2"}`}
                    style={{ color: LINK, background: filter === key ? "#E6F0FF" : "transparent" }}>
                    {label} ({n})
                  </button>
                );
              })}
            </div>
            <p className="text-[11.5px] font-semibold text-gray-500 mt-3 mb-1.5">Os clientes falam de</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {TOPICS.map(([label, re]) => {
                const n = dbReviews.filter((r: any) => re.test(r.comment || "")).length;
                if (!n) return null;
                return (
                  <button key={label} onClick={() => { setTopic(topic === label ? "" : label); setVisible(firstPage); }} aria-pressed={topic === label} className={`h-8 px-1.5 rounded text-[13.5px] ${topic === label ? "font-extrabold" : "font-semibold underline underline-offset-2"}`}
                    style={{ color: LINK, background: topic === label ? "#E6F0FF" : "transparent" }}>
                    {label} ({n})
                  </button>
                );
              })}
            </div>
            <input value={search} onChange={e => { setSearch(e.target.value); setVisible(firstPage); }} placeholder="Procurar nos comentários" aria-label="Procurar nos comentários"
              className="w-full h-10 mt-3 px-3 rounded-lg border border-gray-300 text-[16px] text-gray-900 focus:outline-none" />
          </div>
          <div className="flex items-center justify-between gap-2 mb-2 text-[12.5px] text-gray-600">
            <span aria-live="polite">{shownReviews.length} de {totalReviews}{!TYPES.some(t => t[0] === filter) ? ` · ${filter} estrelas` : ""}</span>
            <select aria-label="Ordenar" value={order} onChange={e => { setOrder(e.target.value); setVisible(firstPage); }} className="h-8 rounded-md border border-gray-300 bg-white px-2 text-[12.5px] text-gray-900">
              <option value="relevantes">Fotos primeiro</option>
              <option value="recentes">Mais recentes</option>
              <option value="uteis">Mais úteis</option>
              <option value="melhores">Melhor nota</option>
              <option value="piores">Pior nota</option>
            </select>
          </div>
        </>
      )}

      {zoomPhoto && (
        <div role="dialog" aria-modal="true" aria-label="Fotos da avaliação" onClick={() => setZoomPhoto(null)} className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center gap-4 p-4">
          <img src={zoomPhoto.list[zoomPhoto.i]} alt="" className="w-full max-w-md max-h-[70vh] object-contain bg-white" />
          {zoomPhoto.list.length > 1 && (
            <div onClick={e => e.stopPropagation()} className="flex items-center gap-6 text-white text-[14px] font-semibold">
              <button onClick={() => setZoomPhoto({ list: zoomPhoto.list, i: (zoomPhoto.i - 1 + zoomPhoto.list.length) % zoomPhoto.list.length })} className="underline py-2">Anterior</button>
              <span>{zoomPhoto.i + 1} de {zoomPhoto.list.length}</span>
              <button onClick={() => setZoomPhoto({ list: zoomPhoto.list, i: (zoomPhoto.i + 1) % zoomPhoto.list.length })} className="underline py-2">Seguinte</button>
            </div>
          )}
          <button aria-label="Fechar" className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>
      )}

      {showForm && canReview && (
        <div className="rounded-xl p-3 mb-3 bg-gray-50 border border-gray-200">
          <p className="text-sm font-bold mb-2 text-gray-900">A sua avaliação</p>
          <div className="flex items-center gap-1 mb-2">
            {Array.from({ length: 5 }).map((_, i) => <button key={i} onClick={() => setReviewRating(i + 1)}><Star className={`w-7 h-7 transition ${i < reviewRating ? "fill-amber-400 text-amber-400" : "text-gray-300"}`} /></button>)}
            <span className="text-sm ml-2 text-gray-500">{reviewRating}/5</span>
          </div>
          <textarea value={reviewComment} onChange={e => setReviewComment(e.target.value)} placeholder="Escreva a sua opinião..." rows={2}
            className="w-full px-3 py-2.5 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 border-2 bg-white text-gray-900 shadow-sm"
            style={{ borderColor: "#DDD5C7" }} />
          <div className="mt-2.5">
            <p className="text-xs font-bold text-gray-700 mb-1.5">
              Fotos do produto <span className="font-normal text-gray-400">(recomendado pelo menos {MIN_REVIEW_PHOTOS_SUGGESTED})</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {reviewImages.map((url, i) => (
                <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0">
                  <img src={url} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                  <button onClick={() => setReviewImages(prev => prev.filter((_, j) => j !== i))} className="absolute top-0.5 right-0.5 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] leading-none">×</button>
                </div>
              ))}
              {reviewImages.length < MAX_REVIEW_PHOTOS && (
                <label className="w-16 h-16 rounded-lg border-2 border-dashed flex-shrink-0 flex flex-col items-center justify-center cursor-pointer text-gray-400" style={{ borderColor: "#DDD5C7" }}>
                  {uploadingImg ? <Loader2 className="w-4 h-4 animate-spin" /> : <><span className="text-lg leading-none">＋</span><span className="text-[9px] font-bold mt-0.5">foto</span></>}
                  <input type="file" accept="image/*" multiple disabled={uploadingImg} className="hidden" onChange={e => e.target.files && e.target.files.length > 0 && uploadImgs(e.target.files)} />
                </label>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-gray-500">Cancelar</button>
            <button onClick={() => submitReview.mutate()} disabled={submitReview.isPending} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-50 flex items-center gap-1" style={{ background: N.brown }}>
              {submitReview.isPending && <Loader2 className="w-3 h-3 animate-spin" />} Enviar
            </button>
          </div>
        </div>
      )}

      {alreadyReviewed && <p className="text-xs italic mb-2 text-gray-400">✓ Já avaliou este produto</p>}

      </div>
      <div className="min-w-0">
      {reviews ? (
        <div ref={listRef} className="space-y-2.5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-3 lg:items-start">
          {shownReviews.length === 0 && <p className="text-[13px] text-gray-500 py-3 text-center lg:col-span-full">Nenhuma avaliação com este filtro.</p>}
          {shownReviews.slice(0, visible).map((review: any) => {
            const photos = photosOf(review);
            const votes = votesBy[review.id] || [];
            const voted = !!user && votes.includes(user.id);
            const name = review.profile?.full_name || "Cliente";
            return (
              <article key={review.id} className="rounded-xl border border-gray-200 bg-white p-3">
                <div className="flex items-center gap-2">
                  {review.profile?.avatar_url
                    ? <img src={review.profile.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                    : <span className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold flex-shrink-0" style={{ background: "#FDECCB", color: "#3D1C08" }}>{name.charAt(0).toUpperCase()}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold text-gray-900 truncate">{name}</span>
                    <span className="block text-[11.5px] text-gray-500">{new Date(review.created_at).toLocaleDateString("pt-PT")}</span>
                  </span>
                  {review.is_example
                    ? <span className="px-2 py-1 rounded-md text-[11px] font-bold" style={{ background: "#FFF1D6", color: "#7A4A00" }}>Exemplo</span>
                    : review.order_id && <span className="flex items-center gap-1 text-[11.5px] font-semibold" style={{ color: N.palm }}><BadgeCheck className="w-3.5 h-3.5" />Compra confirmada</span>}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Stars value={Number(review.rating) || 0} size={14} />
                  {review.rating <= 2 && <span className="text-[12px] font-bold text-red-700">Não gostou</span>}
                </div>
                {review.comment && (
                  <p className="text-[14px] leading-relaxed text-gray-800 mt-1.5">
                    {review.comment.length > 110 && !expanded.includes(review.id) ? review.comment.slice(0, 100).trimEnd() + "… " : review.comment + " "}
                    {review.comment.length > 110 && <button onClick={() => toggleIn(setExpanded, review.id)} className="font-semibold underline" style={{ color: LINK }}>{expanded.includes(review.id) ? "Ver menos" : "Ver mais"}</button>}
                  </p>
                )}
                {photos.length > 0 && (
                  <div className={`grid gap-2 mt-2 lg:flex lg:flex-wrap lg:max-w-none ${photos.length === 1 ? "grid-cols-1 max-w-[220px]" : photos.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
                    {photos.map((url, i) => (
                      <button key={i} onClick={() => setZoomPhoto({ list: photos, i })} aria-label={`Ver foto ${i + 1}`} className="aspect-square lg:w-[104px] rounded-lg overflow-hidden border border-gray-200 bg-white">
                        <img src={url} alt="" loading="lazy" className="w-full h-full object-contain" />
                      </button>
                    ))}
                  </div>
                )}
                {photos.length > 1 && <button onClick={() => setZoomPhoto({ list: photos, i: 0 })} className="mt-1.5 text-[12.5px] font-semibold underline" style={{ color: LINK }}>Ver as {photos.length} fotos</button>}
                {votes.length > 0 && <p className="mt-2 text-[12px] text-gray-500">{votes.length === 1 ? "1 pessoa achou útil" : `${votes.length} pessoas acharam útil`}</p>}
                <div className="flex items-center gap-5 mt-2 pt-2 border-t border-gray-100 text-[13.5px] font-semibold" style={{ color: LINK }}>
                  <button onClick={() => { if (!user) { toast("Entre na sua conta para votar."); return; } toggleVote.mutate({ reviewId: review.id, voted }); }}
                    aria-pressed={voted} className={`flex items-center gap-1.5 py-1 ${voted ? "font-extrabold" : ""}`}>
                    <ThumbsUp className={`w-3.5 h-3.5 ${voted ? "fill-current" : ""}`} /> Útil
                  </button>
                  <button onClick={() => { if (!user) { toast("Entre na sua conta para responder."); return; } setReplyingTo(replyingTo === review.id ? null : review.id); }} className="py-1">Responder</button>
                  <button onClick={() => shareReview(review)} className="py-1">Partilhar</button>
                </div>
                {review.replies?.length > 0 && (
                  <button onClick={() => toggleIn(setOpenReplies, review.id)} aria-expanded={openReplies.includes(review.id)} className="mt-1 py-1 text-[13px] font-semibold underline" style={{ color: LINK }}>
                    {openReplies.includes(review.id) ? "Ocultar respostas" : review.replies.length === 1 ? "Ver 1 resposta" : `Ver ${review.replies.length} respostas`}
                  </button>
                )}
                {openReplies.includes(review.id) && review.replies?.map((reply: any) => (
                  <div key={reply.id} className="mt-1.5 ml-4 rounded-2xl px-3 py-2" style={{ background: "#F0F2F5" }}>
                    <p className="text-[12.5px] font-bold text-gray-900">{reply.profile?.full_name || "Utilizador"}</p>
                    <p className="text-[13px] mt-0.5 text-gray-700">{reply.content}</p>
                  </div>
                ))}
                {replyingTo === review.id && user && (
                  <div className="mt-2 flex gap-2">
                    <input value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Escrever resposta..."
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg text-[16px] focus:outline-none border border-gray-200 text-gray-900" />
                    <button onClick={() => submitReply.mutate(review.id)} disabled={!replyText.trim() || submitReply.isPending} aria-label="Enviar resposta"
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-50" style={{ background: N.brown }}>
                      <Send className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
          {shownReviews.length > visible && (
            <button onClick={() => setVisible(v => v + 5)} className="w-full py-2 lg:col-span-full text-[14px] font-semibold underline underline-offset-2" style={{ color: LINK }}>
              Ver mais avaliações ({shownReviews.length - visible})
            </button>
          )}
        </div>
      ) : (
        <div className="text-center pb-2 md:text-left md:flex md:items-center md:gap-8 md:rounded-[8px] md:border md:border-[#EFE7DC] md:bg-white md:p-5">
          <img src={semAvaliacoesImg} alt="Seja o primeiro a avaliar" className="w-full max-w-[360px] md:max-w-[300px] md:flex-shrink-0 h-auto mx-auto md:mx-0 rounded-2xl" draggable={false} />
          <p className="md:hidden text-xs mt-2 text-gray-500">Pode avaliar depois de receber a sua compra.</p>
          {/* No computador o espaço ao lado explica como se avalia */}
          <div className="hidden md:block flex-1 min-w-0">
            <p className="text-[22px] font-extrabold text-[#14100c]">Ainda ninguém avaliou este produto</p>
            <p className="mt-1 text-[14px] text-gray-600">A sua opinião ajuda quem vai comprar a seguir.</p>
            <ol className="mt-4 grid grid-cols-3 gap-3">
              {[["Compre e receba", "Só avalia quem recebeu a encomenda."], ["Dê as estrelas", "De 1 a 5, e conte o que achou."], ["Junte fotografias", "Mostre o produto como chegou."]].map(([t, d], i) => (
                <li key={t} className="rounded-[8px] bg-[#FBF6EF] p-3">
                  <span className="w-7 h-7 rounded-full bg-[#F97316] text-white text-[13px] font-extrabold flex items-center justify-center">{i + 1}</span>
                  <span className="mt-2 block text-[14.5px] font-extrabold text-[#14100c]">{t}</span>
                  <span className="block text-[12.5px] leading-snug text-gray-600">{d}</span>
                </li>
              ))}
            </ol>
            {!canReview && (
              <button onClick={() => { if (alreadyReviewed) toast("Já avaliou este produto."); else if (!user) toast("Entre na sua conta para avaliar."); else toast("Pode avaliar depois de receber a sua compra."); }}
                className="mt-4 h-11 px-6 rounded-[6px] text-[14px] font-extrabold text-white" style={{ background: "#2B1A10" }}>
                Escrever avaliação
              </button>
            )}
          </div>
        </div>
      )}
      </div>
      </div>
    </div>
  );
};

export default ProductDetail;
