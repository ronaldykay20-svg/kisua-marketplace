import type { Oferta } from "@/components/home/dados";
import CartaoPromo, { CartaoGrande, CartaoLinha, CartaoMini } from "./CartaoPromo";
import type { Tema } from "./tema";

// As ofertas em blocos que se alternam: um grande com oito normais, depois seis
// pequenos, depois quatro deitados. Cada bloco só entra inteiro, para não
// ficarem buracos; o que sobra no fim vai deitado e estica até ao lado.

const BLOCOS = [
  { tipo: "grande", n: 9 },
  { tipo: "pequenos", n: 6 },
  { tipo: "deitados", n: 4 },
] as const;

/** Quantas ofertas cabem numa volta completa. */
export const VOLTA_MOSAICO = BLOCOS.reduce((s, b) => s + b.n, 0);

const Mosaico = ({ lista, tema, extras }: { lista: Oferta[]; tema: Tema; extras: Record<string, string[]> }) => {
  const partes: React.ReactNode[] = [];
  let i = 0;
  for (let b = 0; i < lista.length; b++) {
    const { tipo, n } = BLOCOS[b % BLOCOS.length];
    const parte = lista.slice(i, i + n);
    if (parte.length < n) {
      partes.push(
        <div key="resto" className="flex flex-wrap gap-x-4 gap-y-2">
          {lista.slice(i).map((p) => <CartaoLinha key={p.id} p={p} tema={tema} extras={extras[p.id]} className="grow basis-[290px]" />)}
        </div>,
      );
      break;
    }
    i += n;
    if (tipo === "grande") {
      const virado = Math.floor(b / BLOCOS.length) % 2 === 1;
      partes.push(
        <div key={b} className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-x-3 gap-y-4">
          <CartaoGrande p={parte[0]} tema={tema} extras={extras[parte[0].id]} virado={virado} />
          {parte.slice(1).map((p) => <CartaoPromo key={p.id} p={p} tema={tema} extras={extras[p.id]} />)}
        </div>,
      );
    } else if (tipo === "pequenos") {
      partes.push(
        <div key={b} className="grid grid-cols-3 md:grid-cols-6 gap-x-2.5 gap-y-3">
          {parte.map((p) => <CartaoMini key={p.id} p={p} tema={tema} />)}
        </div>,
      );
    } else {
      partes.push(
        <div key={b} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-2">
          {parte.map((p) => <CartaoLinha key={p.id} p={p} tema={tema} extras={extras[p.id]} />)}
        </div>,
      );
    }
  }
  return <div className="space-y-6">{partes}</div>;
};

export default Mosaico;
