import Feed from "@/components/home/Feed";
import { useVitrine } from "@/components/home/dados";

// A lista sem fim no fundo da página inicial, com os mesmos cartões do resto.
const FeedInicial = () => {
  const { data } = useVitrine();
  if (!data) return null;
  return (
    <div className="pdp-body px-3 md:px-0 mt-6 md:mt-10">
      <Feed products={data.products} cats={data.cats} lojas={data.todas} />
    </div>
  );
};

export default FeedInicial;
