import { useCallback, useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '../data/portfolio';
import { clamp, hapticTap, isFinePointer, prefersReducedMotion } from '../lib/motion';
import { getRailRatio, indexFromRatio } from '../lib/uiHelpers';
import './PageNavDots.css';

interface PageNavDotsProps {
  readonly activeIndex: number;
  readonly onSelectSection: (index: number) => void;
  readonly onOverscrollPull: (rawSignedDelta: number) => void;
  readonly onOverscrollRelease: () => void;
}

const LONG_PRESS_MS = 190;
const DRAG_THRESHOLD_PX = 6;

export function PageNavDots({
  activeIndex,
  onSelectSection,
  onOverscrollPull,
  onOverscrollRelease,
}: PageNavDotsProps) {
  const [scrubLabel, setScrubLabel] = useState<string | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const railRef = useRef<HTMLElement | null>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hoverRafRef = useRef(0);
  const hoverTargetScrollRef = useRef<number | null>(null);
  const suppressClickUntilRef = useRef(0);
  const dragRef = useRef({ pointerId: -1, pressing: false, dragging: false, startY: 0, holdTimer: 0 });

  const stopHoverScrubLoop = useCallback(() => {
    if (hoverRafRef.current) {
      window.cancelAnimationFrame(hoverRafRef.current);
      hoverRafRef.current = 0;
    }
    hoverTargetScrollRef.current = null;
  }, []);

  const resetDotPhysics = useCallback(() => {
    railRef.current?.style.setProperty('--rail-s', '1');
    railRef.current?.style.setProperty('--rail-x', '0px');
    for (const btn of dotRefs.current) {
      btn?.style.setProperty('--dot-s', '1');
      btn?.style.setProperty('--dot-x', '0px');
    }
  }, []);

  useEffect(() => {
    const drag = dragRef.current;
    const onWheel = () => stopHoverScrubLoop();
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      stopHoverScrubLoop();
      if (drag.holdTimer) window.clearTimeout(drag.holdTimer);
    };
  }, [stopHoverScrubLoop]);

  const applyDockMagnification = useCallback((clientY: number, boost: number) => {
    const rail = railRef.current;
    if (!rail || prefersReducedMotion()) return;
    rail.style.setProperty('--rail-s', boost > 1 ? '1.16' : '1.08');
    rail.style.setProperty('--rail-x', boost > 1 ? '-4px' : '-2px');

    for (const btn of dotRefs.current) {
      if (!btn) continue;
      const rect = btn.getBoundingClientRect();
      const norm = clamp(1 - Math.abs(clientY - (rect.top + rect.height * 0.5)) / 64, 0, 1);
      const eased = norm * norm * (3 - 2 * norm);
      btn.style.setProperty('--dot-s', (1 + eased * (0.48 * boost)).toFixed(4));
      btn.style.setProperty('--dot-x', `${(-eased * (5.5 * boost)).toFixed(2)}px`);
    }
  }, []);

  const measureRatio = useCallback((clientY: number) => {
    const rail = railRef.current;
    if (!rail) return { t: 0, overflowPx: 0 };
    const rect = rail.getBoundingClientRect();
    return getRailRatio(clientY, rect.top, rect.bottom, 14);
  }, []);

  const startHoverScrubLoop = useCallback(() => {
    if (hoverRafRef.current || prefersReducedMotion()) return;
    const step = () => {
      const target = hoverTargetScrollRef.current;
      if (target === null) {
        hoverRafRef.current = 0;
        return;
      }
      const diff = target - window.scrollY;
      if (Math.abs(diff) < 0.8) {
        window.scrollTo({ top: target, behavior: 'instant' });
        hoverRafRef.current = 0;
        return;
      }
      window.scrollTo({ top: window.scrollY + diff * 0.22, behavior: 'instant' });
      hoverRafRef.current = window.requestAnimationFrame(step);
    };
    hoverRafRef.current = window.requestAnimationFrame(step);
  }, []);

  const activateDragScrub = useCallback(
    (pointerId: number, clientY: number) => {
      if (dragRef.current.dragging) return;
      dragRef.current.dragging = true;
      setIsScrubbing(true);
      stopHoverScrubLoop();
      hapticTap(12);
      try {
        railRef.current?.setPointerCapture(pointerId);
      } catch {
        // Ignore synthetic events without active pointer capture.
      }
      applyDockMagnification(clientY, 1.35);
      const idx = indexFromRatio(measureRatio(clientY).t, NAV_ITEMS.length);
      setScrubLabel(NAV_ITEMS[idx]?.label ?? null);
    },
    [applyDockMagnification, measureRatio, stopHoverScrubLoop],
  );

  const handleRailPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (drag.pressing && drag.pointerId === e.pointerId) {
      if (!drag.dragging && Math.abs(e.clientY - drag.startY) >= DRAG_THRESHOLD_PX) {
        if (drag.holdTimer) {
          window.clearTimeout(drag.holdTimer);
          drag.holdTimer = 0;
        }
        activateDragScrub(e.pointerId, e.clientY);
      }
      if (drag.dragging) {
        applyDockMagnification(e.clientY, 1.35);
        const { t, overflowPx } = measureRatio(e.clientY);
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: t * maxScroll, behavior: 'instant' });
        const idx = indexFromRatio(t, NAV_ITEMS.length);
        setScrubLabel(NAV_ITEMS[idx]?.label ?? null);
        onSelectSection(idx);
        onOverscrollPull(overflowPx !== 0 ? overflowPx * 2.2 : 0);
      }
      return;
    }

    if (!isFinePointer() || prefersReducedMotion()) return;
    applyDockMagnification(e.clientY, 1);
    const { t } = measureRatio(e.clientY);
    hoverTargetScrollRef.current = t * Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    startHoverScrubLoop();
    setScrubLabel(NAV_ITEMS[indexFromRatio(t, NAV_ITEMS.length)]?.label ?? null);
  };

  const handleRailPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const drag = dragRef.current;
    Object.assign(drag, { pointerId: e.pointerId, pressing: true, dragging: false, startY: e.clientY });
    if (drag.holdTimer) window.clearTimeout(drag.holdTimer);
    drag.holdTimer = window.setTimeout(() => {
      drag.holdTimer = 0;
      if (drag.pressing && !drag.dragging) activateDragScrub(e.pointerId, drag.startY);
    }, LONG_PRESS_MS);
  };

  const finishRailPointer = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId !== e.pointerId) return;
    if (drag.holdTimer) {
      window.clearTimeout(drag.holdTimer);
      drag.holdTimer = 0;
    }
    const wasDragging = drag.dragging;
    drag.pressing = false;
    drag.dragging = false;
    drag.pointerId = -1;

    if (wasDragging) {
      suppressClickUntilRef.current = performance.now() + 260;
      setIsScrubbing(false);
      onOverscrollRelease();
      if (!isFinePointer()) {
        setScrubLabel(null);
        resetDotPhysics();
      } else {
        applyDockMagnification(e.clientY, 1);
      }
    }
  };

  const jumpToSection = (index: number) => {
    const safeIdx = clamp(index, 0, NAV_ITEMS.length - 1);
    const item = NAV_ITEMS[safeIdx];
    if (!item) return;
    stopHoverScrubLoop();
    onSelectSection(safeIdx);
    document.getElementById(item.id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <nav
      ref={railRef}
      className={`page-rail frosted-glass${isScrubbing ? ' is-scrubbing' : ''}`}
      aria-label="Page sections"
      onPointerDown={handleRailPointerDown}
      onPointerMove={handleRailPointerMove}
      onPointerUp={finishRailPointer}
      onPointerCancel={finishRailPointer}
      onPointerLeave={() => {
        if (dragRef.current.dragging) return;
        stopHoverScrubLoop();
        setScrubLabel(null);
        resetDotPhysics();
      }}
    >
      {scrubLabel && (
        <span className="page-rail-label" aria-hidden="true">
          {scrubLabel}
        </span>
      )}
      {NAV_ITEMS.map((item, idx) => {
        const isActive = activeIndex === idx;
        return (
          <button
            key={item.id}
            ref={(el) => {
              dotRefs.current[idx] = el;
            }}
            type="button"
            className={`page-rail-dot${isActive ? ' is-active' : ''}`}
            aria-label={`Jump to ${item.label}`}
            aria-current={isActive ? 'location' : undefined}
            onClick={(e) => {
              if (performance.now() < suppressClickUntilRef.current) {
                e.preventDefault();
                return;
              }
              jumpToSection(idx);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const delta = e.key === 'ArrowDown' ? 1 : -1;
                const next = (idx + delta + NAV_ITEMS.length) % NAV_ITEMS.length;
                dotRefs.current[next]?.focus();
                jumpToSection(next);
              }
            }}
          >
            <span className="page-rail-pip" aria-hidden="true" />
          </button>
        );
      })}
    </nav>
  );
}
