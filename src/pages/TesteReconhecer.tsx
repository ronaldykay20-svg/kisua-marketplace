import { useEffect, useRef, useState } from "react";
import { compor, lerFoto } from "@/lib/recorte";
import { reconhecer } from "@/lib/reconhecer";

// TEMPORÁRIO: experimenta o reconhecedor sem conta. Apagar a seguir.
// ?u=<foto>&p=x,y,1;x,y,0
const PASTA = "https://cdn.shopify.com/s/files/1/0740/3733/0242/files/ShopifyNewsPastaAzul02.png?v=1692615034&width=480";

const TesteReconhecer = () => {
  const tela = useRef<HTMLCanvasElement>(null);
  const [info, setInfo] = useState("a trabalhar");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const toques = (q.get("p") || "0.5,0.64,1").split(";").map((t) => {
      const [x, y, s] = t.split(",").map(Number);
      return { x, y, produto: s !== 0 };
    });
    (async () => {
      try {
        const foto = await lerFoto(await (await fetch(q.get("u") || PASTA)).blob());
        const t0 = performance.now();
        const alfa = await reconhecer(foto, toques);
        const t1 = performance.now();
        const c = tela.current!;
        c.width = foto.width; c.height = foto.height;
        c.getContext("2d")!.putImageData(compor(foto, alfa), 0, 0);
        const t2 = performance.now();
        await reconhecer(foto, toques);
        setInfo(`pronto: ${foto.width}x${foto.height}, primeiro ${Math.round(t1 - t0)} ms, seguinte ${Math.round(performance.now() - t2)} ms`);
      } catch (e: any) {
        setInfo("erro: " + (e?.message || String(e)));
      }
    })();
  }, []);
  return (
    <div style={{ background: "#b30a22", padding: 8 }}>
      <p style={{ color: "#fff", fontSize: 14 }}>{info}</p>
      <canvas ref={tela} style={{ height: 520, maxWidth: "100%", objectFit: "contain", display: "block", margin: "0 auto" }} />
    </div>
  );
};

export default TesteReconhecer;
