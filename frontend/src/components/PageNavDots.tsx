import { useCallback, useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import './PageNavDots.css';

interface PageNavDotsProps {
  readonly activeIndex: number;
  readonly onSelectSection: (index: number) => void;
  readonly onOverscrollPull: (rawSignedDelta: number) => void;
  readonly onOverscrollRelease: () => void;
  readonly onCancelMomentum: () => void;
}

const LONG_PRESS_MS = 190;
const DRAG_THRESHOLD_PX = 6;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function PageNavDots({
  activeIndex,
  onSelectSection,
  onOverscrollPull,
  onOverscrollRelease,
  onCancelMomentum,
}: PageNavDotsProps) {
  const [scrubLabel, setScrubLabel] = useState<string | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const railRef = useRef<HTMLElement | null>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hoverRafRef = useRef(0);
  const hoverTargetScrollRef = useRef<number | null>(null);
  const suppressClickUntilRef = useRef(0);

  const dragRef = useRef({
    pointerId: -1,
    pressing: false,
    dragging: false,
    startY: 0,
    holdTimer: 0,
  });

  const stopHoverScrubLoop = useCallback(() => {
    if (hoverRafRef.current) {
      window.cancelAnimationFrame(hoverRafRef.current);
      hoverRafRef.current = 0;
    }
    hoverTargetScrollRef.current = null;
  }, []);

  const resetDotPhysics = useCallback(() => {
    const rail = railRef.current;
    if (rail) {
      rail.style.setProperty('--rail-s', '1');
      rail.style.setProperty('--rail-x', '0px');
    }
    for (const btn of dotRefs.current) {
      if (!btn) continue;
      btn.style.setProperty('--dot-s', '1');
      btn.style.setProperty('--dot-x', '0px');
    }
  }, []);

  useEffect(() => {
    const drag = dragRef.current;
    const onWheel = () => {
      stopHoverScrubLoop();
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      stopHoverScrubLoop();
      if (drag.holdTimer) {
        window.clearTimeout(drag.holdTimer);
      }
    };
  }, [stopHoverScrubLoop]);

  const applyDockMagnification = useCallback((clientY: number, boost: number) => {
    const rail = railRef.current;
    if (!rail || prefersReducedMotion()) return;
    rail.style.setProperty('--rail-s', boost > 1 ? '1.16' : '1.08');
    rail.style.setProperty('--rail-x', boost > 1 ? '-4px' : '-2px');

    for (let i = 0; i < dotRefs.current.length; i += 1) {
      const btn = dotRefs.current[i];
      if (!btn) continue;
      const rect = btn.getBoundingClientRect();
      const cy = rect.top + rect.height * 0.5;
      const dist = Math.abs(clientY - cy);
      const norm = clamp(1 - dist / 64, 0, 1);
      const eased = norm * norm * (3 - 2 * norm);
      const scale = 1 + eased * (0.48 * boost);
      const pullX = -eased * (5.5 * boost);
      btn.style.setProperty('--dot-s', scale.toFixed(4));
      btn.style.setProperty('--dot-x', `${pullX.toFixed(2)}px`);
    }
  }, []);

  const getRailRatio = useCallback((clientY: number) => {
    const rail = railRef.current;
    if (!rail) return { t: 0, overflowPx: 0 };
    const rect = rail.getBoundingClientRect();
    const pad = 14;
    const top = rect.top + pad;
    const bottom = rect.bottom - pad;
    const span = Math.max(1, bottom - top);
    if (clientY < top) {
      return { t: 0, overflowPx: clientY - top }; // negative -> top overscroll
    }
    if (clientY > bottom) {
      return { t: 1, overflowPx: clientY - bottom }; // positive -> bottom overscroll
    }
    return { t: clamp((clientY - top) / span, 0, 1), overflowPx: 0 };
  }, []);

  const indexFromRatio = (t: number) =>
    clamp(Math.round(t * (NAV_ITEMS.length - 1)), 0, NAV_ITEMS.length - 1);

  const startHoverScrubLoop = useCallback(() => {
    if (hoverRafRef.current || prefersReducedMotion()) return;
    const step = () => {
      const target = hoverTargetScrollRef.current;
      if (target === null) {
        hoverRafRef.current = 0;
        return;
      }
      const current = window.scrollY;
      const diff = target - current;
      if (Math.abs(diff) < 0.8) {
        window.scrollTo({ top: target, behavior: 'auto' });
        hoverRafRef.current = 0;
        return;
      }
      window.scrollTo({ top: current + diff * 0.22, behavior: 'auto' });
      hoverRafRef.current = window.requestAnimationFrame(step);
    };
    hoverRafRef.current = window.requestAnimationFrame(step);
  }, []);

  const activateDragScrub = useCallback(
    (pointerId: number, clientY: number) => {
      const drag = dragRef.current;
      if (drag.dragging) return;
      drag.dragging = true;
      setIsScrubbing(true);
      stopHoverScrubLoop();
      onCancelMomentum();

      if (typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(12);
        } catch {
          // Ignore browsers blocking haptic vibration.
        }
      }

      try {
        railRef.current?.setPointerCapture(pointerId);
      } catch {
        // Ignore synthetic events without active pointer capture.
      }

      applyDockMagnification(clientY, 1.35);
      const { t } = getRailRatio(clientY);
      const idx = indexFromRatio(t);
      setScrubLabel(NAV_ITEMS[idx]?.label ?? null);
    },
    [applyDockMagnification, getRailRatio, onCancelMomentum, stopHoverScrubLoop],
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
        const { t, overflowPx } = getRailRatio(e.clientY);
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: t * maxScroll, behavior: 'auto' });

        const idx = indexFromRatio(t);
        setScrubLabel(NAV_ITEMS[idx]?.label ?? null);
        onSelectSection(idx);

        if (overflowPx !== 0) {
          onOverscrollPull(overflowPx * 2.2);
        } else {
          onOverscrollPull(0);
        }
      }
      return;
    }

    // Fine-pointer hover-scrub across the 4-dot rail (O-32)
    if (!isFinePointer() || prefersReducedMotion()) return;
    applyDockMagnification(e.clientY, 1);
    const { t } = getRailRatio(e.clientY);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    onCancelMomentum();
    hoverTargetScrollRef.current = t * maxScroll;
    startHoverScrubLoop();

    const idx = indexFromRatio(t);
    setScrubLabel(NAV_ITEMS[idx]?.label ?? null);
  };

  const handleRailPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const drag = dragRef.current;
    drag.pointerId = e.pointerId;
    drag.pressing = true;
    drag.dragging = false;
    drag.startY = e.clientY;

    if (drag.holdTimer) window.clearTimeout(drag.holdTimer);
    drag.holdTimer = window.setTimeout(() => {
      drag.holdTimer = 0;
      if (drag.pressing && !drag.dragging) {
        activateDragScrub(e.pointerId, drag.startY);
      }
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

  const handleRailPointerLeave = () => {
    if (dragRef.current.dragging) return;
    stopHoverScrubLoop();
    setScrubLabel(null);
    resetDotPhysics();
  };

  const jumpToSection = (index: number) => {
    const safeIdx = clamp(index, 0, NAV_ITEMS.length - 1);
    const item = NAV_ITEMS[safeIdx];
    if (!item) return;
    onCancelMomentum();
    stopHoverScrubLoop();
    onSelectSection(safeIdx);
    document.getElementById(item.id)?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  const handleDotKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (index + 1) % NAV_ITEMS.length;
      dotRefs.current[next]?.focus();
      jumpToSection(next);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (index - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
      dotRefs.current[prev]?.focus();
      jumpToSection(prev);
    }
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
      onPointerLeave={handleRailPointerLeave}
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
            onKeyDown={(e) => handleDotKeyDown(idx, e)}
          >
            <span className="page-rail-pip" aria-hidden="true" />
          </button>
        );
      })}
    </nav>
  );
}
