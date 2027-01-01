import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Facebook, Instagram, Youtube, Twitter, Linkedin, MessageCircle, Music2, MapPin, ChevronDown, Truck, Wallet, Headset } from "lucide-react";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { abrirCookies } from "@/lib/consentimento";

const SOCIAL_DEFS = [
  { key: "social_facebook_url", label: "Facebook", Icon: Facebook },
  { key: "social_instagram_url", label: "Instagram", Icon: Instagram },
  { key: "social_whatsapp_url", label: "WhatsApp", Icon: MessageCircle },
  { key: "social_tiktok_url", label: "TikTok", Icon: Music2 },
  { key: "social_youtube_url", label: "YouTube", Icon: Youtube },
  { key: "social_twitter_url", label: "X", Icon: Twitter },
  { key: "social_linkedin_url", label: "LinkedIn", Icon: Linkedin },
] as const;

export const useSocials = () => {
  return useQuery({
    queryKey: ["site_settings_socials"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("key, value")
        .in("key", SOCIAL_DEFS.map((s) => s.key));
      if (error) throw error;
      const map: Record<string, string> = {};
      (data || []).forEach((r: any) => { if (r.value) map[r.key] = r.value; });
      return map;
    },
    staleTime: 5 * 60 * 1000,
  });
};

type FooterSection = {
  key: string;
  title: string;
  links: { label: string; href: string; external?: boolean }[];
};

const FooterLink = ({ label, href, external }: { label: string; href: string; external?: boolean }) => {
  const className = "text-[13px] text-[#d9bfa5] hover:text-white transition-colors";

  // Links externos (redes sociais, WhatsApp, etc.) continuam como <a> normal
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {label}
      </a>
    );
  }

  // Links internos usam o Link do React Router: navegação client-side,
  // sem pedido ao servidor -> resolve o problema de 404 no domínio próprio
  return (
    <Link to={href} className={className}>
      {label}
    </Link>
  );
};

