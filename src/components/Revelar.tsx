import type { ReactNode } from "react";
import { useRevelar } from "@/lib/movimento";

// Um bloco que entra a subir quando chega ao ecrã
const Revelar = ({ children, className }: { children: ReactNode; className?: string }) => {
  const ref = useRevelar<HTMLDivElement>();
  return <div ref={ref} className={className}>{children}</div>;
};

export default Revelar;
