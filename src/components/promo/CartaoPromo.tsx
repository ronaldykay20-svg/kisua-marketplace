import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import Coracao from "@/components/home/Coracao";
import { useComprar } from "@/components/home/Cartao";
import { FotoViva } from "@/components/home/fotos";
import { kz, type Oferta } from "@/components/home/dados";
import { desconto, poupanca, restam } from "./precos";
import { recorteDe } from "./recortes";
import { Fita, Peca } from "./pecas";
import type { Tema } from "./tema";

// Os cartões das ofertas. Há quatro feitios, para a página não ser toda igual:
// o normal, o grande de destaque, o pequeno e o deitado. Nenhum tem linhas nem
// fundo: a foto fica solta na página. A foto não se mexe.

type Props = { p: Oferta; tema: Tema; extras?: string[] };

const useAbrir = (p: Oferta) => {
  const navigate = useNavigate();
  const abrir = () => navigate(`/produto/${p.id}`);
  return {
    "data-produto": true,
    role: "link",
    tabIndex: 0,
    onClick: abrir,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) abrir(); },
  };
};

// O fundo branco das fotos desaparece ao multiplicar com a página.
const Imagem = ({ p, extras, className = "" }: { p: Oferta; extras?: string[]; className?: string }) => {
  const recorte = recorteDe(p);
  return (
    <FotoViva src={recorte || p.image_url || "/placeholder.svg"} extras={recorte ? undefined : extras} alt={p.title}
      className={`w-full h-full object-contain transition-opacity duration-700 ${recorte ? "drop-shadow-[0_8px_8px_rgba(60,10,10,0.18)]" : "mix-blend-multiply"} ${className}`} />
  );
};

