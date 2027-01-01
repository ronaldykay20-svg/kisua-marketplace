import { Building2 } from "lucide-react";
import { Diretorio } from "@/components/lojas/Diretorio";

const Empresas = () => (
  <Diretorio titulo="Empresas" resumo="Empresas registadas a vender no Zangu." Icone={Building2}
    filtro={(l) => l.tipo === "empresa"} vazio="Ainda não há empresas registadas" />
);

export default Empresas;
