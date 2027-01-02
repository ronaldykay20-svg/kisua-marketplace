import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { kz } from "@/components/home/dados";

interface Linha { id: string; title: string; price: number; image_url: string | null; is_digital: boolean }

// Marcar ou desmarcar um produto como e-book (muda a forma como aparece e o frete).
const AdminEbooks = () => {
  const qc = useQueryClient();
  const [texto, setTexto] = useState("");
  const [soEbooks, setSoEbooks] = useState(false);
  const [ocupado, setOcupado] = useState("");
  const termo = texto.trim();
  const achados = useQuery({
    queryKey: ["admin_ebooks", termo, soEbooks],
    queryFn: async () => {
      let q: any = (supabase as any).from("products").select("id,title,price,image_url,is_digital").eq("is_active", true);
      if (termo.length >= 2) q = q.ilike("title", `%${termo}%`);
      if (soEbooks) q = q.eq("is_digital", true);
      const r = await q.order("created_at", { ascending: false }).order("id").limit(40);
      if (r.error) throw r.error;
      return r.data as Linha[];
    },
  });

  const mudar = async (p: Linha) => {
    setOcupado(p.id);
    // Um e-book deixa a categoria de objectos onde estava.
    const dados = p.is_digital ? { is_digital: false } : { is_digital: true, category_id: null };
    const r = await (supabase as any).from("products").update(dados).eq("id", p.id).select("id");
    setOcupado("");
    if (r.error || !r.data?.length) { toast.error("Não consegui guardar."); return; }
    toast.success(p.is_digital ? "Voltou a ser um produto normal." : "Passou a e-book.");
    for (const k of ["admin_ebooks", "ebooks", "digitais", "e_digital", "vitrine"]) qc.invalidateQueries({ queryKey: [k] });
  };

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-bold text-base">E-books</h3>
        <a href="/ebooks" target="_blank" rel="noreferrer" className="shrink-0 flex items-center gap-1 text-[12.5px] font-bold text-primary">Ver a livraria <ExternalLink className="w-3.5 h-3.5" /></a>
      </div>
      <p className="text-[13px] text-muted-foreground mt-0.5 mb-3">O que marcares aqui aparece como livro, vai para a Livraria digital e não paga frete.</p>
      <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Procurar pelo nome" className="w-full h-11 rounded-[4px] border border-border bg-background px-3 text-base" />
      <label className="mt-2 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={soEbooks} onChange={(e) => setSoEbooks(e.target.checked)} className="w-4 h-4" /> Mostrar só os e-books</label>
      <div className="mt-2 space-y-1.5">
        {achados.isError ? <p className="text-sm text-destructive">Não consegui procurar. Tenta outra vez.</p>
        : !achados.data ? <Loader2 className="w-5 h-5 animate-spin mx-auto my-5" />
        : !achados.data.length ? <p className="text-sm text-muted-foreground text-center py-5">Nenhum produto encontrado.</p>
        : achados.data.map((p) => (
          <div key={p.id} className="flex items-center gap-2.5 rounded-[4px] border border-border p-2">
            <img src={p.image_url || "/placeholder.svg"} alt="" loading="lazy" className="w-12 h-14 shrink-0 rounded-[3px] object-cover bg-white" />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold leading-tight line-clamp-2">{p.title}</p>
              <p className="text-[12px] text-muted-foreground">{kz(p.price)}</p>
            </div>
            <button type="button" disabled={ocupado === p.id} onClick={() => mudar(p)} aria-pressed={p.is_digital}
              className={`h-9 shrink-0 px-3 rounded-[4px] text-[12px] font-bold flex items-center gap-1.5 disabled:opacity-50 ${p.is_digital ? "bg-[#17263d] text-white" : "border border-border"}`}>
              <BookOpen className="w-3.5 h-3.5" /> {p.is_digital ? "É e-book" : "Marcar"}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};

export default AdminEbooks;
