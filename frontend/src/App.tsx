import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ContactFooter } from './components/ContactFooter';
import { ExperienceAccordion } from './components/ExperienceAccordion';
import { FloatingPillNav } from './components/FloatingPillNav';
import { HeroSection } from './components/HeroSection';
import { PageNavDots } from './components/PageNavDots';
import { ProjectsShowcase } from './components/ProjectsShowcase';
import { StackBento } from './components/StackBento';
import { prefersReducedMotion } from './lib/motion';
import {
  MAX_RAW_OVERSCROLL,
  WHEEL_IDLE_MS,
  signedRubberBandPull,
} from './lib/overscroll';
import { SPRING_PRESETS, createChannel, createSpringRunner } from './lib/spring';

const ProjectModal = lazy(() =>
  import('./components/ProjectModal').then((m) => ({ default: m.ProjectModal })),
);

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
    if (pageRef.current) pageRef.current.inert = activeProjectIndex !== null;
  }, [activeProjectIndex]);

  const announce = useCallback((message: string) => {
    setStatusMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setStatusMessage(''), 2400);
  }, []);

  useEffect(() => () => { if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current); }, []);

  // React-safe scroll reveal via data-revealed attribute (O-14)
  useEffect(() => {
    const remaining = new Set(Array.from(document.querySelectorAll<HTMLElement>('.reveal')));
    const revealNow = (el: HTMLElement) => {
      el.dataset.revealed = 'true';
      remaining.delete(el);
    };

    if (!('IntersectionObserver' in window)) {
      for (const el of remaining) revealNow(el);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) {
            revealNow(entry.target);
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '120px 0px 320px 0px', threshold: 0 },
    );

    const sweep = () => {
      const limit = window.innerHeight + 320;
      for (const el of remaining) {
        if (el.dataset.revealed === 'true') {
          remaining.delete(el);
          observer.unobserve(el);
        } else if (el.getBoundingClientRect().top <= limit) {
          revealNow(el);
          observer.unobserve(el);
        }
      }
      if (remaining.size === 0) window.removeEventListener('scroll', onScroll);
    };

    let rafId = 0;
    const onScroll = () => {
      if (rafId || remaining.size === 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        sweep();
      });
    };

    sweep();
    for (const el of remaining) observer.observe(el);
    if (remaining.size > 0) window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Mobile touch + wheel + PageNavDots top/bottom rubber-band bounce (O-17, O-25, O-33)
  useEffect(() => {
    let rawPull = 0;
    let wheelTimer = 0;
    let touchEdge: 'none' | 'top' | 'bottom' = 'none';
    let touchStartY = 0;

    const pullCh = createChannel(0, SPRING_PRESETS.overscroll, 0.15, 0.6);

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

    const spring = createSpringRunner([pullCh], () => applyPull(pullCh.v), undefined, [0]);

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const isAtTop = () => window.scrollY <= 1;
    const isAtBottom = () => {
      const max = getMaxScroll();
      return max > 0 && window.scrollY >= max - 2;
    };

    const releasePull = () => {
      if (wheelTimer) {
        window.clearTimeout(wheelTimer);
        wheelTimer = 0;
      }
      rawPull = 0;
      pullCh.target = 0;
      if (Math.abs(pullCh.v) < 0.1 && Math.abs(pullCh.vel) < 0.5) {
        spring.snap([0]);
      } else {
        spring.kick();
      }
    };

    const setSignedPull = (rawSignedDelta: number) => {
      if (prefersReducedMotion() || modalOpenRef.current) {
        if (pullCh.v !== 0) releasePull();
        return;
      }
      spring.stop();
      rawPull = Math.max(-MAX_RAW_OVERSCROLL, Math.min(MAX_RAW_OVERSCROLL, rawSignedDelta));
      pullCh.v = signedRubberBandPull(rawPull);
      pullCh.vel = 0;
      applyPull(pullCh.v);
    };

    overscrollApiRef.current = { pullExternal: setSignedPull, releaseExternal: releasePull };

    const onWheel = (e: WheelEvent) => {
      if (prefersReducedMotion() || modalOpenRef.current) {
        if (pullCh.v !== 0) releasePull();
        return;
      }
      if ((e.deltaY > 0 && isAtBottom()) || (e.deltaY < 0 && isAtTop())) {
        const base = e.deltaY > 0 ? Math.max(0, rawPull) : Math.min(0, rawPull);
        setSignedPull(base + e.deltaY * 0.85);
        if (wheelTimer) window.clearTimeout(wheelTimer);
        wheelTimer = window.setTimeout(releasePull, WHEEL_IDLE_MS);
      } else if ((e.deltaY < 0 && pullCh.v > 0) || (e.deltaY > 0 && pullCh.v < 0)) {
        releasePull();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (prefersReducedMotion() || modalOpenRef.current) return;
      if ((e.target as HTMLElement | null)?.closest('.page-rail, .pill-nav')) return;
      const touch = e.touches[0];
      if (!touch) return;
      touchEdge = isAtTop() ? 'top' : isAtBottom() ? 'bottom' : 'none';
      touchStartY = touch.clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (prefersReducedMotion() || modalOpenRef.current) return;
      if ((e.target as HTMLElement | null)?.closest('.page-rail, .pill-nav')) return;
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
      if ((touchEdge === 'bottom' && delta > 0 && isAtBottom()) || (touchEdge === 'top' && delta < 0 && isAtTop())) {
        setSignedPull(delta * 1.15);
      } else if (pullCh.v !== 0) {
        setSignedPull(0);
      }
    };

    const onTouchEnd = () => {
      touchEdge = 'none';
      if (pullCh.v !== 0 || rawPull !== 0) releasePull();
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
      spring.stop();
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
    if (pageRef.current) pageRef.current.inert = false;
    setActiveProjectIndex(null);
    setModalOriginRect(null);
    lastTriggerRef.current?.focus();
  }, []);

  const handleOverscrollPull = useCallback((d: number) => overscrollApiRef.current.pullExternal(d), []);
  const handleOverscrollRelease = useCallback(() => overscrollApiRef.current.releaseExternal(), []);

  return (
    <>
      <div ref={pageRef} className="landing-page">
        <AmbientBackdrop />
        <div ref={contentRef} className="landing-content" data-overscroll="0">
          <FloatingPillNav activeIndex={activeSectionIndex} onActiveChange={setActiveSectionIndex} />
          <main>
            <HeroSection onAnnounce={announce} />
            <ProjectsShowcase onOpenProject={handleOpenProject} />
            <StackBento />
            <ExperienceAccordion />
          </main>
          <ContactFooter onAnnounce={announce} />
        </div>
        <PageNavDots
          activeIndex={activeSectionIndex}
          onSelectSection={setActiveSectionIndex}
          onOverscrollPull={handleOverscrollPull}
          onOverscrollRelease={handleOverscrollRelease}
        />
      </div>

      {activeProjectIndex !== null && (
        <Suspense fallback={null}>
          <ProjectModal
            activeIndex={activeProjectIndex}
            originRect={modalOriginRect}
            onClose={handleCloseProject}
            onSelectIndex={setActiveProjectIndex}
          />
        </Suspense>
      )}

      <div className="status-toast" role="status" aria-live="polite">
        {statusMessage}
      </div>
    </>
  );
}

export default App;
