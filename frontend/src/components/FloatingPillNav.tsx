import { useCallback, useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import './FloatingPillNav.css';

const SECTION_TO_INDEX: Readonly<Record<string, number>> = {
  home: 0,
  projects: 1,
  about: 2,
  experience: 2,
  contact: 3,
};

interface PillSpringState {
  x: number;
  vx: number;
  targetX: number;
  w: number;
  vw: number;
  targetW: number;
  rafId: number;
  lastTime: number;
}

interface ScrubState {
  pointerId: number;
  active: boolean;
  startX: number;
  lastClientX: number;
  lastTime: number;
  vx: number;
  currentX: number;
  currentW: number;
  targetIndex: number;
}

interface FloatingPillNavProps {
  readonly activeIndex?: number;
  readonly onActiveChange?: (index: number) => void;
}

export function FloatingPillNav({ activeIndex: controlledIndex, onActiveChange }: FloatingPillNavProps) {
  const [activeIndex, setActiveIndex] = useState(controlledIndex ?? 0);
  const [isStuck, setIsStuck] = useState(false);

  const navRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const activeIndexRef = useRef(0);
  const clickLockUntilRef = useRef(0);
  const suppressClickUntilRef = useRef(0);
  const scrubRef = useRef<ScrubState>({
    pointerId: -1,
    active: false,
    startX: 0,
    lastClientX: 0,
    lastTime: 0,
    vx: 0,
    currentX: 8,
    currentW: 103.5,
    targetIndex: 0,
  });
  const springRef = useRef<PillSpringState>({
    x: 8,
    vx: 0,
    targetX: 8,
    w: 103.5,
    vw: 0,
    targetW: 103.5,
    rafId: 0,
    lastTime: 0,
  });

  const measureTab = useCallback((index: number) => {
    const link = linkRefs.current[index] ?? linkRefs.current[0];
    return {
      x: link ? link.offsetLeft : 8,
      w: link ? link.offsetWidth : 103.5,
    };
  }, []);

  const applyIndicator = useCallback((x: number, w: number, vx: number) => {
    const indicator = indicatorRef.current;
    if (!indicator) return;
    const speed = Math.abs(vx);
    const stretchX = 1 + Math.min(0.13, speed * 0.0002);
    const squeezeY = 1 - Math.min(0.06, speed * 0.0001);
    indicator.style.width = `${w.toFixed(2)}px`;
    indicator.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${stretchX.toFixed(4)}, ${squeezeY.toFixed(4)})`;
  }, []);

  const snapIndicator = useCallback(
    (index: number) => {
      const spring = springRef.current;
      if (spring.rafId) {
        window.cancelAnimationFrame(spring.rafId);
        spring.rafId = 0;
      }
      const m = measureTab(index);
      spring.x = m.x;
      spring.targetX = m.x;
      spring.vx = 0;
      spring.w = m.w;
      spring.targetW = m.w;
      spring.vw = 0;
      applyIndicator(m.x, m.w, 0);
    },
    [applyIndicator, measureTab],
  );

  const animateToTab = useCallback(
    (index: number, notifyParent = true) => {
      const nextIndex = Math.max(0, Math.min(NAV_ITEMS.length - 1, index));
      const changed = nextIndex !== activeIndexRef.current;
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
      if (notifyParent && changed) {
        onActiveChange?.(nextIndex);
      }

      if (prefersReducedMotion()) {
        snapIndicator(nextIndex);
        return;
      }

      const m = measureTab(nextIndex);
      const spring = springRef.current;
      spring.targetX = m.x;
      spring.targetW = m.w;

      if (!spring.rafId && (changed || Math.abs(spring.targetX - spring.x) > 0.25)) {
        spring.lastTime = 0;
        const step = (now: number) => {
          const dt = spring.lastTime ? Math.min(0.032, (now - spring.lastTime) / 1000) : 0.016;
          spring.lastTime = now;

          // Underdamped spring (k=290, c=17.5 -> lively overshoot, crisp settle)
          const ax = (spring.targetX - spring.x) * 290 - spring.vx * 17.5;
          spring.vx += ax * dt;
          spring.x += spring.vx * dt;

          const aw = (spring.targetW - spring.w) * 260 - spring.vw * 21;
          spring.vw += aw * dt;
          spring.w += spring.vw * dt;

          const settled =
            Math.abs(spring.targetX - spring.x) < 0.15 &&
            Math.abs(spring.vx) < 0.5 &&
            Math.abs(spring.targetW - spring.w) < 0.15 &&
            Math.abs(spring.vw) < 0.5;

          if (settled) {
            spring.x = spring.targetX;
            spring.vx = 0;
            spring.w = spring.targetW;
            spring.vw = 0;
            spring.rafId = 0;
            spring.lastTime = 0;
            applyIndicator(spring.x, spring.w, 0);
            return;
          }

          applyIndicator(spring.x, spring.w, spring.vx);
          spring.rafId = window.requestAnimationFrame(step);
        };

        spring.rafId = window.requestAnimationFrame(step);
      }
    },
    [applyIndicator, measureTab, onActiveChange, snapIndicator],
  );

  useEffect(() => {
    if (controlledIndex !== undefined && controlledIndex !== activeIndexRef.current) {
      clickLockUntilRef.current = performance.now() + 650;
      animateToTab(controlledIndex, false);
    }
  }, [controlledIndex, animateToTab]);

  useEffect(() => {
    snapIndicator(0);

    const navEl = navRef.current;
    const resizeObserver =
      'ResizeObserver' in window && navEl
        ? new ResizeObserver(() => {
            snapIndicator(activeIndexRef.current);
          })
        : null;

    if (resizeObserver && navEl) {
      resizeObserver.observe(navEl);
    }

    const onScroll = () => {
      setIsStuck((window.scrollY || 0) > 95);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const sectionObserver =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => {
              if (performance.now() < clickLockUntilRef.current || scrubRef.current.active) return;
              for (const entry of entries) {
                const targetIndex = SECTION_TO_INDEX[entry.target.id];
                if (entry.isIntersecting && targetIndex !== undefined) {
                  animateToTab(targetIndex);
                }
              }
            },
            { rootMargin: '-32% 0px -52% 0px', threshold: 0 },
          )
        : null;

    if (sectionObserver) {
      for (const id of Object.keys(SECTION_TO_INDEX)) {
        const el = document.getElementById(id);
        if (el) sectionObserver.observe(el);
      }
    }

    const spring = springRef.current;
    return () => {
      resizeObserver?.disconnect();
      sectionObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (spring.rafId) window.cancelAnimationFrame(spring.rafId);
    };
  }, [animateToTab, snapIndicator]);

  // Horizontal pointer drag / scrub across the 4 pill tabs (O-18)
  const handleNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const scrub = scrubRef.current;
    scrub.pointerId = e.pointerId;
    scrub.active = false;
    scrub.startX = e.clientX;
    scrub.lastClientX = e.clientX;
    scrub.lastTime = performance.now();
    scrub.vx = 0;
    scrub.targetIndex = activeIndexRef.current;
  };

  const handleNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const scrub = scrubRef.current;
    const navEl = navRef.current;
    if (scrub.pointerId !== e.pointerId || !navEl) return;

    if (!scrub.active) {
      if (Math.abs(e.clientX - scrub.startX) < 6) return;
      scrub.active = true;
      navEl.classList.add('is-scrubbing');
      const spring = springRef.current;
      if (spring.rafId) {
        window.cancelAnimationFrame(spring.rafId);
        spring.rafId = 0;
      }
      try {
        navEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events without active pointer capture.
      }
    }

    const navRect = navEl.getBoundingClientRect();
    const first = measureTab(0);
    const last = measureTab(NAV_ITEMS.length - 1);
    const centerRel = e.clientX - navRect.left;

    // Find nearest tab to pointer X
    let nearestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < NAV_ITEMS.length; i += 1) {
      const m = measureTab(i);
      const dist = Math.abs(centerRel - (m.x + m.w / 2));
      if (dist < bestDist) {
        bestDist = dist;
        nearestIdx = i;
      }
    }

    const nearest = measureTab(nearestIdx);
    const minX = first.x;
    const maxX = last.x + last.w - nearest.w;
    const clampedX = Math.max(minX, Math.min(maxX, centerRel - nearest.w / 2));

    const now = performance.now();
    const dt = Math.max(0.008, (now - scrub.lastTime) / 1000);
    scrub.vx = (e.clientX - scrub.lastClientX) / dt;
    scrub.lastClientX = e.clientX;
    scrub.lastTime = now;
    scrub.currentX = clampedX;
    scrub.currentW = nearest.w;
    scrub.targetIndex = nearestIdx;

    if (nearestIdx !== activeIndexRef.current) {
      activeIndexRef.current = nearestIdx;
      setActiveIndex(nearestIdx);
      onActiveChange?.(nearestIdx);
    }

    applyIndicator(clampedX, nearest.w, prefersReducedMotion() ? 0 : scrub.vx * 0.4);
  };

  const finishScrub = (e: React.PointerEvent<HTMLElement>) => {
    const scrub = scrubRef.current;
    const navEl = navRef.current;
    if (scrub.pointerId !== e.pointerId) return;
    scrub.pointerId = -1;

    if (!scrub.active) return;
    scrub.active = false;
    navEl?.classList.remove('is-scrubbing');
    suppressClickUntilRef.current = performance.now() + 260;
    clickLockUntilRef.current = performance.now() + 780;

    const spring = springRef.current;
    spring.x = scrub.currentX;
    spring.w = scrub.currentW;
    spring.vx = prefersReducedMotion() ? 0 : Math.max(-720, Math.min(720, scrub.vx * 0.35));

    const targetIdx = scrub.targetIndex;
    animateToTab(targetIdx);

    const targetItem = NAV_ITEMS[targetIdx];
    if (targetItem) {
      document.getElementById(targetItem.id)?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  };

  const handleNavPointerEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    e.currentTarget.style.setProperty('--nav-scale', '1.045');
    e.currentTarget.style.setProperty('--nav-lift', '-3px');
  };

  const handleNavPointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--nav-scale', '1');
    e.currentTarget.style.setProperty('--nav-lift', '0px');
  };

  const handleLinkPointerEnter = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    e.currentTarget.style.setProperty('--link-lift', '-3px');
    e.currentTarget.style.setProperty('--link-scale', '1.12');
  };

  const handleLinkPointerLeave = (e: React.PointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.setProperty('--link-lift', '0px');
    e.currentTarget.style.setProperty('--link-scale', '1');
  };

  return (
    <div className="nav-sticky-shell">
      <nav
        ref={navRef}
        className={`pill-nav frosted-glass${isStuck ? ' is-stuck' : ''}`}
        aria-label="Primary"
        onPointerEnter={handleNavPointerEnter}
        onPointerLeave={handleNavPointerLeave}
        onPointerDown={handleNavPointerDown}
        onPointerMove={handleNavPointerMove}
        onPointerUp={finishScrub}
        onPointerCancel={finishScrub}
      >
        <span ref={indicatorRef} className="nav-indicator" aria-hidden="true" />
        {NAV_ITEMS.map((item, idx) => (
          <a
            key={item.id}
            ref={(el) => {
              linkRefs.current[idx] = el;
            }}
            href={item.href}
            className="nav-link"
            draggable={false}
            aria-current={activeIndex === idx ? 'page' : undefined}
            onPointerEnter={handleLinkPointerEnter}
            onPointerLeave={handleLinkPointerLeave}
            onClick={(e) => {
              if (performance.now() < suppressClickUntilRef.current) {
                e.preventDefault();
                return;
              }
              clickLockUntilRef.current = performance.now() + 750;
              animateToTab(idx);
            }}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