const Carrinho = ({ p, className = "" }: { p: Oferta; className?: string }) => {
  const { comprar, ocupado, feito } = useComprar(p.id);
  return (
    <button type="button" aria-label={`Pôr ${p.title} no carrinho`} onClick={comprar} disabled={ocupado}
      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform disabled:opacity-70 ${className}`}>
      {feito
        ? <span className="w-7 h-7 rounded-full bg-[#158a4a] text-white flex items-center justify-center"><Check className="w-4 h-4" strokeWidth={3} /></span>
        : <Peca nome="carrinho" className="w-full h-full" />}
    </button>
  );
};

const Preco = ({ p, tema, grande }: { p: Oferta; tema: Tema; grande?: boolean }) => (
  <p className="flex flex-wrap items-baseline gap-x-1.5">
    <span className={`${grande ? "text-[25px] md:text-[32px]" : "text-[16.5px] md:text-[18px]"} font-black leading-tight whitespace-nowrap`} style={{ color: tema.forte }}>{kz(p.price)}</span>
    {poupanca(p) > 0 && <span className="text-[11px] text-neutral-500 line-through whitespace-nowrap">{kz(p.old_price!)}</span>}
  </p>
);

/** Uma só linha com o que mais importa saber desta oferta. */
const Facto = ({ p }: { p: Oferta }) => {
  const poucos = restam(p);
  if (poucos) return <p className="truncate text-[11px] font-extrabold text-[#b80d0d]">{poucos === 1 ? "Só resta 1" : `Só restam ${poucos}`}</p>;
  const nota = Number(p.rating) && p.total_reviews ? `★ ${Number(p.rating).toFixed(1)}` : "";
  const vendas = p.sales_count ? `${p.sales_count} vendido${p.sales_count > 1 ? "s" : ""}` : "";
  const texto = p.zonaGratis
    ? `Entrega grátis ${p.zonaGratis.charAt(0).toLowerCase()}${p.zonaGratis.slice(1)}`
    : [nota, vendas].filter(Boolean).join(" · ") || "Pague na entrega";
  return <p className={`truncate text-[11px] font-semibold ${p.zonaGratis ? "text-[#0f7a41]" : "text-neutral-500"}`}>{texto}</p>;
};

const CartaoPromo = ({ p, tema, extras }: Props) => {
  const abrir = useAbrir(p);
  const menos = desconto(p);
  return (
    <div {...abrir} className="w-full min-w-0 cursor-pointer flex flex-col">
      <div className="relative aspect-square">
        <Imagem p={p} extras={extras} className="p-1" />
        {menos > 0 && <Fita menos={menos} className="absolute left-0 top-0" />}
        <Coracao id={p.id} titulo={p.title} creme className="top-0 right-0" />
        <Carrinho p={p} className="absolute bottom-0 right-0" />
      </div>
      <div className="pt-1">
        <Preco p={p} tema={tema} />
        <h3 className="truncate text-[12.5px] font-medium text-[#1f1a16]">{p.title}</h3>
        <Facto p={p} />
      </div>
    </div>
  );
};

/** O grande: a foto de um lado e o desconto em letras grandes do outro. */
export const CartaoGrande = ({ p, tema, extras, virado }: Props & { virado?: boolean }) => {
  const abrir = useAbrir(p);
  const { comprar, ocupado, feito } = useComprar(p.id);
  const menos = desconto(p);
  const poupa = poupanca(p);
  return (
    <div {...abrir} className={`col-span-2 md:row-span-2 min-w-0 cursor-pointer flex items-center gap-3 md:flex-col md:justify-center py-2 ${virado ? "flex-row-reverse" : ""}`}>
      <div className="relative w-[46%] md:w-full aspect-square md:aspect-auto md:flex-1 md:min-h-0">
        <span aria-hidden className="absolute inset-[4%] rounded-full" style={{ background: `radial-gradient(closest-side, ${tema.borda}, transparent)` }} />
        <div className="absolute inset-0"><Imagem p={p} extras={extras} /></div>
        <Coracao id={p.id} titulo={p.title} creme className="top-0 right-0" />
      </div>
      <div className="flex-1 min-w-0 md:flex-none md:w-full">
        {menos > 0 && <p className="text-[46px] md:text-[60px] font-black leading-[0.9]" style={{ color: tema.forte, fontFamily: "'Space Grotesk', sans-serif" }}>-{menos}%</p>}
        <h3 className="mt-1 line-clamp-2 text-[14px] md:text-[17px] font-bold leading-snug text-[#1f1a16]">{p.title}</h3>
        <Preco p={p} tema={tema} grande />
        {poupa > 0 && <p className="text-[12px] font-extrabold" style={{ color: tema.escuro }}>Poupas {kz(poupa)}</p>}
        <button type="button" onClick={comprar} disabled={ocupado} className="mt-1.5 h-9 px-4 rounded-[8px] text-[12.5px] font-extrabold text-white active:scale-95 transition-transform disabled:opacity-70" style={{ background: tema.barra }}>
          {feito ? "No carrinho · mais um" : "Pôr no carrinho"}
        </button>
      </div>
    </div>
  );
};

/** O pequeno: três ou mais lado a lado, só a foto e o preço. */
export const CartaoMini = ({ p, tema, lugar, className = "" }: Props & { lugar?: number; className?: string }) => {
  const abrir = useAbrir(p);
  const menos = desconto(p);
  return (
    <div {...abrir} className={`min-w-0 cursor-pointer ${className}`}>
      <div className="relative aspect-square">
        <Imagem p={p} className="p-1" />
        {menos > 0 && <span className="absolute left-0 top-0 rounded-[6px] px-1.5 py-0.5 text-[11px] font-black leading-tight text-white" style={{ background: tema.barra }}>-{menos}%</span>}
        {lugar != null && (
          <span aria-label={`${lugar}.º mais levado`} className="absolute left-0 bottom-0 text-[30px] font-black leading-none [text-shadow:0_0_6px_#fff,0_0_3px_#fff]" style={{ color: tema.escuro, fontFamily: "'Space Grotesk', sans-serif" }}>{lugar}</span>
        )}
        <Carrinho p={p} className="absolute bottom-0 right-0 !w-7 !h-7" />
      </div>
      <p className="mt-0.5 truncate text-[14.5px] font-black leading-tight" style={{ color: tema.forte }}>{kz(p.price)}</p>
      <h3 className="truncate text-[11.5px] text-[#1f1a16]">{p.title}</h3>
    </div>
  );
};

/** O deitado: foto à esquerda, o resto à direita. */
export const CartaoLinha = ({ p, tema, extras, className = "" }: Props & { className?: string }) => {
  const abrir = useAbrir(p);
  const menos = desconto(p);
  return (
    <div {...abrir} className={`min-w-0 cursor-pointer flex items-center gap-2.5 ${className}`}>
      <div className="relative w-[92px] h-[92px] shrink-0"><Imagem p={p} extras={extras} /></div>
      <div className="flex-1 min-w-0">
        <h3 className="truncate text-[13px] font-semibold text-[#1f1a16]">{p.title}</h3>
        <Preco p={p} tema={tema} />
        <div className="flex items-center gap-1.5 min-w-0">
          {menos > 0 && <span className="shrink-0 rounded-[5px] px-1.5 text-[11px] font-black text-white" style={{ background: tema.barra }}>-{menos}%</span>}
          <Facto p={p} />
        </div>
      </div>
      <Carrinho p={p} />
    </div>
  );
};

export default CartaoPromo;
