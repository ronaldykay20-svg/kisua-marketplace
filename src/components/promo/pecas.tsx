// As peças desenhadas para a página de ofertas (public/promo).

export const Peca = ({ nome, className = "", alt = "" }: { nome: string; className?: string; alt?: string }) => (
  <img src={`/promo/${nome}.webp`} alt={alt} aria-hidden={alt ? undefined : true} draggable={false} decoding="async" className={`select-none object-contain ${className}`} />
);

/** A fita vermelha com o desconto verdadeiro do produto. */
export const Fita = ({ menos, className = "" }: { menos: number; className?: string }) => (
  <span className={`zg-brilho inline-block w-[50px] ${className}`}>
    <span className="relative block">
      <Peca nome="fita" className="block w-full" />
      <span className="absolute left-[12%] right-[14%] top-0 h-[84%] flex items-center justify-center text-white text-[11.5px] font-black leading-none [text-shadow:0_1px_2px_rgba(60,0,0,0.45)]">-{menos}%</span>
    </span>
  </span>
);
