import { CATEGORIAS, type Categoria, type Escolhas } from "@/lib/consentimento";

// As quatro categorias com o seu interruptor. Usado no aviso e na página de cookies.
const Interruptores = ({ valor, mudar }: { valor: Escolhas; mudar: (id: Categoria, sim: boolean) => void }) => (
  <ul className="divide-y divide-[#F0E8DD]">
    {CATEGORIAS.map((c) => {
      const fixo = c.id === "necessary";
      const ligado = valor[c.id];
      return (
        <li key={c.id} className="flex items-start gap-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-extrabold text-[#2B1A10]">{c.nome}</p>
            <p className="text-[12px] leading-snug text-[#6b5f55]">{c.texto}</p>
          </div>
          {fixo ? (
            <span className="flex-shrink-0 mt-0.5 text-[11.5px] font-extrabold text-[#158A4A]">Sempre ligado</span>
          ) : (
            <button type="button" role="switch" aria-checked={ligado} aria-label={c.nome} onClick={() => mudar(c.id as Categoria, !ligado)}
              className="relative flex-shrink-0 mt-0.5 w-11 h-[26px] rounded-full transition-colors" style={{ background: ligado ? "#F97316" : "#D9CFC3" }}>
              <span className="absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-white shadow transition-transform" style={{ transform: ligado ? "translateX(18px)" : "none" }} />
            </button>
          )}
        </li>
      );
    })}
  </ul>
);

export default Interruptores;
