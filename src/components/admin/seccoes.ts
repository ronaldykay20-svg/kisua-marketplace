import { IMPORTA_LIGADO } from "@/components/importa/ligado";
import { BookOpen,
  LayoutDashboard, ShoppingBag, Banknote, Ticket, Gavel, Wallet, FolderTree, FileSpreadsheet, Building2,
  UsersRound, Crown, Store, UserCheck, Truck, Gift, PackageCheck, ImageIcon, Megaphone, PartyPopper,
  CheckCircle, TrendingUp, MousePointerClick, Settings, FlaskConical, ListOrdered, Globe, ShoppingCart, Plane, type LucideIcon,
} from "lucide-react";

export interface Seccao {
  key: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  /** Página própria, fora do painel. Só o admin a vê. */
  rota?: string;
}

export interface Grupo {
  nome: string;
  seccoes: Seccao[];
}

export const GRUPOS: Grupo[] = [
  {
    nome: "Vendas",
    seccoes: [
      { key: "encomendas", label: "Encomendas", desc: "Acompanha cada pedido e muda o estado.", icon: ShoppingBag },
      { key: "compras", label: "Compras a fazer", desc: "O que vendeste e tens de ir comprar noutra loja.", icon: ShoppingCart },
      ...(IMPORTA_LIGADO ? [{ key: "importa", label: "Importa Connosco", desc: "Pedidos de fora: confirmar, taxas e câmbio.", icon: Plane }] : []),
      { key: "todas_encomendas", label: "Todos os detalhes", desc: "Encomendas com fornecedores e custos.", icon: ListOrdered, rota: "/admin/encomendas" },
      { key: "pagamentos", label: "Pagamentos", desc: "Confirma ou recusa os comprovativos.", icon: Banknote },
      { key: "contas", label: "Contas de pagamento", desc: "IBAN e Multicaixa que o cliente vê.", icon: Wallet, rota: "/admin/contas-pagamento" },
      { key: "cupons", label: "Cupões", desc: "Descontos da plataforma.", icon: Ticket },
      { key: "leiloes", label: "Leilões", desc: "Lances, comprovativos e formas de pagar.", icon: Gavel },
    ],
  },
  {
    nome: "Catálogo",
    seccoes: [
      { key: "categorias", label: "Categorias", desc: "Departamentos, subcategorias e imagens.", icon: FolderTree },
      { key: "importar_produtos", label: "Importar produtos", desc: "Carrega muitos produtos de uma vez.", icon: FileSpreadsheet },
      { key: "importar_lojas", label: "Importar lojas", desc: "Traz os produtos de outro site com a tua margem.", icon: Globe },
      { key: "fornecedores", label: "Fornecedores", desc: "Fornecedores e afiliados à espera de resposta.", icon: Building2 },
    ],
  },
  {
    nome: "Pessoas",
    seccoes: [
      { key: "utilizadores", label: "Utilizadores", desc: "Contas, suspensões e lojas individuais.", icon: UsersRound },
      { key: "cargos", label: "Cargos", desc: "Quem pode fazer o quê.", icon: Crown },
      { key: "vendedores", label: "Vendedores", desc: "Verificar, activar e permitir pagar na entrega.", icon: Store },
      { key: "empresas", label: "Empresas", desc: "Empresas, destaque e membros.", icon: Building2 },
      { key: "pedidos", label: "Candidaturas", desc: "Quem pediu para vender.", icon: UserCheck },
    ],
  },
  {
    nome: "Entregas",
    seccoes: [
      { key: "frete", label: "Frete", desc: "Preços e prazos por zona.", icon: Truck },
      { key: "frete_gratis", label: "Frete grátis", desc: "Produtos com entrega oferecida.", icon: Gift },
      { key: "frete_empresas", label: "Transportadoras", desc: "Empresas de transporte e as suas tarifas.", icon: PackageCheck },
    ],
  },
  {
    nome: "Montra",
    seccoes: [
      { key: "banners", label: "Banners", desc: "Cartões do topo e imagens da página inicial.", icon: ImageIcon },
      { key: "palco", label: "Destaques", desc: "Palco das promoções e banner da página inicial.", icon: ImageIcon },
      { key: "ebooks", label: "E-books", desc: "O que se mostra como livro.", icon: BookOpen },
      { key: "publicidade", label: "Publicidade", desc: "Anúncios dentro do site.", icon: Megaphone },
      { key: "presentes", label: "Presentes no ecrã", desc: "O movimento festivo que aparece no site.", icon: PartyPopper },
      { key: "aprovacoes", label: "Aprovações", desc: "Alterações feitas pela equipa.", icon: CheckCircle },
    ],
  },
  {
    nome: "Dados e ajustes",
    seccoes: [
      { key: "analytics", label: "Visitas", desc: "Quem entra no site e o que vê.", icon: TrendingUp },
      { key: "interacoes", label: "Interacções", desc: "Toques nos produtos.", icon: MousePointerClick },
      { key: "definicoes", label: "Definições", desc: "Opções gerais do site.", icon: Settings },
      { key: "teste", label: "Ambiente de teste", desc: "Ferramentas para experimentar.", icon: FlaskConical, rota: "/admin/ambiente-teste" },
    ],
  },
];

export const RESUMO: Seccao = { key: "resumo", label: "Resumo", desc: "O que se passa hoje no Zangu.", icon: LayoutDashboard };
