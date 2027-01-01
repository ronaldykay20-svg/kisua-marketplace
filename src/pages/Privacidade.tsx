import { Lock } from "lucide-react";
import Documento from "@/components/info/Documento";

const secoes = [
  {
    titulo: "1. Dados que recolhemos",
    texto: "Recolhemos dados que o utilizador fornece directamente (nome, email, telefone, morada de entrega) e dados gerados pelo uso da plataforma (histórico de compras, produtos visualizados, preferências de pesquisa).",
  },
  {
    titulo: "2. Como usamos os seus dados",
    texto: "Os seus dados são utilizados para processar encomendas, personalizar a experiência de compra, enviar notificações sobre pedidos, melhorar os nossos serviços e, com o seu consentimento, enviar comunicações de marketing.",
  },
  {
    titulo: "3. Partilha de dados",
    texto: "Partilhamos os seus dados apenas com vendedores (para cumprir a encomenda), transportadoras (para a entrega) e processadores de pagamento. Nunca vendemos os seus dados a terceiros para fins publicitários.",
  },
  {
    titulo: "4. Segurança",
    texto: "Utilizamos encriptação SSL em todas as comunicações e armazenamos os dados em servidores seguros. O acesso aos dados é restrito apenas aos colaboradores que necessitam deles para prestar o serviço.",
  },
  {
    titulo: "5. Cookies",
    texto: "Guardamos no seu aparelho o necessário para a sessão, o carrinho e os endereços. Só com a sua autorização lembramos o que viu, contamos visitas e abrimos ofertas. Pode ver a lista completa e mudar a escolha quando quiser na Política de cookies (ligação Cookies, no fim das páginas).",
  },
  {
    titulo: "6. Os seus direitos",
    texto: "Tem direito a aceder, corrigir ou eliminar os seus dados pessoais a qualquer momento. Para exercer estes direitos, contacte-nos através da página de suporte. Tratamos os pedidos o mais rapidamente possível, em geral dentro de 15 dias úteis.",
  },
  {
    titulo: "7. Retenção de dados",
    texto: "Conservamos os seus dados enquanto a conta estiver activa ou pelo período necessário para cumprir obrigações legais. Após o encerramento da conta, trabalhamos para eliminar os dados pessoais associados num prazo razoável; se precisar de confirmação da eliminação dos seus dados, pode solicitá-la através da nossa página de suporte.",
  },
  {
    titulo: "8. Menores de idade",
    texto: "O ZANGU não é destinado a menores de 18 anos. Não recolhemos intencionalmente dados de menores. Se detectarmos uma conta de menor, iremos encerrá-la imediatamente.",
  },
  {
    titulo: "9. Alterações à política",
    texto: "Esta política pode ser actualizada. Notificaremos os utilizadores por email ou notificação na plataforma em caso de alterações significativas. A data da última actualização está sempre indicada no topo.",
  },
  {
    titulo: "10. Contacto",
    texto: "Para questões relacionadas com privacidade ou para exercer os seus direitos, utilize a nossa página de suporte ou envie um email para suporte@zangu.com.",
  },
];

const Privacidade = () => (
  <Documento titulo="Política de Privacidade" resumo="Última actualização: Junho de 2026. O que recolhemos, para quê e os teus direitos." Icone={Lock}
    secoes={secoes} outro={{ para: "/termos-uso", nome: "Termos de uso" }} />
);

export default Privacidade;
