import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { semMovimento } from "@/lib/movimento";
import { leve } from "@/lib/fotoLeve";

// As outras fotos dos produtos, para o cartão as ir mostrando à vez. Só se
// pedem as dos cartões que já estão na lista, e no máximo duas por produto.

const MAXIMO = 2;

const pequena = (url: string, mini: string | null) => {
  if (url.includes("cdn.shopify.com")) {
    const u = new URL(url);
    u.searchParams.set("width", "480");
    return u.href;
  }
  if (url.startsWith("https://imagedelivery.net/")) return leve(url, 420);
  if (mini && mini !== url) return mini;
  // Uma foto grande guardada no nosso lado gastava dados a mais.
  return url.includes(".supabase.co/") ? null : url;
};

export const useFotosExtra = (ids: string[]) => {
  const [fotos, setFotos] = useState<Record<string, string[]>>({});
  const pedidos = useRef(new Set<string>());
  const chave = ids.join(",");
  useEffect(() => {
    const faltam = chave.split(",").filter((id) => id && !pedidos.current.has(id)).slice(0, 60);
    if (!faltam.length) return;
    faltam.forEach((id) => pedidos.current.add(id));
    (supabase as any).from("product_media").select("product_id,url,thumb_url").in("product_id", faltam)
      .eq("type", "image").eq("is_cover", false).order("sort_order")
      .then(({ data, error }: any) => {
        if (error) { faltam.forEach((id) => pedidos.current.delete(id)); return; }
        const novas: Record<string, string[]> = {};
        for (const m of data || []) {
          const f = pequena(m.url, m.thumb_url);
          const lista = (novas[m.product_id] ||= []);
          if (f && lista.length < MAXIMO) lista.push(f);
        }
        setFotos((v) => ({ ...v, ...novas }));
      });
  }, [chave]);
  return fotos;
};

/** Foto do cartão. Com mais fotos, troca de uma para outra enquanto se vê. */
export const FotoViva = ({ src, extras, alt, className }: { src: string; extras?: string[]; alt: string; className: string }) => {
  const base = useRef<HTMLImageElement>(null);
  const [activa, setActiva] = useState<string | null>(null);
  const [carregadas, setCarregadas] = useState<string[]>([]);
  const chave = (extras || []).join("|");

  useEffect(() => {
    setActiva(null);
    setCarregadas([]);
    const el = base.current;
    // A capa é o lugar «null»; as outras são os endereços.
    const voltas: (string | null)[] = [null, ...(chave ? chave.split("|") : [])];
    if (!el || voltas.length < 2 || semMovimento() || (navigator as any).connection?.saveData) return;
    let espera: number | undefined;
    let visivel = false;
    let i = 0;
    const prontas: string[] = [];
    const passar = () => {
      if (!visivel || voltas.length < 2) return;
      const proxima = (i + 1) % voltas.length;
      const url = voltas[proxima];
      const ir = () => {
        if (!visivel) return;
        i = proxima;
        setActiva(url);
        espera = window.setTimeout(passar, 2800);
      };
      if (!url || prontas.includes(url)) { ir(); return; }
      // Só se mostra a foto seguinte depois de ter chegado toda.
      const img = new Image();
      img.onload = () => { prontas.push(url); setCarregadas([...prontas]); espera = window.setTimeout(ir, 60); };
      img.onerror = () => { voltas.splice(proxima, 1); i = 0; espera = window.setTimeout(passar, 2800); };
      img.src = url;
    };
    const vigia = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      window.clearTimeout(espera);
      // Cada cartão começa num momento diferente, para não mudarem todos juntos.
      if (visivel) espera = window.setTimeout(passar, 1200 + Math.random() * 2200);
    }, { threshold: 0.6 });
    vigia.observe(el);
    return () => { vigia.disconnect(); window.clearTimeout(espera); visivel = false; };
  }, [chave]);

  const aVista = activa && carregadas.includes(activa) ? activa : null;
  return (
    <>
      <img ref={base} src={src} alt={alt} loading="lazy" decoding="async" data-activa={aVista ? undefined : ""}
        className={`${className} ${aVista ? "opacity-0" : "opacity-100"}`} />
      {carregadas.map((url) => (
        <img key={url} src={url} alt="" aria-hidden decoding="async" data-activa={aVista === url ? "" : undefined}
          className={`absolute inset-0 ${className} ${aVista === url ? "opacity-100" : "opacity-0"}`} />
      ))}
      {carregadas.length > 0 && (
        <span aria-hidden className="absolute left-1.5 bottom-2 flex gap-1">
          {[null, ...(extras || [])].map((u, n) => <span key={n} className={`h-1 rounded-full transition-all ${u === aVista ? "w-3 bg-[#F97316]" : "w-1 bg-black/20"}`} />)}
        </span>
      )}
    </>
  );
};
