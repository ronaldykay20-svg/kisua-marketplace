import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { Diretorio } from "@/components/lojas/Diretorio";

const Vendedores = () => (
  <Diretorio titulo="Vendedores" resumo="Quem vende no Zangu. Segue as lojas de que gostas." Icone={Users}
    filtro={(l) => l.tipo === "vendedor"} vazio="Ainda não há vendedores"
    rodape={
      <Link to="/criar-loja" className="mt-4 block rounded-[14px] bg-[#2B1A10] text-white p-4 text-center">
        <span className="block text-[16px] font-extrabold">Queres vender aqui?</span>
        <span className="block text-[12.5px] text-[#d9bfa5]">Abre a tua loja; publicar é grátis.</span>
      </Link>
    } />
);

export default Vendedores;