const FooterAccordionItem = ({ section, isOpen, onToggle }: { section: FooterSection; isOpen: boolean; onToggle: () => void }) => (
  <div className="border-b border-white/10">
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between py-4 text-left"
    >
      <span className="text-sm font-bold text-white">{section.title}</span>
      <ChevronDown className={`w-4 h-4 text-[#d9bfa5] transition-transform ${isOpen ? "rotate-180" : ""}`} />
    </button>
    {/* Técnica "grid-rows 0fr → 1fr": a altura fecha/abre de acordo com o
        conteúdo real, sem estimar um número de píxeis por link. A versão
        anterior (maxHeight = nº de links × 40px) cortava os últimos links de
        secções cujo texto ocupasse mais do que essa estimativa — um link
        cortado por overflow-hidden não é clicável, mesmo estando lá. */}
    <div
      className="grid overflow-hidden transition-[grid-template-rows] duration-300 ease-in-out"
      style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
    >
      <div className="min-h-0 overflow-hidden">
        <ul className="pb-3 pt-1 space-y-2.5">
          {section.links.map((l) => (
            <li key={l.label}>
              <FooterLink label={l.label} href={l.href} external={l.external} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  </div>
);

const Footer = () => {
  const { data: socials = {} } = useSocials();
  const active = SOCIAL_DEFS.filter((s) => socials[s.key]);
  const { hasAccess: hasLeiloesAccess } = useFeatureAccess("leiloes");
  const [openSection, setOpenSection] = useState<string | null>(null);

  const sections: FooterSection[] = [
    {
      key: "comprar",
      title: "Comprar",
      links: [
        { label: "Como comprar", href: "/como-comprar" },
        { label: "Formas de pagamento", href: "/formas-pagamento" },
        { label: "Entrega e frete", href: "/entrega-frete" },
        { label: "Devoluções", href: "/devolucoes" },
        { label: "Cupões", href: "/cupoes" },
        ...(hasLeiloesAccess ? [{ label: "Leilão", href: "/leilao" }] : []),
      ],
    },
    {
      key: "vender",
      title: "Vender",
      links: [
        { label: "Como vender", href: "/seja-fornecedor" },
        { label: "Comissões", href: "/comissoes" },
        { label: "Loja verificada", href: "/lojas-verificadas" },
        { label: "Painel do vendedor", href: "/painel-vendedor" },
      ],
    },
    {
      key: "suporte",
      title: "Suporte",
      links: [
        { label: "Central de ajuda", href: "/ajuda" },
        ...(socials.social_whatsapp_url ? [{ label: "WhatsApp", href: socials.social_whatsapp_url, external: true }] : []),
        { label: "Reportar problema", href: "/reportar-problema" },
      ],
    },
    {
      key: "empresa",
      title: "Empresa",
      links: [
        { label: "Sobre nós", href: "/sobre-nos" },
        { label: "Termos de uso", href: "/termos-uso" },
        { label: "Privacidade", href: "/privacidade" },
        { label: "Cookies", href: "/cookies" },
        { label: "Lojas e vendedores", href: "/vendedores" },
      ],
    },
  ];

  return (
    <footer className="mt-10 border-t-[3px] border-[#F97316] bg-[#2B1A10] text-[#f5e6d3]">
      {/* Faixa das vantagens */}
      <div className="bg-[#FFF6E9] text-[#3D1C08]">
        <div className="container mx-auto px-4 py-4 grid grid-cols-3 gap-2">
          {[
            { Icon: Truck, t: "Entrega em todo o país", href: "/entrega-frete" },
            { Icon: Wallet, t: "Pague na entrega", href: "/formas-pagamento" },
            { Icon: Headset, t: "Ajuda quando precisas", href: "/ajuda" },
          ].map(({ Icon, t, href }) => (
            <Link key={t} to={href} className="flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-3 text-center">
              <span className="flex w-11 h-11 rounded-full bg-[#F97316] text-white items-center justify-center"><Icon className="w-5 h-5" /></span>
              <span className="text-[12px] md:text-[14px] font-extrabold leading-tight">{t}</span>
            </Link>
          ))}
        </div>
      </div>
      <div className="container mx-auto px-4 py-8">

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
          <div>
            <div className="text-3xl font-extrabold tracking-tight text-white">
              ZANGU<span className="text-[#F97316]">.</span>
            </div>
            <p className="text-[13px] text-[#d9bfa5] mt-1">O marketplace de Angola.</p>
          </div>
          <p className="inline-flex items-center gap-1.5 text-[12.5px] text-[#f0d6b8]">
            <MapPin className="w-4 h-4 text-[#F97316]" /> Luanda · Entregas em todo o país
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-6 md:max-w-md">
          <Link to="/criar-loja" className="h-12 rounded-md bg-[#F97316] text-white text-[14px] font-extrabold flex items-center justify-center">Abrir a minha loja</Link>
          <Link to="/como-comprar" className="h-12 rounded-md border-2 border-white/30 text-white text-[14px] font-bold flex items-center justify-center">Como comprar</Link>
        </div>

        {/* Mobile: acordeão */}
        <div className="md:hidden mb-2 border-t border-white/10">
          {sections.map((s) => (
            <FooterAccordionItem
              key={s.key}
              section={s}
              isOpen={openSection === s.key}
              onToggle={() => setOpenSection(openSection === s.key ? null : s.key)}
            />
          ))}
        </div>

        {/* Desktop: grid sempre visível */}
        <div className="hidden md:grid grid-cols-4 gap-6 mb-8">
          {sections.map((s) => (
            <div key={s.key}>
              <h4 className="text-[11px] font-bold text-secondary uppercase tracking-wider mb-3">{s.title}</h4>
              <ul className="space-y-2 text-[13px]">
                {s.links.map((l) => (
                  <li key={l.label}>
                    <FooterLink label={l.label} href={l.href} external={l.external} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {active.length > 0 && (
          <div className="border-t border-white/10 pt-6 mb-6">
            <p className="text-[11px] font-bold text-secondary uppercase tracking-wider mb-3">Siga-nos</p>
            <div className="flex flex-wrap gap-2">
              {active.map(({ key, label, Icon }) => (
                <a key={key} href={socials[key]} target="_blank" rel="noopener noreferrer" aria-label={label}
                  className="group w-10 h-10 rounded-xl bg-white/10 hover:bg-secondary hover:text-[#15110d] flex items-center justify-center transition-all hover:-translate-y-0.5">
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-white/10 pt-5 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between text-[11px] text-[#a07855]">
          <p>© {new Date().getFullYear()} ZANGU · Todos os direitos reservados</p>
          <button type="button" onClick={abrirCookies} className="self-start sm:self-auto text-[12px] font-bold text-[#f0d6b8] underline underline-offset-2">Escolher cookies</button>
          <p className="flex items-center gap-1">🇦🇴 Feito em Angola com orgulho</p>
        </div>

      </div>
    </footer>
  );
};

export default Footer;
