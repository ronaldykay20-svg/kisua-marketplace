import Retocar from "@/components/admin/palco/Retocar";

// TEMPORÁRIO: para experimentar o «tocar no produto» sem conta. Apagar a seguir.
const TesteReconhecer = () => (
  <Retocar
    produto={{ id: "77936bcb-86e2-420a-8b1f-31b66ffec79c", title: "Pasta azul (ensaio)", foto: "https://cdn.shopify.com/s/files/1/0740/3733/0242/files/ShopifyNewsPastaAzul02.png?v=1692615034&width=480" }}
    onGuardar={async () => {}}
    onFechar={() => {}}
  />
);

export default TesteReconhecer;
