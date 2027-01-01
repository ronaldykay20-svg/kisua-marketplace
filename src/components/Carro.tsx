// Os carrinhos do Zangu, tirados da folha de ícones do Ronaldo.
export type TipoCarro = "carrinho" | "juntar" | "junto" | "activo" | "vazio" | "cheio";

const Carro = ({ tipo = "carrinho", className = "h-6" }: { tipo?: TipoCarro; className?: string }) => (
  <img src={`/icones-carrinho/${tipo}.webp`} alt="" aria-hidden draggable={false} className={`w-auto max-w-none select-none pointer-events-none ${className}`} />
);

export default Carro;
