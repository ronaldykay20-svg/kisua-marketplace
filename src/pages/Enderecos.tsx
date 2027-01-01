import { useMemo, useState } from "react";
import { Briefcase, Home, Loader2, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFreight } from "@/hooks/useFreight";
import { useEnderecos, type Endereco } from "@/lib/enderecos";
import { soNumero } from "@/lib/telefone";
import { Conta, Esqueleto, Vazio } from "@/components/conta/Conta";

const TIPOS = [{ id: "Casa", Icone: Home }, { id: "Trabalho", Icone: Briefcase }, { id: "Outro", Icone: MapPin }];
const VAZIO = { id: "", label: "Casa", name: "", phone: "", province_id: "", municipality_code: "", street: "" };
const campo = "w-full h-12 px-3 rounded-[6px] border border-[#E5DACB] bg-white text-[16px] md:text-[14px] text-[#2B1A10] focus:outline-none focus:border-[#F97316] disabled:opacity-50";

const Enderecos = () => {
  const { lista, carregar, guardar, apagar, tornarPrincipal } = useEnderecos();
  const { provinces, getMunicipalitiesByProvince } = useFreight();
  const [form, setForm] = useState<typeof VAZIO | null>(null);
  const [aApagar, setAApagar] = useState("");
  const municipios = useMemo(() => (form?.province_id ? getMunicipalitiesByProvince(form.province_id) : []), [form?.province_id, getMunicipalitiesByProvince]);

  const editar = (e: Endereco) => {
    setForm({ id: e.id, label: e.label, name: e.name, phone: e.phone, province_id: e.province_id || "", municipality_code: e.municipality_code || "", street: e.street });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const enviar = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!form) return;
    if (form.name.trim().length < 3) return void toast.error("Escreve o nome de quem recebe.");
    if (soNumero(form.phone).length !== 9) return void toast.error("O telemóvel tem 9 algarismos.");
    if (!form.province_id || !form.municipality_code) return void toast.error("Escolhe a província e o município.");
    if (form.street.trim().length < 5) return void toast.error("Escreve a rua, o bairro ou um ponto de referência.");
    const provincia = provinces.find((p) => String(p.id) === form.province_id);
    const municipio: any = municipios.find((m: any) => m.code === form.municipality_code);
    guardar.mutate({
      id: form.id || undefined, label: form.label, name: form.name.trim(), phone: soNumero(form.phone),
      province_id: form.province_id, province_name: provincia?.name || "", municipality_code: form.municipality_code,
      municipality_name: municipio?.name || "", street: form.street.trim(),
    }, {
      onSuccess: () => { setForm(null); toast.success("Endereço guardado."); },
      onError: () => toast.error("Não deu para guardar. Tenta de novo."),
    });
  };

  return (
    <Conta titulo="Endereços" subtitulo="Escolhes um destes ao finalizar a compra." convite={{ Icone: MapPin, texto: "Entra para guardares os teus endereços." }}
      accao={!form && lista.length > 0 ? (
        <button onClick={() => setForm({ ...VAZIO })} className="h-10 px-4 rounded-full bg-[#F97316] text-white text-[13px] font-extrabold flex items-center gap-1"><Plus className="w-4 h-4" /> Novo</button>
      ) : undefined}>

      {form && (
        <form onSubmit={enviar} noValidate className="mb-3 rounded-[6px] border border-[#F6D3B5] bg-[#FFF8F1] p-3.5 space-y-2.5">
          <p className="text-[15px] font-extrabold text-[#2B1A10]">{form.id ? "Editar endereço" : "Novo endereço"}</p>
          <div className="grid grid-cols-3 gap-2">
            {TIPOS.map(({ id, Icone }) => (
              <button type="button" key={id} aria-pressed={form.label === id} onClick={() => setForm({ ...form, label: id })}
                className={`h-11 rounded-[6px] border text-[13px] font-bold flex items-center justify-center gap-1.5 ${form.label === id ? "bg-[#2B1A10] border-[#2B1A10] text-white" : "bg-white border-[#E5DACB] text-[#3D1C08]"}`}>
                <Icone className="w-4 h-4" /> {id}
              </button>
            ))}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input className={campo} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nome de quem recebe" aria-label="Nome de quem recebe" autoComplete="name" />
            <input className={campo} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Telemóvel (923 000 000)" aria-label="Telemóvel" inputMode="tel" autoComplete="tel" />
            <select className={campo} aria-label="Província" value={form.province_id} onChange={(e) => setForm({ ...form, province_id: e.target.value, municipality_code: "" })}>
              <option value="">Província</option>
              {provinces.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </select>
            <select className={campo} aria-label="Município" value={form.municipality_code} disabled={!form.province_id} onChange={(e) => setForm({ ...form, municipality_code: e.target.value })}>
              <option value="">Município</option>
              {municipios.map((m: any) => <option key={m.id} value={m.code}>{m.name}</option>)}
            </select>
          </div>
          <input className={campo} value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} placeholder="Bairro, rua, casa ou ponto de referência" aria-label="Morada" autoComplete="street-address" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setForm(null)} className="h-11 rounded-full border border-[#E5DACB] bg-white text-[14px] font-extrabold text-[#3D1C08]">Cancelar</button>
            <button type="submit" disabled={guardar.isPending} className="h-11 rounded-full bg-[#F97316] text-white text-[14px] font-extrabold flex items-center justify-center gap-2">
              {guardar.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
            </button>
          </div>
        </form>
      )}

      {carregar ? <Esqueleto linhas={2} /> : !lista.length ? (!form && (
        <Vazio Icone={MapPin} titulo="Nenhum endereço guardado" texto="Guarda um e não voltas a escrevê-lo a cada compra.">
          <button onClick={() => setForm({ ...VAZIO })} className="h-11 px-6 rounded-[4px] bg-[#F97316] text-white text-[14px] font-extrabold">Adicionar endereço</button>
        </Vazio>
      )) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {lista.map((e) => {
            const Icone = TIPOS.find((t) => t.id === e.label)?.Icone || MapPin;
            return (
              <article key={e.id} className={`rounded-[6px] border bg-white p-3.5 ${e.is_default ? "border-[#F97316]" : "border-[#EFE7DC]"}`}>
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-[#FFF1E6] flex items-center justify-center text-[#E8531F]"><Icone className="w-[18px] h-[18px]" /></span>
                  <p className="text-[14px] font-extrabold text-[#2B1A10]">{e.label}</p>
                  {e.is_default && <span className="px-2 py-0.5 rounded-[4px] bg-[#E2F4E9] text-[#0F5C34] text-[11px] font-extrabold">Principal</span>}
                </div>
                <p className="mt-2 text-[14px] font-bold text-[#2B1A10]">{e.name} · {e.phone}</p>
                <p className="text-[13px] text-[#5b5047]">{[e.street, e.municipality_name, e.province_name].filter(Boolean).join(", ")}</p>
                {aApagar === e.id ? (
                  <div className="mt-2.5 flex items-center gap-2 text-[13px]">
                    <span className="flex-1 font-bold text-[#A5121F]">Apagar este endereço?</span>
                    <button onClick={() => setAApagar("")} className="h-9 px-3.5 rounded-[4px] border border-[#E5DACB] font-extrabold text-[#3D1C08]">Não</button>
                    <button onClick={() => apagar.mutate(e.id, { onSuccess: () => { setAApagar(""); toast.success("Endereço apagado."); }, onError: () => toast.error("Não deu para apagar.") })} className="h-9 px-3.5 rounded-[4px] bg-[#C81E2C] text-white font-extrabold">Sim</button>
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-center gap-2">
                    {!e.is_default && (
                      <button onClick={() => tornarPrincipal.mutate(e.id, { onError: () => toast.error("Não deu para mudar.") })} className="h-9 px-3 rounded-full border border-[#E5DACB] text-[12.5px] font-extrabold text-[#3D1C08] flex items-center gap-1"><Star className="w-3.5 h-3.5" /> Principal</button>
                    )}
                    <button onClick={() => editar(e)} className="ml-auto h-9 px-3 rounded-full text-[12.5px] font-extrabold text-[#0053E2] flex items-center gap-1"><Pencil className="w-3.5 h-3.5" /> Editar</button>
                    <button onClick={() => setAApagar(e.id)} aria-label="Apagar" className="w-9 h-9 rounded-full flex items-center justify-center text-[#A5121F]"><Trash2 className="w-4 h-4" /></button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </Conta>
  );
};

export default Enderecos;
