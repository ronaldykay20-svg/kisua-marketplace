import { useEffect, useRef, useState } from "react";

// Só monta uma secção quando ela está quase a aparecer no ecrã: menos
// trabalho para o telemóvel ao abrir a página. Depois de montada fica, para
// o "voltar atrás" cair no mesmo sítio.
const montadas = new Set<string>();

const QuandoPerto = ({ id, altura, children }: { id: string; altura: number; children: React.ReactNode }) => {
  const [ver, setVer] = useState(() => montadas.has(id) || typeof IntersectionObserver === "undefined");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ver || !ref.current) return;
    const o = new IntersectionObserver((e) => {
      if (e[0].isIntersecting) { montadas.add(id); setVer(true); }
    }, { rootMargin: "700px 0px" });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [ver, id]);
  return ver ? <>{children}</> : <div ref={ref} aria-hidden style={{ height: altura }} />;
};

export default QuandoPerto;
