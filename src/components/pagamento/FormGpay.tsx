import { useState } from "react";
import { Banknote, Loader2, Smartphone } from "lucide-react";
import { kz } from "@/components/home/dados";

type Props = {
  telefone: string; mudarTelefone: (v: string) => void; valor: number;
  aEnviar: boolean; erro?: string; pagar: (metodo: "multicaixa" | "reference") => void;
};

const OPCOES = [
  { id: "multicaixa", nome: "Multicaixa Express", Icone: Smartphone },
  { id: "reference", nome: "Referência", Icone: Banknote },
] as const;

// Escolher o método e o telemóvel. Só cobra depois de tocar no botão.
const FormGpay = ({ telefone, mudarTelefone, valor, aEnviar, erro, pagar }: Props) => {
  const [metodo, setMetodo] = useState<"multicaixa" | "reference">("multicaixa");
  const pronto = /^9\d{8}$/.test(telefone) && valor >= 1;

  return (
    <form onSubmit={(e) => { e.preventDefault(); pagar(metodo); }} className="space-y-3 rounded-[6px] border border-[#EFE7DC] bg-white p-3.5">
      <div className="grid grid-cols-2 gap-2">
        {OPCOES.map(({ id, nome, Icone }) => (
          <button key={id} type="button" onClick={() => setMetodo(id)} aria-pressed={metodo === id}
            className={`h-16 rounded-[6px] border flex flex-col items-center justify-center gap-1 text-[12.5px] font-extrabold text-[#2B1A10] ${metodo === id ? "border-[#F97316] bg-[#FFF8F1]" : "border-[#EFE7DC]"}`}>
            <Icone className="w-5 h-5 text-[#E8531F]" /> {nome}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="block mb-1 text-[13px] font-extrabold text-[#2B1A10]">Telemóvel</span>
        <input value={telefone} onChange={(e) => mudarTelefone(e.target.value.replace(/\D/g, "").slice(0, 9))} inputMode="numeric" placeholder="9XXXXXXXX"
          className="w-full h-11 px-3 rounded-[4px] border border-[#E5DACB] bg-white text-[16px] text-[#14100c]" />
      </label>
      <p className="rounded-[4px] bg-[#FFF4E0] p-2.5 text-[12.5px] font-bold text-[#8a4b00]">Atenção: a G-Pay não tem modo de teste. Este pagamento é a sério.</p>
      <button type="submit" disabled={!pronto || aEnviar}
        className="w-full h-11 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold flex items-center justify-center gap-2 disabled:opacity-50">
        {aEnviar && <Loader2 className="w-4 h-4 animate-spin" />} {aEnviar ? "A pedir…" : `Pagar ${kz(valor || 0)}`}
      </button>
      {erro && <p className="text-[13px] font-bold text-[#A5121F]">{erro}</p>}
    </form>
  );
};

export default FormGpay;
