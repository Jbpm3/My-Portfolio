import { useCallback, useEffect, useRef, useState } from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ContactFooter } from './components/ContactFooter';
import { ExperienceAccordion } from './components/ExperienceAccordion';
import { FloatingPillNav } from './components/FloatingPillNav';
import { HeroSection } from './components/HeroSection';
import { PageNavDots } from './components/PageNavDots';
import { ProjectModal } from './components/ProjectModal';
import { ProjectsShowcase } from './components/ProjectsShowcase';
import { StackBento } from './components/StackBento';
import { prefersReducedMotion } from './lib/motion';

const MAX_OVERSCROLL_PX = 132;
const WHEEL_IDLE_MS = 140;

function rubberBandPull(rawDelta: number): number {
  if (rawDelta <= 0) return 0;
  return MAX_OVERSCROLL_PX * (1 - Math.exp(-rawDelta / 220));
}

interface OverscrollApi {
  pullExternal: (rawSignedDelta: number) => void;
  releaseExternal: () => void;
}

export function App() {
  const [activeProjectIndex, setActiveProjectIndex] = useState<number | null>(null);
  const [modalOriginRect, setModalOriginRect] = useState<DOMRect | null>(null);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');

  const pageRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const toastTimerRef = useRef<number>(0);
  const modalOpenRef = useRef(false);
  const overscrollApiRef = useRef<OverscrollApi>({
    pullExternal: () => {},
    releaseExternal: () => {},
  });

  useEffect(() => {
    modalOpenRef.current = activeProjectIndex !== null;
  }, [activeProjectIndex]);

  const announce = useCallback((message: string) => {
    setStatusMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setStatusMessage('');
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const pageEl = pageRef.current;
    if (!pageEl) return;
    pageEl.inert = activeProjectIndex !== null;
  }, [activeProjectIndex]);

  // React-safe scroll reveal via data-revealed attribute (O-14)
  useEffect(() => {
    const revealEls = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if (!('IntersectionObserver' in window)) {
      for (const el of revealEls) el.dataset.revealed = 'true';
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) {
            entry.target.dataset.revealed = 'true';
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );

    for (const el of revealEls) {
      if (el.dataset.revealed === 'true') continue;
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  // Mobile touch swipe + wheel + PageNavDots top/bottom rubber-band bounce (O-17, O-25, O-33)
  useEffect(() => {
    let rawPull = 0;
    let pullY = 0; // > 0 bottom pull (content moves up), < 0 top pull (content moves down)
    let velY = 0;
    let springRafId = 0;
    let springLastTime = 0;
    let wheelTimer = 0;

    let touchEdge: 'none' | 'top' | 'bottom' = 'none';
    let touchStartY = 0;

    const applyPull = (value: number) => {
      const content = contentRef.current;
      if (!content) return;
      if (Math.abs(value) < 0.05) {
        content.style.transform = '';
        content.dataset.overscroll = '0';
      } else {
        content.style.transform = `translate3d(0, ${(-value).toFixed(2)}px, 0)`;
        content.dataset.overscroll = value.toFixed(1);
      }
    };

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const isAtTop = () => window.scrollY <= 1;
    const isAtBottom = () => {
      const maxScroll = getMaxScroll();
      return maxScroll > 0 && window.scrollY >= maxScroll - 2;
    };

    const stopSpring = () => {
      if (springRafId) {
        window.cancelAnimationFrame(springRafId);
        springRafId = 0;
      }
      springLastTime = 0;
    };

    const startSpringBack = () => {
      if (prefersReducedMotion()) {
        rawPull = 0;
        pullY = 0;
        velY = 0;
        stopSpring();
        applyPull(0);
        return;
      }
      if (springRafId || (Math.abs(pullY) < 0.1 && Math.abs(velY) < 0.5)) {
        if (!springRafId) {
          pullY = 0;
          velY = 0;
          applyPull(0);
        }
        return;
      }
      springLastTime = 0;

      const step = (now: number) => {
        const dt = springLastTime ? Math.min(0.032, (now - springLastTime) / 1000) : 0.016;
        springLastTime = now;

        const acc = -pullY * 260 - velY * 15.5;
        velY += acc * dt;
        pullY += velY * dt;

        if (Math.abs(pullY) < 0.15 && Math.abs(velY) < 0.6) {
          pullY = 0;
          velY = 0;
          springRafId = 0;
          springLastTime = 0;
          applyPull(0);
          return;
        }

        applyPull(pullY);
        springRafId = window.requestAnimationFrame(step);
      };

      springRafId = window.requestAnimationFrame(step);
    };

    const releasePull = () => {
      if (wheelTimer) {
        window.clearTimeout(wheelTimer);
        wheelTimer = 0;
      }
      rawPull = 0;
      startSpringBack();
    };

    const setSignedPull = (rawSignedDelta: number) => {
      if (prefersReducedMotion() || modalOpenRef.current) {
        if (pullY !== 0) releasePull();
        return;
      }
      stopSpring();
      if (rawSignedDelta === 0) {
        rawPull = 0;
        pullY = 0;
        velY = 0;
        applyPull(0);
        return;
      }
      if (rawSignedDelta > 0) {
        rawPull = Math.min(1100, rawSignedDelta);
        pullY = rubberBandPull(rawPull);
      } else {
        rawPull = Math.max(-1100, rawSignedDelta);
        pullY = -rubberBandPull(-rawPull);
      }
      velY = 0;
      applyPull(pullY);
    };

    overscrollApiRef.current = {
      pullExternal: setSignedPull,
      releaseExternal: releasePull,
    };

    const onWheel = (e: WheelEvent) => {
      if (prefersReducedMotion() || modalOpenRef.current) {
        if (pullY !== 0) releasePull();
        return;
      }

      if (e.deltaY > 0 && isAtBottom()) {
        stopSpring();
        rawPull = Math.min(1100, Math.max(0, rawPull) + e.deltaY * 0.85);
        pullY = rubberBandPull(rawPull);
        velY = 0;
        applyPull(pullY);

        if (wheelTimer) window.clearTimeout(wheelTimer);
        wheelTimer = window.setTimeout(releasePull, WHEEL_IDLE_MS);
      } else if (e.deltaY < 0 && isAtTop()) {
        stopSpring();
        rawPull = Math.max(-1100, Math.min(0, rawPull) + e.deltaY * 0.85);
        pullY = -rubberBandPull(-rawPull);
        velY = 0;
        applyPull(pullY);

        if (wheelTimer) window.clearTimeout(wheelTimer);
        wheelTimer = window.setTimeout(releasePull, WHEEL_IDLE_MS);
      } else if ((e.deltaY < 0 && pullY > 0) || (e.deltaY > 0 && pullY < 0)) {
        releasePull();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (prefersReducedMotion() || modalOpenRef.current) return;
      if (document.body.dataset.stackRearranging === 'true') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.page-rail, .pill-nav')) return;
      const touch = e.touches[0];
      if (!touch) return;
      touchEdge = isAtTop() ? 'top' : isAtBottom() ? 'bottom' : 'none';
      touchStartY = touch.clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (prefersReducedMotion() || modalOpenRef.current) return;
      if (document.body.dataset.stackRearranging === 'true') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.page-rail, .pill-nav')) return;
      const touch = e.touches[0];
      if (!touch) return;

      if (touchEdge === 'none') {
        if (isAtTop()) {
          touchEdge = 'top';
          touchStartY = touch.clientY;
        } else if (isAtBottom()) {
          touchEdge = 'bottom';
          touchStartY = touch.clientY;
        }
      }
      if (touchEdge === 'none') return;

      const delta = touchStartY - touch.clientY;
      if (touchEdge === 'bottom' && delta > 0 && isAtBottom()) {
        stopSpring();
        rawPull = Math.min(1100, delta * 1.15);
        pullY = rubberBandPull(rawPull);
        velY = 0;
        applyPull(pullY);
      } else if (touchEdge === 'top' && delta < 0 && isAtTop()) {
        stopSpring();
        rawPull = Math.max(-1100, delta * 1.15);
        pullY = -rubberBandPull(-rawPull);
        velY = 0;
        applyPull(pullY);
      } else if (pullY !== 0) {
        rawPull = 0;
        pullY = 0;
        applyPull(0);
      }
    };

    const onTouchEnd = () => {
      touchEdge = 'none';
      if (pullY !== 0 || rawPull !== 0) {
        releasePull();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      if (wheelTimer) window.clearTimeout(wheelTimer);
      stopSpring();
    };
  }, []);

  const handleOpenProject = useCallback(
    (index: number, trigger: HTMLButtonElement, originRect: DOMRect | null) => {
      lastTriggerRef.current = trigger;
      setModalOriginRect(originRect);
      setActiveProjectIndex(index);
    },
    [],
  );

  // Clear inert synchronously before restoring focus to triggering .project-card (QA-10)
  const handleCloseProject = useCallback(() => {
    if (pageRef.current) {
      pageRef.current.inert = false;
    }
    setActiveProjectIndex(null);
    setModalOriginRect(null);
    lastTriggerRef.current?.focus();
  }, []);

  const handleOverscrollPull = useCallback((rawSignedDelta: number) => {
    overscrollApiRef.current.pullExternal(rawSignedDelta);
  }, []);

  const handleOverscrollRelease = useCallback(() => {
    overscrollApiRef.current.releaseExternal();
  }, []);

  return (
    <>
      <div ref={pageRef} className="landing-page">
        <AmbientBackdrop />
        <div ref={contentRef} className="landing-content" data-overscroll="0">
          <FloatingPillNav
            activeIndex={activeSectionIndex}
            onActiveChange={setActiveSectionIndex}
          />
          <main>
            <HeroSection />
            <ProjectsShowcase onOpenProject={handleOpenProject} onAnnounce={announce} />
            <StackBento />
            <ExperienceAccordion />
          </main>
          <ContactFooter
            onResumeClick={() => announce('Resume PDF link pending owner confirmation')}
          />
        </div>
        <PageNavDots
          activeIndex={activeSectionIndex}
          onSelectSection={setActiveSectionIndex}
          onOverscrollPull={handleOverscrollPull}
          onOverscrollRelease={handleOverscrollRelease}
        />
      </div>

      <ProjectModal
        activeIndex={activeProjectIndex}
        originRect={modalOriginRect}
        onClose={handleCloseProject}
        onSelectIndex={setActiveProjectIndex}
      />

      <div className="status-toast" role="status" aria-live="polite">
        {statusMessage}
      </div>
    </>
  );
}

export default App;
