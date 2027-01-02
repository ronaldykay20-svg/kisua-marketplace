import { useRef, useEffect, useState, memo } from "react";
import HomeBannerSlot from "@/components/HomeBannerSlot";
import RecommendedProducts from "@/components/RecommendedProducts";
import SavingsGrid from "@/components/SavingsGrid";
import FeedInicial from "@/components/home/FeedInicial";
import Vitrine from "@/components/home/Vitrine";
import LiveActivityTicker from "@/components/LiveActivityTicker";
import { useDeviceLayout } from "@/hooks/useDeviceLayout";
import { useOccupiedBannerSlots } from "@/hooks/useBanners";

// ─── LazySection ─────────────────────────────────────────────────────────────
// Adia o render dos filhos até o elemento estar a ~300px do viewport.
// Enquanto não está visível, reserva o espaço com um placeholder da altura estimada.
// Isto impede que todos os componentes disparem as suas queries ao mesmo tempo.
// Quando entra em cena, a secção aparece com um fade + subida suave (em vez de
// simplesmente "aparecer" de repente).
const LazySection = ({
  children,
  estimatedHeight = 200,
  rootMargin = "50px",
}: {
  children: React.ReactNode;
  estimatedHeight?: number;
  rootMargin?: string;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [rootMargin]);

  // Só liga a transição um frame depois de montar, para o CSS animar a entrada
  useEffect(() => {
    if (!visible) return;
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  return (
    <div ref={ref}>
      {visible ? (
        <div
          style={{
            opacity: entered ? 1 : 0,
            transform: entered ? "translateY(0)" : "translateY(16px)",
            transition: "opacity 0.5s cubic-bezier(0.22,1,0.36,1), transform 0.5s cubic-bezier(0.22,1,0.36,1)",
          }}
        >
          {children}
        </div>
      ) : (
        <div style={{ minHeight: estimatedHeight }} />
      )}
    </div>
  );
};

// ─── Layouts ──────────────────────────────────────────────────────────────────
// Os primeiros slots (acima da dobra) carregam imediatamente — sem LazySection.
// Tudo abaixo da dobra usa LazySection com altura estimada realista.

const MobileLayout = () => {
  const { occupiedSlots, isLoading: bannersLoading } = useOccupiedBannerSlots("mobile");

  return (
    <>
      <Vitrine />
      <LiveActivityTicker />
      {/* Acima da dobra — carrega imediatamente. O slot 1 é o hero: leva
          prioridade máxima de rede (é o LCP da página). */}
      <HomeBannerSlot slot={1} device="mobile" priority />
      <HomeBannerSlot slot={2} device="mobile" />

      {/*
        Abaixo da dobra — carregamento adiado. Só reservamos o placeholder do
        LazySection para slots que REALMENTE têm banner. Um slot vazio não
        tem wrapper nenhum, então não colapsa de repente ao ficar visível —
        era isso que causava o "salto" no scroll ao subir da zona do
        InfiniteProducts de volta para os banners.
      */}
      {(bannersLoading || occupiedSlots.has(3)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={3} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(4)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={4} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(5)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={5} device="mobile" />
        </LazySection>
      )}
      <LazySection estimatedHeight={1}>
        <SavingsGrid />
      </LazySection>
      <LazySection estimatedHeight={1}>
        <RecommendedProducts />
      </LazySection>
      {(bannersLoading || occupiedSlots.has(6)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={6} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(7)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={7} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(8)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={8} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(9)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={9} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(10)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={10} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(11)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={11} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(12)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={12} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(13)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={13} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(14)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={14} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(15)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={15} device="mobile" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(16)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={16} device="mobile" />
        </LazySection>
      )}
      {/* FeedInicial carrega mais à medida que se desce */}
      <FeedInicial />
    </>
  );
};

const TabletLayout = () => {
  const { occupiedSlots, isLoading: bannersLoading } = useOccupiedBannerSlots("tablet");

  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-8">
      <Vitrine />
      <LiveActivityTicker />
      {/* Acima da dobra — o slot 201 é o hero, prioridade máxima (LCP) */}
      <HomeBannerSlot slot={201} device="tablet" priority />
      <HomeBannerSlot slot={202} device="tablet" />

      {/* Abaixo da dobra — só reserva placeholder para slots com banner */}
      {(bannersLoading || occupiedSlots.has(203)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={203} device="tablet" />
        </LazySection>
      )}
      <LazySection estimatedHeight={1} rootMargin="80px">
        <div className="mt-4">
          <SavingsGrid />
        </div>
      </LazySection>
      <LazySection estimatedHeight={1} rootMargin="80px">
        <div className="mt-4">
          <RecommendedProducts />
        </div>
      </LazySection>
      {(bannersLoading || occupiedSlots.has(204)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={204} device="tablet" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(205)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={205} device="tablet" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(206)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={206} device="tablet" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(207)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={207} device="tablet" />
        </LazySection>
      )}
      <HomeBannerSlot slot={208} device="tablet" compact />
      {(bannersLoading || occupiedSlots.has(209)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={209} device="tablet" />
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(210)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={210} device="tablet" />
        </LazySection>
      )}
      {((bannersLoading || occupiedSlots.has(211)) || (bannersLoading || occupiedSlots.has(212))) && (
        <LazySection estimatedHeight={280}>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <HomeBannerSlot slot={211} device="tablet" compact />
            <HomeBannerSlot slot={212} device="tablet" compact />
          </div>
        </LazySection>
      )}
      {(bannersLoading || occupiedSlots.has(213)) && (
        <LazySection estimatedHeight={280}>
          <HomeBannerSlot slot={213} device="tablet" />
        </LazySection>
      )}
      {((bannersLoading || occupiedSlots.has(214)) || (bannersLoading || occupiedSlots.has(215)) || (bannersLoading || occupiedSlots.has(216))) && (
        <LazySection estimatedHeight={280}>
          <div className="grid grid-cols-3 gap-3 mt-3">
            <HomeBannerSlot slot={214} device="tablet" compact />
            <HomeBannerSlot slot={215} device="tablet" compact />
            <HomeBannerSlot slot={216} device="tablet" compact />
          </div>
        </LazySection>
      )}
      <FeedInicial />
    </div>
  );
};

const DesktopLayout = () => {
  const { occupiedSlots, isLoading: bannersLoading } = useOccupiedBannerSlots("desktop");
  const temLateral = [101, 102, 103].some((n) => occupiedSlots.has(n));
  const tem = (...ns: number[]) => bannersLoading || ns.some((n) => occupiedSlots.has(n));

  const banner = (slot: number, extra?: { priority?: boolean; compact?: boolean }) => <HomeBannerSlot slot={slot} device="desktop" {...extra} />;
  const preguicoso = (el: React.ReactNode, altura = 280) => <LazySection estimatedHeight={altura}><div className="mt-6">{el}</div></LazySection>;

  // Os banners do painel entram no meio da lista sem fim da página inicial
  const anuncios = [
    tem(301) && { id: "b301", el: <div className="mt-6">{banner(301, { priority: true })}</div> },
    tem(302, 303) && { id: "b302", el: <div className="mt-6">{banner(302)}{banner(303)}</div> },
    { id: "poupa", el: <LazySection estimatedHeight={1} rootMargin="80px"><div className="mt-4"><SavingsGrid /></div></LazySection> },
    { id: "recomendados", el: <LazySection estimatedHeight={1} rootMargin="80px"><div className="mt-4"><RecommendedProducts /></div></LazySection> },
    ...[304, 305, 306, 307, 308, 309].map((n) => tem(n) && { id: `b${n}`, el: preguicoso(banner(n)) }),
    tem(310, 311) && { id: "b310", el: preguicoso(<div className="grid grid-cols-2 gap-3">{banner(310, { compact: true })}{banner(311, { compact: true })}</div>) },
    tem(312) && { id: "b312", el: preguicoso(banner(312)) },
    tem(313, 314, 315, 316) && { id: "b313", el: preguicoso(<div className="grid grid-cols-4 gap-3">{[313, 314, 315, 316].map((n) => <HomeBannerSlot key={n} slot={n} device="desktop" compact />)}</div>) },
  ].filter(Boolean) as { id: string; el: React.ReactNode }[];

  // Publicidade ao lado: acompanha a lista enquanto se desce
  const lateral = temLateral ? (
    <aside className="space-y-4 self-start sticky top-[128px]">
      <HomeBannerSlot slot={101} device="desktop" sidebar />
      {tem(102) && <LazySection estimatedHeight={300}><HomeBannerSlot slot={102} device="desktop" sidebar /></LazySection>}
      {tem(103) && <LazySection estimatedHeight={300}><HomeBannerSlot slot={103} device="desktop" sidebar /></LazySection>}
    </aside>
  ) : null;

  return (
    <div className="max-w-[1920px] mx-auto px-4 lg:px-6">
      <Vitrine antes={<LiveActivityTicker />} lateral={lateral} anuncios={anuncios} />
    </div>
  );
};

// ─── Index ────────────────────────────────────────────────────────────────────
const Index = () => {
  const device = useDeviceLayout();
  return (
    <>
      {device === "desktop" ? <DesktopLayout /> : device === "tablet" ? <TabletLayout /> : <MobileLayout />}
    </>
  );
};

export default Index;
