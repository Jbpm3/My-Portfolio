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
const INTERACTIVE_SWIPE_BLOCKER =
  'a, button, input, textarea, select, [role="button"], .pill-nav, .page-rail, .project-modal';

function rubberBandPull(rawDelta: number): number {
  if (rawDelta <= 0) return 0;
  return MAX_OVERSCROLL_PX * (1 - Math.exp(-rawDelta / 220));
}

interface OverscrollApi {
  pullExternal: (rawSignedDelta: number) => void;
  releaseExternal: () => void;
  cancelMomentum: () => void;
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
    cancelMomentum: () => {},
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

  // Unified phone-like swipe navigation + scroll wheel + top/bottom rubber-band bounce (O-17, O-25, O-33)
  useEffect(() => {
    let rawPull = 0;
    let pullY = 0; // > 0 bottom pull (content moves up), < 0 top pull (content moves down)
    let velY = 0;
    let springRafId = 0;
    let springLastTime = 0;
    let wheelTimer = 0;

    let momentumRafId = 0;
    let momentumVel = 0;
    let momentumLastTime = 0;

    let touchEdge: 'none' | 'top' | 'bottom' = 'none';
    let touchStartY = 0;

    const swipe = {
      active: false,
      engaged: false,
      pointerId: -1,
      startX: 0,
      startY: 0,
      lastY: 0,
      lastTime: 0,
      velY: 0,
    };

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

    const stopMomentum = () => {
      if (momentumRafId) {
        window.cancelAnimationFrame(momentumRafId);
        momentumRafId = 0;
      }
      momentumVel = 0;
      momentumLastTime = 0;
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

    const startMomentumCoast = (initialVelPxPerSec: number) => {
      if (prefersReducedMotion() || modalOpenRef.current) return;
      stopMomentum();
      momentumVel = Math.max(-3600, Math.min(3600, initialVelPxPerSec));
      momentumLastTime = 0;

      const step = (now: number) => {
        if (prefersReducedMotion() || modalOpenRef.current) {
          stopMomentum();
          return;
        }
        const dt = momentumLastTime ? Math.min(0.032, (now - momentumLastTime) / 1000) : 0.016;
        momentumLastTime = now;

        const maxScroll = getMaxScroll();
        const nextScroll = window.scrollY - momentumVel * dt;

        if (nextScroll < 0) {
          window.scrollTo({ top: 0, behavior: 'auto' });
          const impact = Math.min(260, Math.abs(momentumVel) * 0.14);
          stopMomentum();
          if (impact > 8) {
            setSignedPull(-impact);
            releasePull();
          }
          return;
        }

        if (nextScroll > maxScroll) {
          window.scrollTo({ top: maxScroll, behavior: 'auto' });
          const impact = Math.min(260, Math.abs(momentumVel) * 0.14);
          stopMomentum();
          if (impact > 8) {
            setSignedPull(impact);
            releasePull();
          }
          return;
        }

        window.scrollTo({ top: nextScroll, behavior: 'auto' });
        momentumVel *= Math.exp(-3.8 * dt);

        if (Math.abs(momentumVel) < 24) {
          stopMomentum();
          return;
        }

        momentumRafId = window.requestAnimationFrame(step);
      };

      momentumRafId = window.requestAnimationFrame(step);
    };

    overscrollApiRef.current = {
      pullExternal: setSignedPull,
      releaseExternal: releasePull,
      cancelMomentum: stopMomentum,
    };

    const onWheel = (e: WheelEvent) => {
      stopMomentum();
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
      stopMomentum();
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

    // Desktop mouse / pen vertical phone-like swipe drag with momentum coast (O-33)
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      if (modalOpenRef.current || document.body.dataset.stackRearranging === 'true') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_SWIPE_BLOCKER)) return;

      stopMomentum();
      swipe.active = true;
      swipe.engaged = false;
      swipe.pointerId = e.pointerId;
      swipe.startX = e.clientX;
      swipe.startY = e.clientY;
      swipe.lastY = e.clientY;
      swipe.lastTime = performance.now();
      swipe.velY = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!swipe.active || e.pointerId !== swipe.pointerId) return;
      if (modalOpenRef.current || document.body.dataset.stackRearranging === 'true') {
        swipe.active = false;
        swipe.engaged = false;
        document.body.classList.remove('is-page-swiping');
        return;
      }

      const totalDx = e.clientX - swipe.startX;
      const totalDy = e.clientY - swipe.startY;

      if (!swipe.engaged) {
        if (Math.abs(totalDx) > Math.abs(totalDy) && Math.abs(totalDx) > 8) {
          swipe.active = false;
          return;
        }
        if (Math.abs(totalDy) < 6) return;
        swipe.engaged = true;
        document.body.classList.add('is-page-swiping');
        swipe.lastY = e.clientY;
        swipe.lastTime = performance.now();
      }

      const now = performance.now();
      const dt = Math.max(0.006, (now - swipe.lastTime) / 1000);
      const stepDy = e.clientY - swipe.lastY; // > 0 dragging down (scroll up), < 0 dragging up (scroll down)
      const instVel = stepDy / dt;
      swipe.velY = swipe.velY * 0.4 + instVel * 0.6;
      swipe.lastY = e.clientY;
      swipe.lastTime = now;

      const maxScroll = getMaxScroll();
      const nextScroll = window.scrollY - stepDy;

      if (nextScroll < 0) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        if (!prefersReducedMotion()) {
          stopSpring();
          rawPull = Math.max(-1100, Math.min(0, rawPull) - stepDy * 1.1);
          pullY = -rubberBandPull(-rawPull);
          velY = 0;
          applyPull(pullY);
        }
      } else if (nextScroll > maxScroll) {
        window.scrollTo({ top: maxScroll, behavior: 'auto' });
        if (!prefersReducedMotion()) {
          stopSpring();
          rawPull = Math.min(1100, Math.max(0, rawPull) - stepDy * 1.1);
          pullY = rubberBandPull(rawPull);
          velY = 0;
          applyPull(pullY);
        }
      } else {
        if (pullY !== 0) {
          rawPull = 0;
          pullY = 0;
          applyPull(0);
        }
        window.scrollTo({ top: nextScroll, behavior: 'auto' });
      }
    };

    const finishPointerSwipe = (e: PointerEvent) => {
      if (!swipe.active || e.pointerId !== swipe.pointerId) return;
      const wasEngaged = swipe.engaged;
      const releaseVel = swipe.velY;
      swipe.active = false;
      swipe.engaged = false;
      swipe.pointerId = -1;
      document.body.classList.remove('is-page-swiping');

      if (!wasEngaged) return;

      if (pullY !== 0 || rawPull !== 0) {
        releasePull();
      } else if (Math.abs(releaseVel) > 65 && !prefersReducedMotion()) {
        startMomentumCoast(releaseVel);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', finishPointerSwipe, { passive: true });
    window.addEventListener('pointercancel', finishPointerSwipe, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishPointerSwipe);
      window.removeEventListener('pointercancel', finishPointerSwipe);
      document.body.classList.remove('is-page-swiping');
      if (wheelTimer) window.clearTimeout(wheelTimer);
      stopSpring();
      stopMomentum();
    };
  }, []);

  const handleOpenProject = useCallback(
    (index: number, trigger: HTMLButtonElement, originRect: DOMRect | null) => {
      overscrollApiRef.current.cancelMomentum();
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

  const handleCancelMomentum = useCallback(() => {
    overscrollApiRef.current.cancelMomentum();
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
          onCancelMomentum={handleCancelMomentum}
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
