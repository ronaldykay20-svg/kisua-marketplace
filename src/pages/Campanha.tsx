import { Navigate, useParams } from "react-router-dom";
import { Montra } from "@/pages/Promocoes";

// Campanhas com endereço próprio. Um endereço desconhecido leva às promoções.
const Campanha = () => {
  const { slug } = useParams();
  if (slug === "frete-gratis" || slug === "ofertas-relampago") return <Montra key={slug} modo={slug} />;
  return <Navigate to="/promocoes" replace />;
};

export default Campanha;
