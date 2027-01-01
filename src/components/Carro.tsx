// Os carrinhos do Zangu, tirados da folha de ícones do Ronaldo.
// Os que aparecem nos botões vão dentro do próprio código: não há pedido à
// parte que possa falhar e deixar um «?» no lugar do carrinho.
import activo from "@/assets/icones-carrinho/activo.webp?inline";
import carrinho from "@/assets/icones-carrinho/carrinho.webp?inline";
import juntar from "@/assets/icones-carrinho/juntar.webp?inline";
import junto from "@/assets/icones-carrinho/junto.webp?inline";
import cheio from "@/assets/icones-carrinho/cheio.webp";
import vazio from "@/assets/icones-carrinho/vazio.webp";

export const ICONES = { carrinho, juntar, junto, activo, vazio, cheio };
export type TipoCarro = keyof typeof ICONES;

const Carro = ({ tipo = "carrinho", className = "h-6" }: { tipo?: TipoCarro; className?: string }) => (
  <img src={ICONES[tipo]} alt="" aria-hidden draggable={false} className={`w-auto max-w-none select-none pointer-events-none ${className}`} />
);

export default Carro;
