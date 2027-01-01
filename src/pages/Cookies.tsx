import { Link } from "react-router-dom";
import { Cookie, SlidersHorizontal } from "lucide-react";
import { Caixa, Pagina, Perguntas, Titulo } from "@/components/info/Kit";
import { BotoesCookies, Interruptores } from "@/components/Interruptores";
import { SO_NECESSARIO, TUDO, guardarEscolhas, useEscolhas } from "@/lib/consentimento";

// O que o site realmente guarda no telefone ou computador do visitante.
// Se começar a guardar outra coisa, tem de entrar nesta lista.
const GRUPOS: { titulo: string; itens: { nome: string; para: string; quanto: string }[] }[] = [
  {
    titulo: "Necessários",
    itens: [
      { nome: "Sessão (sb-…-auth-token)", para: "Manter a tua conta aberta.", quanto: "Até saíres da conta" },
      { nome: "zg_cookie_consent", para: "Lembrar a tua escolha sobre cookies.", quanto: "Até apagares os dados do navegador" },
      { nome: "zg_enderecos", para: "Lembrar os teus endereços de entrega.", quanto: "Até os apagares" },
      { nome: "zangu_vitrine_1", para: "Guardar a lista de produtos para a página abrir depressa.", quanto: "Renovada em cada visita" },
      { nome: "Avisos já vistos", para: "Não repetir a mesma janela no mesmo dia, e lembrar se é a tua primeira visita.", quanto: "Até apagares os dados do navegador" },
    ],
  },
  {
    titulo: "Personalização (só se autorizares)",
    itens: [
      { nome: "recent_viewed_products, recent_viewed_categories", para: "Mostrar o que viste há pouco e produtos parecidos.", quanto: "Os últimos 30" },
      { nome: "recent_search_queries", para: "Lembrar as tuas pesquisas.", quanto: "As últimas 30" },
      { nome: "historias_vistas", para: "Saber que histórias já abriste.", quanto: "Até apagares os dados do navegador" },
    ],
  },
  {
    titulo: "Estatísticas (só se autorizares)",
    itens: [
      { nome: "zg_session_id, kw_session_id", para: "Contar visitas e toques em produtos. Se tiveres a conta aberta, ficam ligados a ela.", quanto: "Até recusares ou apagares os dados" },
    ],
  },
  {
    titulo: "Ofertas (só se autorizares)",
    itens: [
      { nome: "zg_welcome_popup_last_shown, zg_abandoned_cart_last_shown", para: "Controlar quando voltar a abrir cupões e lembretes do carrinho.", quanto: "Até apagares os dados do navegador" },
    ],
  },
];

const Cookies = () => {
  const guardadas = useEscolhas();
  const valor = guardadas || SO_NECESSARIO;
  const ligadas = [valor.necessary, valor.personalizacao, valor.analytics, valor.marketing].filter(Boolean).length;

  return (
    <Pagina titulo="Política de cookies" resumo="O que o Zangu guarda no teu telefone ou computador, para que serve e como mandas nisso." Icone={Cookie}>
      <section aria-label="As tuas escolhas" className="mt-3 rounded-[6px] overflow-hidden border border-[#E5DACB] bg-white shadow-[0_8px_24px_rgba(43,26,16,0.08)]">
        <div className="bg-[#2B1A10] text-white px-3.5 md:px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex-shrink-0 w-10 h-10 rounded-[4px] bg-[#F97316] flex items-center justify-center"><SlidersHorizontal className="w-5 h-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[19px] md:text-[22px] font-extrabold leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>As tuas escolhas</h2>
              <p className="flex items-center gap-1.5 text-[12px] leading-tight text-[#e7d3bf]" aria-live="polite">
                <span aria-hidden className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: guardadas ? "#3ECF7A" : "#FFB020" }} />
                {guardadas ? "Guardado. Podes mudar quando quiseres." : "Ainda não escolheste: só o necessário."}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span aria-hidden className="flex-1 grid grid-cols-4 gap-1">
              {[0, 1, 2, 3].map((n) => <span key={n} className="h-1.5 rounded-[1px] transition-colors duration-300" style={{ background: n < ligadas ? "#F97316" : "rgba(255,255,255,0.18)" }} />)}
            </span>
            <span className="text-[11.5px] font-bold text-[#e7d3bf] whitespace-nowrap">{ligadas} de 4 ligadas</span>
          </div>
        </div>
        <div className="px-3.5 md:px-5">
          <Interruptores valor={valor} mudar={(id, sim) => guardarEscolhas({ ...valor, [id]: sim })} />
        </div>
        <div className="px-3.5 md:px-5 py-3.5 bg-[#FFF8F1] border-t border-[#F0E8DD]">
          <div className="md:max-w-[440px] md:ml-auto">
            <BotoesCookies recusar={() => guardarEscolhas(SO_NECESSARIO)} aceitar={() => guardarEscolhas(TUDO)} />
          </div>
        </div>
      </section>

      <Titulo>O que são cookies</Titulo>
      <Caixa className="text-[13.5px] leading-relaxed text-[#5b5047]">
        <p>São pequenos registos que um site guarda no teu aparelho. O Zangu usa sobretudo o armazenamento local do navegador, que funciona da mesma forma. Nesta política chamamos "cookies" aos dois.</p>
        <p className="mt-2">Não usamos cookies de publicidade de outras empresas, nem vendemos o que guardamos.</p>
      </Caixa>

      <Titulo>O que guardamos</Titulo>
      <div className="space-y-2.5">
        {GRUPOS.map((g) => (
          <Caixa key={g.titulo}>
            <h3 className="text-[14.5px] font-extrabold text-[#2B1A10]">{g.titulo}</h3>
            <ul className="mt-1 divide-y divide-[#F0E8DD]">
              {g.itens.map((i) => (
                <li key={i.nome} className="py-2 md:grid md:grid-cols-[1.1fr_1.6fr_1fr] md:gap-4">
                  <p className="text-[12.5px] font-bold text-[#2B1A10] break-words">{i.nome}</p>
                  <p className="text-[12.5px] leading-snug text-[#5b5047]">{i.para}</p>
                  <p className="text-[11.5px] md:text-[12.5px] leading-snug text-[#8a6a50]">{i.quanto}</p>
                </li>
              ))}
            </ul>
          </Caixa>
        ))}
      </div>

      <Titulo>Perguntas</Titulo>
      <Perguntas itens={[
        { p: "O que acontece se eu recusar?", r: "Podes comprar na mesma. Deixas de ver o que viste há pouco, não contamos as tuas visitas e as ofertas não se abrem sozinhas. Os cupões continuam na página Cupões." },
        { p: "Como mudo de ideias?", r: "Nesta página, ou no fim de qualquer página em \"Escolher cookies\". Ao recusar uma categoria, apagamos logo o que ela tinha guardado neste aparelho." },
        { p: "Há serviços de outras empresas?", r: "Os dados do site ficam no Supabase e o tipo de letra vem do Google Fonts. Se entrares com a conta Google, o Google usa os cookies dele para confirmar quem és." },
        { p: "E os meus outros dados?", r: <>Estão explicados na <Link to="/privacidade" className="font-bold text-[#0053E2]">política de privacidade</Link>.</> },
      ]} />
      <p className="mt-3 text-[12px] text-[#8a6a50]">Última actualização: 1 de Janeiro de 2027.</p>
    </Pagina>
  );
};

export default Cookies;
