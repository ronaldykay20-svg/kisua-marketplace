import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Gift, Loader2, MapPin, Package, PackageCheck, Phone, Truck, Warehouse, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFreight, type FreightResult } from "@/hooks/useFreight";
import { Botao, Caixa, Pagina, Passos, Perguntas, Titulo } from "@/components/info/Kit";
import { kz } from "@/components/home/dados";

// Estimativa feita pela mesma conta que a finalização da compra usa.
const useEstimativa = (codigo: string) =>
  useQuery({
    queryKey: ["estimativa_frete", codigo],
    enabled: !!codigo,
    queryFn: async () => {
      const { data: loja } = await (supabase as any).from("sellers")
        .select("id,municipality_code").eq("is_active", true).not("municipality_code", "is", null)
        .order("featured_order").limit(1).maybeSingle();
      if (!loja) return null;
      const pedir = async (tipo: "standard" | "express") => {
        const { data, error } = await (supabase as any).rpc("calculate_freight", {
          p_seller_id: loja.id, p_origin_municipality: loja.municipality_code,
          p_dest_municipality: codigo, p_delivery_type: tipo, p_weight_kg: 1,
        });
        if (error) throw error;
        return data as FreightResult;
      };
      const [normal, rapida] = await Promise.all([pedir("standard"), pedir("express")]);
      return { normal, rapida };
    },
  });

const dias = (r: FreightResult) => (r.days_min === r.days_max ? `${r.days_max} ${r.days_max === 1 ? "dia útil" : "dias úteis"}` : `${r.days_min} a ${r.days_max} dias úteis`);
const valida = (r?: FreightResult | null) => !!r && !r.error && r.source !== "error";
const campo = "w-full h-12 px-3 rounded-[12px] border border-[#E5DACB] bg-white text-[16px] md:text-[14px] text-[#2B1A10] focus:outline-none focus:border-[#F97316] disabled:opacity-50";

const EntregaFrete = () => {
  const { provinces, getMunicipalitiesByProvince, loadingGeo } = useFreight();
  const [provincia, setProvincia] = useState("");
  const [codigo, setCodigo] = useState("");
  const municipios = useMemo(() => (provincia ? getMunicipalitiesByProvince(provincia) : []), [provincia, getMunicipalitiesByProvince]);
  const { data, isFetching, isError, refetch } = useEstimativa(codigo);

  return (
    <Pagina titulo="Entrega e frete" resumo="Escolhe para onde vai e vê o preço e o prazo antes de comprares." Icone={Truck}>
      <Titulo>Calculadora</Titulo>
      <Caixa>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="text-[12.5px] font-bold text-[#5b5047]">Província</span>
            <select value={provincia} onChange={(e) => { setProvincia(e.target.value); setCodigo(""); }} disabled={loadingGeo} className={campo}>
              <option value="">{loadingGeo ? "A carregar…" : "Escolhe a província"}</option>
              {provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-[12.5px] font-bold text-[#5b5047]">Município</span>
            <select value={codigo} onChange={(e) => setCodigo(e.target.value)} disabled={!provincia} className={campo}>
              <option value="">{provincia ? "Escolhe o município" : "Primeiro a província"}</option>
              {municipios.map((m: any) => <option key={m.id} value={m.code}>{m.name}</option>)}
            </select>
          </label>
        </div>

        <div aria-live="polite" className="mt-3">
          {!codigo && <p className="flex items-center gap-2 text-[13.5px] text-gray-500"><MapPin className="w-4 h-4" /> O preço aparece aqui.</p>}
          {codigo && isFetching && <p className="flex items-center gap-2 text-[13.5px] text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> A calcular…</p>}
          {codigo && !isFetching && isError && (
            <p className="text-[13.5px] text-[#C81E2C]">Não deu para calcular. <button onClick={() => refetch()} className="font-extrabold underline">Tentar de novo</button></p>
          )}
          {codigo && !isFetching && !isError && (data && valida(data.normal) ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {[{ nome: "Entrega normal", r: data.normal, Icone: Truck }, { nome: "Entrega rápida", r: data.rapida, Icone: Zap }]
                .filter((x) => valida(x.r)).map(({ nome, r, Icone }) => (
                  <div key={nome} className="flex items-center gap-3 rounded-[12px] bg-[#FFF8F1] border border-[#F6D3B5] p-3">
                    <Icone className="w-6 h-6 flex-shrink-0 text-[#E8531F]" />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#5b5047]">{nome} · {dias(r)}</p>
                      <p className="text-[21px] font-extrabold leading-tight text-[#14100c]">{kz(r.price)}</p>
                    </div>
                  </div>
                ))}
            </div>
          ) : <p className="text-[13.5px] text-[#C2410C]">Ainda não temos preço para este município. Fala connosco antes de comprar.</p>)}
          {codigo && data && valida(data.normal) && <p className="mt-2 text-[12px] text-gray-500">Estimativa por loja, para 1 kg. O valor exacto aparece ao finalizar a compra.</p>}
        </div>
      </Caixa>

      <Titulo>Entrega grátis</Titulo>
      <Caixa className="flex flex-wrap items-center gap-3 !bg-[#F0FAF4] !border-[#CDEBD9]">
        <Gift className="w-8 h-8 text-[#158A4A]" />
        <p className="flex-1 min-w-[200px] text-[13.5px] leading-snug text-[#1f3d2c]">Alguns produtos têm entrega grátis para certas zonas. Vem escrito no cartão e na página do produto.</p>
        <Botao para="/categorias?gratis=1#todos">Ver esses produtos</Botao>
      </Caixa>

      <Titulo>Como chega até ti</Titulo>
      <Passos itens={[
        { Icone: CheckCircle2, titulo: "Pedido confirmado", texto: "O vendedor recebe o aviso e prepara o produto." },
        { Icone: Warehouse, titulo: "Despacho", texto: "O produto é embalado e entregue à transportadora parceira do Zangu." },
        { Icone: Package, titulo: "A caminho", texto: "O estado do pedido muda e recebes um aviso.", para: "/pedidos", accao: "Ver os meus pedidos" },
        { Icone: Phone, titulo: "Combinar a entrega", texto: "O estafeta liga-te. Confirma que o teu número está certo." },
        { Icone: PackageCheck, titulo: "Confirmar receção", texto: "Confirma no pedido que recebeste; depois podes avaliar." },
      ]} />

      <Titulo>Dúvidas sobre a entrega</Titulo>
      <Perguntas itens={[
        { p: "Quando começa a contar o prazo?", r: "Depois de o pagamento ser confirmado. Dias úteis não incluem sábados, domingos e feriados." },
        { p: "Comprei de duas lojas. Pago dois fretes?", r: "O frete é calculado por loja, porque cada uma envia do seu local. Vês o detalhe antes de confirmar." },
        { p: "O prazo passou e não recebi.", r: <>Abre <Link to="/reportar-problema?tipo=entrega" className="font-bold text-[#0053E2]">Reportar problema</Link> e diz o número do pedido.</> },
      ]} />
    </Pagina>
  );
};

export default EntregaFrete;
