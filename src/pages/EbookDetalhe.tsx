import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, Loader2, ShoppingBag, Smartphone, Star, Store, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useComprar } from "@/components/home/Cartao";
import { pedirContacto } from "@/components/auth/CompraRapida";
import { trackViewedProduct } from "@/lib/recentBrowsing";
import { kz } from "@/components/home/dados";
import Coracao from "@/components/home/Coracao";
import Livro from "@/components/ebook/Livro";
import CartaoEbook from "@/components/ebook/CartaoEbook";
import { TEMAS_EBOOK, useEbooks } from "@/lib/digitais";

const serifa = { fontFamily: "Georgia, 'Times New Roman', serif" };

// A página de um e-book: parece uma livraria, sem stock, tamanhos nem frete.
const EbookDetalhe = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { comprar, ocupado, feito } = useComprar(id);
  const [tudo, setTudo] = useState(false);
  const { data: outros = [] } = useEbooks();
  const { data: p, isLoading, isError, refetch } = useQuery({
    queryKey: ["ebook", id],
    queryFn: async () => {
      const r = await (supabase as any).from("products")
        .select("id,title,price,old_price,image_url,description,rating,total_reviews,sales_count,seller_id,sellers(id,name,logo_url)")
        .eq("id", id).maybeSingle();
      if (r.error) throw r.error;
      return r.data as any;
    },
  });
  useEffect(() => { window.scrollTo(0, 0); setTudo(false); trackViewedProduct(id); }, [id]);

  if (isLoading) return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-[#17263d]" /></div>;
  if (isError || !p) return (
    <div className="px-4 py-16 text-center">
      <p className="text-[14px] text-[#5d4c40]">{isError ? "Não consegui abrir este e-book." : "Este e-book já não está à venda."}</p>
      <button onClick={() => (isError ? refetch() : navigate("/ebooks"))} className="mt-3 h-11 rounded-[4px] bg-[#17263d] px-5 text-[14px] font-bold text-white">{isError ? "Tentar de novo" : "Ver a livraria"}</button>
    </div>
  );

  const antes = p.old_price && p.old_price > p.price ? p.old_price : null;
  const loja = Array.isArray(p.sellers) ? p.sellers[0] : p.sellers;
  const tema = TEMAS_EBOOK.find((t) => t.re.test(p.title));
  const parecidos = [...outros.filter((o) => o.id !== p.id && tema?.re.test(o.title)), ...outros.filter((o) => o.id !== p.id && !tema?.re.test(o.title))].slice(0, 12);
  const texto = String(p.description || "").trim();
  // «Comprar agora» vai directo ao pagamento, sem mexer no carrinho.
  const jaComprar = () => {
    const ir = () => navigate("/checkout", { state: { soloProduct: { productId: p.id, quantity: 1, variantId: null } } });
    if (!user) { pedirContacto(navigate, ir); return; }
    ir();
  };

  return (
    <div className="pdp-body min-h-screen bg-[#fbf8f2] pb-28 md:pb-12">
      <div className="text-white" style={{ background: "radial-gradient(110% 90% at 20% 0%,#2a4066 0%,#17263d 50%,#0d1626 100%)" }}>
        <div className="mx-auto max-w-[1100px] px-4 pb-8 pt-3">
          <div className="flex items-center justify-between">
            <button onClick={() => (window.history.length > 2 ? navigate(-1) : navigate("/ebooks"))} aria-label="Voltar" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/12"><ArrowLeft className="h-4 w-4" /></button>
            <button onClick={() => navigate("/ebooks")} className="text-[13px] font-bold text-[#f1c66b]">Livraria digital</button>
            <span className="relative h-9 w-9"><Coracao id={p.id} titulo={p.title} className="top-0.5 right-0.5" /></span>
          </div>
          <div className="mt-5 grid items-center gap-6 md:grid-cols-[300px_minmax(0,1fr)] md:gap-12">
            <div data-produto className="mx-auto w-[200px] md:w-[290px]"><Livro capa={p.image_url} titulo={p.title} grande /></div>
            <div className="min-w-0 text-center md:text-left">
              <p className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold tracking-[0.18em] text-[#f1c66b] md:justify-start"><BookOpen className="h-3.5 w-3.5" /> E-BOOK{tema ? ` · ${tema.nome.toUpperCase()}` : ""}</p>
              <h1 className="mt-2 text-[23px] font-bold leading-tight md:text-[36px]" style={serifa}>{p.title}</h1>
              {loja?.name && (
                <button onClick={() => navigate(`/vendedor/${loja.id}`)} className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-white/75"><Store className="h-3.5 w-3.5" /> {loja.name}</button>
              )}
              {p.total_reviews && p.rating ? <p className="mt-1 flex items-center justify-center gap-1 text-[13px] text-white/75 md:justify-start"><Star className="h-3.5 w-3.5 fill-[#f1c66b] text-[#f1c66b]" /> {Number(p.rating).toFixed(1)} ({p.total_reviews})</p> : null}
              <p className="mt-3 text-[30px] font-extrabold leading-none md:text-[38px]">{kz(p.price)} {antes && <span className="text-[15px] font-medium text-white/50 line-through">{kz(antes)}</span>}</p>
              <div className="mt-5 hidden gap-3 md:flex">
                <button onClick={jaComprar} className="h-12 rounded-[4px] bg-[#f1c66b] px-8 text-[15px] font-extrabold text-[#17263d]">Comprar agora</button>
                <button onClick={comprar} disabled={ocupado} className="flex h-12 items-center gap-2 rounded-[4px] bg-white/12 px-6 text-[15px] font-bold"><ShoppingBag className="h-4 w-4" /> {feito ? "No carrinho" : "Adicionar ao carrinho"}</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1100px] px-4">
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <p className="flex gap-3 text-[13px] leading-snug text-[#3d3530]"><Smartphone className="h-5 w-5 shrink-0 text-[#8a6116]" /> <span><b>Produto digital.</b> É um ficheiro para ler no telemóvel ou no computador: não há entrega nem frete.</span></p>
          <p className="flex gap-3 text-[13px] leading-snug text-[#3d3530]"><Wallet className="h-5 w-5 shrink-0 text-[#8a6116]" /> <span><b>Paga antes de receber.</b> O vendedor envia o ficheiro depois de confirmar o pagamento, pelo contacto que deixares.</span></p>
        </div>

        {texto && (
          <section className="mt-7 md:max-w-[760px]">
            <h2 className="text-[18px] font-bold text-[#17263d]" style={serifa}>Sobre o livro</h2>
            <p className={`mt-2 whitespace-pre-line text-[14px] leading-relaxed text-[#3d3530] ${tudo ? "" : "line-clamp-[9]"}`}>{texto}</p>
            {texto.length > 420 && <button onClick={() => setTudo((v) => !v)} className="mt-2 text-[13.5px] font-bold text-[#0053E2]">{tudo ? "Ler menos" : "Ler tudo"}</button>}
          </section>
        )}

        {parecidos.length > 0 && (
          <section className="mt-9">
            <h2 className="text-[18px] font-bold text-[#17263d]" style={serifa}>Quem lê este também gosta</h2>
            <div className="-mx-4 mt-3 flex gap-3.5 overflow-x-auto scrollbar-hide px-4 pb-2">
              {parecidos.map((o) => <CartaoEbook key={o.id} p={o} className="w-[132px] shrink-0 md:w-[165px]" />)}
            </div>
          </section>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 flex gap-2.5 bg-white/95 px-3 pt-2.5 pb-[max(0.7rem,env(safe-area-inset-bottom))] shadow-[0_-6px_18px_-8px_rgba(0,0,0,0.25)] backdrop-blur md:hidden">
        <button onClick={comprar} disabled={ocupado} aria-label="Adicionar ao carrinho" className="flex h-12 w-14 shrink-0 items-center justify-center rounded-[4px] bg-[#eef1f6] text-[#17263d]"><ShoppingBag className="h-5 w-5" /></button>
        <button onClick={jaComprar} className="h-12 min-w-0 flex-1 rounded-[4px] bg-[#17263d] text-[15px] font-extrabold text-white">Comprar agora · {kz(p.price)}</button>
      </div>
    </div>
  );
};

export default EbookDetalhe;
