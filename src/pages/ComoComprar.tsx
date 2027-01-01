import { CreditCard, MapPin, PackageCheck, Search, ShieldCheck, ShoppingBag, ShoppingCart } from "lucide-react";
import { Botao, Pagina, Passos, Perguntas, Titulo, type Passo } from "@/components/info/Kit";

const PASSOS: Passo[] = [
  { Icone: Search, titulo: "Procura o produto", texto: "Pesquisa pelo nome, por foto ou navega pelas categorias.", para: "/categorias", accao: "Ver categorias" },
  { Icone: ShieldCheck, titulo: "Confere o vendedor", texto: "Vê a nota, os comentários e o selo de loja verificada.", para: "/lojas-verificadas", accao: "Ver lojas verificadas" },
  { Icone: ShoppingCart, titulo: "Põe no carrinho", texto: "Escolhe quantidade, cor e tamanho. Podes juntar de várias lojas.", para: "/carrinho", accao: "Abrir o carrinho" },
  { Icone: MapPin, titulo: "Diz onde entregar", texto: "Escolhe província e município. O frete aparece logo, antes de pagares.", para: "/entrega-frete", accao: "Calcular o frete" },
  { Icone: CreditCard, titulo: "Escolhe como pagar", texto: "Transferência bancária ou dinheiro na entrega, quando o vendedor permite.", para: "/formas-pagamento", accao: "Ver pagamentos" },
  { Icone: PackageCheck, titulo: "Acompanha e confirma", texto: "Segue o pedido e confirma quando o receberes.", para: "/pedidos", accao: "Os meus pedidos" },
];

const ComoComprar = () => (
  <Pagina titulo="Como comprar" resumo="Seis passos, do produto à tua porta. Toca em qualquer um para ires lá." Icone={ShoppingBag}>
    <Titulo>Passo a passo</Titulo>
    <Passos itens={PASSOS} />
    <div className="mt-4 flex flex-wrap gap-2">
      <Botao para="/categorias">Começar a comprar</Botao>
      <Botao para="/promocoes" claro>Ver promoções</Botao>
    </div>

    <Titulo>Antes de comprar</Titulo>
    <Perguntas itens={[
      { p: "Preciso de conta?", r: "Sim, para pores no carrinho e acompanhares o pedido. Crias com email, Google ou número de telemóvel." },
      { p: "Posso comprar de várias lojas de uma vez?", r: "Sim. O frete é calculado para cada loja e aparece no total antes de confirmares." },
      { p: "E se não servir ou vier com defeito?", r: "Tens 3 dias depois de receber para pedir a troca, se houver defeito ou for diferente do que pediste." },
    ]} />
  </Pagina>
);

export default ComoComprar;
