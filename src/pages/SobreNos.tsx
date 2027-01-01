import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Heart, Info, MapPin, ShieldCheck, Store, Truck, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Botao, Caixa, Pagina, Titulo } from "@/components/info/Kit";

const VALORES = [
  { Icone: ShieldCheck, titulo: "Confiança", texto: "Verificamos cada vendedor antes de publicar na plataforma.", para: "/lojas-verificadas" },
  { Icone: Heart, titulo: "Angola primeiro", texto: "Construído em Angola, para angolanos, com orgulho.", para: "/vendedores" },
  { Icone: Truck, titulo: "Entregas reais", texto: "Parceiros de entrega em Luanda e nas outras províncias.", para: "/entrega-frete" },
  { Icone: Users, titulo: "Comunidade", texto: "Comentários e fotos de quem comprou ajudam quem vem a seguir.", para: "/ranking" },
];

// Números contados na base, não escritos à mão.
const useNumeros = () =>
  useQuery({
    queryKey: ["sobre_numeros"],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const contar = async (tabela: string) => {
        let q = (supabase as any).from(tabela).select("id", { count: "exact", head: true });
        if (tabela !== "categories") q = q.eq("is_active", true);
        const { count } = await q;
        return count as number | null;
      };
      const [produtos, vendedores, categorias] = await Promise.all([contar("products"), contar("sellers"), contar("categories")]);
      return { produtos, vendedores, categorias };
    },
  });

const SobreNos = () => {
  const { data } = useNumeros();
  const numeros = [
    { valor: data?.produtos, nome: "Produtos à venda", para: "/categorias" },
    { valor: data?.vendedores, nome: "Lojas e vendedores", para: "/vendedores" },
    { valor: data?.categorias, nome: "Categorias", para: "/categorias" },
    { valor: 21, nome: "Províncias de Angola", para: "/entrega-frete" },
  ];
  return (
    <Pagina titulo="O marketplace de Angola" resumo="Comprar e vender online, de forma simples e segura, com entregas em todo o país." Icone={Info}
      extra={<span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[12px] font-bold"><MapPin className="w-3.5 h-3.5" /> Feito em Luanda desde 2026</span>}>

      <Titulo>O Zangu em números</Titulo>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {numeros.map((n) => (
          <Link key={n.nome} to={n.para} className="rounded-[14px] border border-[#EFE7DC] bg-white p-3.5 text-center active:bg-[#FFF8F1] md:hover:border-[#F97316]">
            <span className="block text-[28px] font-extrabold leading-tight text-[#E8531F] tabular-nums">{n.valor ?? "…"}</span>
            <span className="block text-[12px] font-bold text-[#5b5047]">{n.nome}</span>
          </Link>
        ))}
      </div>

      <Titulo>A nossa missão</Titulo>
      <Caixa>
        <p className="text-[14px] leading-relaxed text-[#3f362e]">Queremos que qualquer pessoa, em Luanda ou noutra província, possa comprar e vender online com confiança e receber em casa. O Zangu junta lojas, empresas e vendedores individuais num só sítio, com meios de pagamento pensados para a realidade angolana.</p>
      </Caixa>

      <Titulo>O que nos guia</Titulo>
      <div className="grid gap-2 sm:grid-cols-2">
        {VALORES.map(({ Icone, titulo, texto, para }) => (
          <Link key={titulo} to={para} className="flex gap-3 rounded-[14px] border border-[#EFE7DC] bg-white p-3.5 active:bg-[#FFF8F1] md:hover:border-[#F97316]">
            <span className="w-11 h-11 flex-shrink-0 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-5 h-5" /></span>
            <span><span className="block text-[14.5px] font-extrabold text-[#2B1A10]">{titulo}</span><span className="block text-[13px] leading-snug text-[#5b5047]">{texto}</span></span>
          </Link>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Botao para="/categorias">Explorar</Botao>
        <Botao para="/vender" claro><Store className="w-4 h-4" /> Vender no Zangu</Botao>
      </div>
    </Pagina>
  );
};

export default SobreNos;
