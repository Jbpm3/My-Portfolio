import { useCallback, useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '../data/portfolio';
import { clamp, isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { SPRING_PRESETS, createChannel, useSpring } from '../lib/spring';
import './FloatingPillNav.css';

const SECTION_TO_INDEX: Readonly<Record<string, number>> = { home: 0, projects: 1, about: 2, experience: 2, contact: 3 };

export function FloatingPillNav({ activeIndex: controlledIndex, onActiveChange }: { readonly activeIndex?: number; readonly onActiveChange?: (index: number) => void }) {
  const [activeIndex, setActiveIndex] = useState(controlledIndex ?? 0);
  const [isStuck, setIsStuck] = useState(false);

  const navRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const activeIndexRef = useRef(0);
  const clickLockUntilRef = useRef(0);
  const suppressClickUntilRef = useRef(0);
  const scrubRef = useRef({ pointerId: -1, active: false, startX: 0, lastClientX: 0, lastTime: 0, vx: 0, currentX: 8, currentW: 103.5, targetIndex: 0 });

  const applyIndicator = useCallback((x: number, w: number, vx: number) => {
    const indicator = indicatorRef.current;
    if (!indicator) return;
    const speed = Math.abs(vx);
    indicator.style.width = `${w.toFixed(2)}px`;
    indicator.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${(1 + Math.min(0.13, speed * 0.0002)).toFixed(4)}, ${(1 - Math.min(0.06, speed * 0.0001)).toFixed(4)})`;
  }, []);

  const { ch, runner } = useSpring(
    () => ({ x: createChannel(8, SPRING_PRESETS.navX, 0.15, 0.5), w: createChannel(103.5, SPRING_PRESETS.navW, 0.15, 0.5) }),
    ({ x, w }) => applyIndicator(x.v, w.v, x.vel),
    undefined,
    ({ x, w }) => applyIndicator(x.v, w.v, 0),
  );

  const measureTab = useCallback((index: number) => {
    const link = linkRefs.current[index] ?? linkRefs.current[0];
    return { x: link ? link.offsetLeft : 8, w: link ? link.offsetWidth : 103.5 };
  }, []);

  const snapIndicator = useCallback((index: number) => {
    const m = measureTab(index);
    runner.snap([m.x, m.w]);
    applyIndicator(m.x, m.w, 0);
  }, [applyIndicator, measureTab, runner]);

  const animateToTab = useCallback((index: number, notifyParent = true) => {
    const nextIndex = clamp(index, 0, NAV_ITEMS.length - 1);
    const changed = nextIndex !== activeIndexRef.current;
    activeIndexRef.current = nextIndex;
    setActiveIndex(nextIndex);
    if (notifyParent && changed) onActiveChange?.(nextIndex);
    if (prefersReducedMotion()) { snapIndicator(nextIndex); return; }
    const m = measureTab(nextIndex);
    ch.x.target = m.x; ch.w.target = m.w;
    if (changed || Math.abs(ch.x.target - ch.x.v) > 0.25) runner.kick();
  }, [ch, measureTab, onActiveChange, runner, snapIndicator]);

  useEffect(() => {
    snapIndicator(0);
    const navEl = navRef.current;
    const ro = 'ResizeObserver' in window && navEl ? new ResizeObserver(() => snapIndicator(activeIndexRef.current)) : null;
    if (ro && navEl) ro.observe(navEl);
    const onScroll = () => setIsStuck((window.scrollY || 0) > 95);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          if (performance.now() < clickLockUntilRef.current || scrubRef.current.active) return;
          for (const entry of entries) {
            const idx = SECTION_TO_INDEX[entry.target.id];
            if (entry.isIntersecting && idx !== undefined) animateToTab(idx);
          }
        }, { rootMargin: '-32% 0px -52% 0px', threshold: 0 })
      : null;
    if (io) for (const id of Object.keys(SECTION_TO_INDEX)) { const el = document.getElementById(id); if (el) io.observe(el); }

    return () => { ro?.disconnect(); io?.disconnect(); window.removeEventListener('scroll', onScroll); };
  }, [animateToTab, snapIndicator]);

  useEffect(() => {
    if (controlledIndex !== undefined && controlledIndex !== activeIndexRef.current) {
      clickLockUntilRef.current = performance.now() + 650;
      animateToTab(controlledIndex, false);
    }
  }, [controlledIndex, animateToTab]);

  const finishScrub = (e: React.PointerEvent<HTMLElement>) => {
    const sc = scrubRef.current;
    if (sc.pointerId !== e.pointerId) return;
    sc.pointerId = -1;
    if (!sc.active) return;
    sc.active = false;
    navRef.current?.classList.remove('is-scrubbing');
    suppressClickUntilRef.current = performance.now() + 260;
    clickLockUntilRef.current = performance.now() + 780;
    ch.x.v = sc.currentX; ch.w.v = sc.currentW;
    ch.x.vel = prefersReducedMotion() ? 0 : clamp(sc.vx * 0.35, -720, 720);
    animateToTab(sc.targetIndex);
    const targetItem = NAV_ITEMS[sc.targetIndex];
    if (targetItem) document.getElementById(targetItem.id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <div className="nav-sticky-shell">
      <nav
        ref={navRef}
        className={`pill-nav frosted-glass${isStuck ? ' is-stuck' : ''}`}
        aria-label="Primary"
        onPointerEnter={(e) => { if (!prefersReducedMotion() && isFinePointer()) setVars(e.currentTarget, { '--nav-scale': '1.045', '--nav-lift': '-3px' }); }}
        onPointerLeave={(e) => setVars(e.currentTarget, { '--nav-scale': '1', '--nav-lift': '0px' })}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          Object.assign(scrubRef.current, { pointerId: e.pointerId, active: false, startX: e.clientX, lastClientX: e.clientX, lastTime: performance.now(), vx: 0, targetIndex: activeIndexRef.current });
        }}
        onPointerMove={(e) => {
          const sc = scrubRef.current;
          const navEl = navRef.current;
          if (sc.pointerId !== e.pointerId || !navEl) return;
          if (!sc.active) {
            if (Math.abs(e.clientX - sc.startX) < 6) return;
            sc.active = true; navEl.classList.add('is-scrubbing'); runner.stop();
            try { navEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
          }
          const relX = e.clientX - navEl.getBoundingClientRect().left;
          let nearestIdx = 0; let best = Infinity;
          for (let i = 0; i < NAV_ITEMS.length; i += 1) {
            const m = measureTab(i);
            const d = Math.abs(relX - (m.x + m.w / 2));
            if (d < best) { best = d; nearestIdx = i; }
          }
          const first = measureTab(0); const last = measureTab(NAV_ITEMS.length - 1); const nearest = measureTab(nearestIdx);
          const clampedX = clamp(relX - nearest.w / 2, first.x, last.x + last.w - nearest.w);
          const now = performance.now();
          sc.vx = (e.clientX - sc.lastClientX) / Math.max(0.008, (now - sc.lastTime) / 1000);
          sc.lastClientX = e.clientX; sc.lastTime = now; sc.currentX = clampedX; sc.currentW = nearest.w; sc.targetIndex = nearestIdx;
          if (nearestIdx !== activeIndexRef.current) { activeIndexRef.current = nearestIdx; setActiveIndex(nearestIdx); onActiveChange?.(nearestIdx); }
          applyIndicator(clampedX, nearest.w, prefersReducedMotion() ? 0 : sc.vx * 0.4);
        }}
        onPointerUp={finishScrub}
        onPointerCancel={finishScrub}
      >
        <span ref={indicatorRef} className="nav-indicator" aria-hidden="true" />
        {NAV_ITEMS.map((item, idx) => (
          <a
            key={item.id}
            ref={(el) => { linkRefs.current[idx] = el; }}
            href={item.href}
            className="nav-link"
            draggable={false}
            aria-current={activeIndex === idx ? 'page' : undefined}
            onPointerEnter={(e) => { if (!prefersReducedMotion() && isFinePointer()) setVars(e.currentTarget, { '--link-lift': '-3px', '--link-scale': '1.12' }); }}
            onPointerLeave={(e) => setVars(e.currentTarget, { '--link-lift': '0px', '--link-scale': '1' })}
            onClick={(e) => {
              if (performance.now() < suppressClickUntilRef.current) { e.preventDefault(); return; }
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
