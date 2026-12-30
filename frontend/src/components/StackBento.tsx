import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CREDENTIALS,
  STACK_TILES,
  type CredentialIssuer,
  type CredentialItem,
  type StackTile,
  type StackTileSurface,
} from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './StackBento.css';

const REARRANGE_HOLD_MS = 300;
const REARRANGE_DRIFT_LIMIT_PX = 10;

interface DelayStyle extends CSSProperties {
  '--delay': string;
}

interface DragSession {
  tileId: string;
  pointerId: number;
  armed: boolean; // true only after long-press Haptic Touch activates rearrange mode (O-34)
  holdTimer: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  lastClientX: number;
  lastClientY: number;
  lastTime: number;
  vx: number;
  vy: number;
}

interface ReleaseSpring {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rafId: number;
  lastTime: number;
}

function surfaceClass(surface: StackTileSurface): string {
  switch (surface) {
    case 'glass':
      return 'bento-glass frosted-glass';
    case 'cream':
      return 'bento-cream';
    case 'coral':
      return 'bento-coral';
    default: {
      const _exhaustive: never = surface;
      return _exhaustive;
    }
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function IssuerLogo({ issuer }: { readonly issuer: CredentialIssuer }) {
  switch (issuer) {
    case 'cisco':
      return (
        <svg viewBox="0 0 36 24" fill="none" aria-hidden="true">
          <rect x="2" y="12" width="2.4" height="6" rx="1.2" fill="currentColor" />
          <rect x="6.5" y="8" width="2.4" height="10" rx="1.2" fill="currentColor" />
          <rect x="11" y="4" width="2.4" height="15" rx="1.2" fill="var(--accent-400)" />
          <rect x="15.5" y="9" width="2.4" height="9" rx="1.2" fill="currentColor" />
          <rect x="20" y="12" width="2.4" height="6" rx="1.2" fill="currentColor" />
          <rect x="24.5" y="8" width="2.4" height="10" rx="1.2" fill="currentColor" />
          <rect x="29" y="4" width="2.4" height="15" rx="1.2" fill="var(--accent-400)" />
          <rect x="33.5" y="11" width="2.4" height="7" rx="1.2" fill="currentColor" />
        </svg>
      );
    case 'datacamp':
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M7 5.5v17l9.5-5.6V11.1L7 5.5Z"
            stroke="var(--accent-400)"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 11.1 22 8v12l-5.5-3.1"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'nasa':
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="9.5" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M5 17.5C9.5 11 17 8.5 23.5 9.5"
            stroke="var(--accent-400)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M9.5 19.5 15 8.5l4 10"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="20.5" cy="17.5" r="1.3" fill="var(--accent-300)" />
        </svg>
      );
    case 'accenture':
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M8.5 7.5 19.5 14 8.5 20.5"
            stroke="var(--accent-400)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    default: {
      const _exhaustive: never = issuer;
      return _exhaustive;
    }
  }
}

function CredentialMiniCard({ cred }: { readonly cred: CredentialItem }) {
  const applyHover = (el: HTMLAnchorElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp((clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((clientY - rect.top) / rect.height, 0, 1);
    const tiltY = ((px - 0.5) * 16).toFixed(2);
    const tiltX = ((0.5 - py) * 16).toFixed(2);

    el.classList.add('is-active');
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--cred-scale', '1.07');
    el.style.setProperty('--cred-lift', '-8px');
    el.style.setProperty('--cred-tx', `${tiltX}deg`);
    el.style.setProperty('--cred-ty', `${tiltY}deg`);
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    applyHover(e.currentTarget, e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    e.currentTarget.classList.add('is-tilting');
    applyHover(e.currentTarget, e.clientX, e.clientY);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion()) return;
    const el = e.currentTarget;
    el.classList.remove('is-tilting');
    el.style.setProperty('--cred-scale', '0.93');
    el.style.setProperty('--cred-lift', '-1px');
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    applyHover(e.currentTarget, e.clientX, e.clientY);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    el.classList.remove('is-tilting', 'is-active');
    el.style.setProperty('--cred-scale', '1');
    el.style.setProperty('--cred-lift', '0px');
    el.style.setProperty('--cred-tx', '0deg');
    el.style.setProperty('--cred-ty', '0deg');
  };

  return (
    <a
      className="cred-mini-card"
      href={cred.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${cred.title} — ${cred.issuer} (${cred.date})`}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
    >
      <div className="cred-mini-top">
        <span className={`cred-squircle issuer-${cred.issuerKey}`} aria-hidden="true">
          <IssuerLogo issuer={cred.issuerKey} />
        </span>
        <svg
          className="cred-ext-arrow"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M7 17 17 7" />
          <path d="M7 7h10v10" />
        </svg>
      </div>
      <div className="cred-mini-body">
        <span className="cred-title">{cred.title}</span>
        <span className="cred-meta">
          {cred.issuer} / {cred.date}
        </span>
      </div>
    </a>
  );
}

export function StackBento() {
  const [tileOrder, setTileOrder] = useState<readonly StackTile[]>(() => [...STACK_TILES]);
  const [rearrangingId, setRearrangingId] = useState<string | null>(null);

  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const dragRef = useRef<DragSession | null>(null);
  const flipRectsRef = useRef<Map<string, DOMRect> | null>(null);
  const flipSpeedRef = useRef(0);
  const swapAnchorRef = useRef<{ tileId: string; prevLeft: number; prevTop: number } | null>(null);
  const springsRef = useRef<Map<string, ReleaseSpring>>(new Map());

  const cancelReleaseSpring = useCallback((tileId: string) => {
    const existing = springsRef.current.get(tileId);
    if (existing?.rafId) {
      window.cancelAnimationFrame(existing.rafId);
    }
    springsRef.current.delete(tileId);
  }, []);

  useEffect(() => {
    const springs = springsRef.current;
    return () => {
      if (dragRef.current?.holdTimer) {
        window.clearTimeout(dragRef.current.holdTimer);
      }
      delete document.body.dataset.stackRearranging;
      for (const sp of springs.values()) {
        if (sp.rafId) window.cancelAnimationFrame(sp.rafId);
      }
      springs.clear();
    };
  }, []);

  const resetCardStyle = useCallback((el: HTMLElement) => {
    el.classList.remove('is-tilting', 'is-pressed', 'is-dragging-puzzle', 'is-active');
    el.style.setProperty('--lift-y', '0px');
    el.style.setProperty('--card-scale', '1');
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--drag-x', '0px');
    el.style.setProperty('--drag-y', '0px');
    el.style.setProperty('--inner-x', '0px');
    el.style.setProperty('--inner-y', '0px');
  }, []);

  // FLIP velocity-scaled spring-overshoot choreography for displaced iOS widgets (O-30, O-34)
  useLayoutEffect(() => {
    const beforeMap = flipRectsRef.current;
    if (!beforeMap) return;
    flipRectsRef.current = null;

    const anchor = swapAnchorRef.current;
    swapAnchorRef.current = null;

    const drag = dragRef.current;
    if (anchor && drag && drag.tileId === anchor.tileId) {
      const draggedEl = cardRefs.current[anchor.tileId];
      if (draggedEl) {
        const nextRect = draggedEl.getBoundingClientRect();
        const slotDeltaX = nextRect.left - anchor.prevLeft;
        const slotDeltaY = nextRect.top - anchor.prevTop;
        drag.startX += slotDeltaX;
        drag.startY += slotDeltaY;
        drag.curX = drag.lastClientX - drag.startX;
        drag.curY = drag.lastClientY - drag.startY;
        draggedEl.style.setProperty('--drag-x', `${drag.curX.toFixed(2)}px`);
        draggedEl.style.setProperty('--drag-y', `${drag.curY.toFixed(2)}px`);
      }
    }

    if (prefersReducedMotion()) return;

    const speedBoost = clamp(flipSpeedRef.current / 1400, 0, 1);
    const overshoot = 0.08 + speedBoost * 0.08;

    for (const [id, before] of beforeMap.entries()) {
      if (drag && drag.armed && drag.tileId === id) continue;
      const el = cardRefs.current[id];
      if (!el || typeof el.animate !== 'function') continue;
      const after = el.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      el.animate(
        [
          { offset: 0, transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.03)` },
          {
            offset: 0.68,
            transform: `translate3d(${(-dx * overshoot).toFixed(1)}px, ${(-dy * overshoot).toFixed(1)}px, 0) scale(0.985)`,
          },
          { offset: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
        ],
        {
          duration: Math.round(420 - speedBoost * 60),
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        },
      );
    }
  }, [tileOrder]);

  const swapTilesById = useCallback((idA: string, idB: string, speedPxPerSec: number) => {
    const rects = new Map<string, DOMRect>();
    for (const [id, el] of Object.entries(cardRefs.current)) {
      if (el) rects.set(id, el.getBoundingClientRect());
    }
    flipRectsRef.current = rects;
    flipSpeedRef.current = speedPxPerSec;

    const elA = cardRefs.current[idA];
    if (elA) {
      const rA = elA.getBoundingClientRect();
      swapAnchorRef.current = { tileId: idA, prevLeft: rA.left, prevTop: rA.top };
    }

    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore browsers blocking haptic vibration.
      }
    }

    setTileOrder((prev) => {
      const idxA = prev.findIndex((t) => t.id === idA);
      const idxB = prev.findIndex((t) => t.id === idB);
      if (idxA === -1 || idxB === -1 || idxA === idxB) return prev;
      const next = [...prev];
      const temp = next[idxA];
      const target = next[idxB];
      if (!temp || !target) return prev;
      next[idxA] = target;
      next[idxB] = temp;
      return next;
    });
  }, []);

  const launchReleaseSpring = useCallback(
    (tileId: string, startX: number, startY: number, vx: number, vy: number) => {
      const el = cardRefs.current[tileId];
      if (!el) return;

      cancelReleaseSpring(tileId);
      if (prefersReducedMotion()) {
        resetCardStyle(el);
        return;
      }

      const sp: ReleaseSpring = {
        x: startX,
        y: startY,
        vx: clamp(vx, -2400, 2400),
        vy: clamp(vy, -2400, 2400),
        rafId: 0,
        lastTime: 0,
      };
      springsRef.current.set(tileId, sp);

      el.classList.remove('is-dragging-puzzle', 'is-pressed');
      el.classList.add('is-springing-back', 'is-active');

      const step = (now: number) => {
        const dt = sp.lastTime ? Math.min(0.032, (now - sp.lastTime) / 1000) : 0.016;
        sp.lastTime = now;

        sp.vx += (-sp.x * 290 - sp.vx * 15.5) * dt;
        sp.x += sp.vx * dt;
        sp.vy += (-sp.y * 290 - sp.vy * 15.5) * dt;
        sp.y += sp.vy * dt;

        const tiltY = clamp(sp.vx * 0.008, -12, 12);
        const tiltX = clamp(-sp.vy * 0.008, -12, 12);
        el.style.setProperty('--drag-x', `${sp.x.toFixed(2)}px`);
        el.style.setProperty('--drag-y', `${sp.y.toFixed(2)}px`);
        el.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
        el.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
        el.style.setProperty('--card-scale', '1');
        el.style.setProperty('--lift-y', '0px');

        const settled =
          Math.abs(sp.x) < 0.2 &&
          Math.abs(sp.vx) < 1.2 &&
          Math.abs(sp.y) < 0.2 &&
          Math.abs(sp.vy) < 1.2;

        if (settled) {
          el.classList.remove('is-springing-back');
          resetCardStyle(el);
          springsRef.current.delete(tileId);
          return;
        }

        sp.rafId = window.requestAnimationFrame(step);
      };

      sp.rafId = window.requestAnimationFrame(step);
    },
    [cancelReleaseSpring, resetCardStyle],
  );

  // Credentials-inspired 3D lively hover on idle stack tiles (O-34)
  const applyIdleHover = (card: HTMLElement, clientX: number, clientY: number) => {
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp((clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((clientY - rect.top) / rect.height, 0, 1);
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    card.style.setProperty('--lift-y', '-10px');
    card.style.setProperty('--card-scale', '1.055');
    card.style.setProperty('--tilt-x', `${((0.5 - py) * 22).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${((px - 0.5) * 22).toFixed(2)}deg`);
    card.style.setProperty('--inner-x', `${((px - 0.5) * 14).toFixed(2)}px`);
    card.style.setProperty('--inner-y', `${((py - 0.5) * 10).toFixed(2)}px`);
  };

  const handleTilePointerEnter = (tileId: string, e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion() || !isFinePointer() || dragRef.current) return;
    if (springsRef.current.has(tileId)) return;
    const card = e.currentTarget;
    card.classList.add('is-active');
    applyIdleHover(card, e.clientX, e.clientY);
  };

  const handleTilePointerDown = (tileId: string, e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || prefersReducedMotion()) return;
    cancelReleaseSpring(tileId);
    const card = e.currentTarget;
    card.classList.remove('is-tilting', 'is-springing-back');
    card.classList.add('is-pressed', 'is-active');
    card.style.setProperty('--card-scale', '0.95');
    card.style.setProperty('--lift-y', '-2px');

    const session: DragSession = {
      tileId,
      pointerId: e.pointerId,
      armed: false,
      holdTimer: 0,
      startX: e.clientX,
      startY: e.clientY,
      curX: 0,
      curY: 0,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      lastTime: performance.now(),
      vx: 0,
      vy: 0,
    };

    // Long-press Haptic Touch gate (~300ms hold, <10px drift) enters rearrange mode (O-34)
    session.holdTimer = window.setTimeout(() => {
      if (dragRef.current !== session) return;
      session.holdTimer = 0;
      session.armed = true;
      session.startX = session.lastClientX;
      session.startY = session.lastClientY;
      session.lastTime = performance.now();

      document.body.dataset.stackRearranging = 'true';
      setRearrangingId(tileId);

      if (typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(14);
        } catch {
          // Ignore browsers blocking haptic vibration.
        }
      }

      const el = cardRefs.current[tileId];
      if (el) {
        el.classList.remove('is-pressed', 'is-tilting');
        el.classList.add('is-dragging-puzzle', 'is-active');
        el.style.setProperty('--card-scale', '1.08');
        el.style.setProperty('--lift-y', '-12px');
        el.style.setProperty('--tilt-x', '0deg');
        el.style.setProperty('--tilt-y', '0deg');
        try {
          el.setPointerCapture(session.pointerId);
        } catch {
          // Ignore synthetic events without active pointer capture.
        }
      }
    }, REARRANGE_HOLD_MS);

    dragRef.current = session;
  };

  const handleTilePointerMove = (tileId: string, e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion()) return;
    const card = e.currentTarget;
    const drag = dragRef.current;

    if (drag && drag.tileId === tileId && drag.pointerId === e.pointerId) {
      if (!drag.armed) {
        // Quick movement cancels long-press so page swipe/scroll (O-33) takes over cleanly
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > REARRANGE_DRIFT_LIMIT_PX) {
          if (drag.holdTimer) {
            window.clearTimeout(drag.holdTimer);
            drag.holdTimer = 0;
          }
          dragRef.current = null;
          resetCardStyle(card);
          return;
        }
        drag.lastClientX = e.clientX;
        drag.lastClientY = e.clientY;
        return;
      }

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const now = performance.now();
      const dt = Math.max(0.006, (now - drag.lastTime) / 1000);
      const instVx = (e.clientX - drag.lastClientX) / dt;
      const instVy = (e.clientY - drag.lastClientY) / dt;
      drag.vx = drag.vx * 0.45 + instVx * 0.55;
      drag.vy = drag.vy * 0.45 + instVy * 0.55;
      drag.lastClientX = e.clientX;
      drag.lastClientY = e.clientY;
      drag.lastTime = now;
      drag.curX = dx;
      drag.curY = dy;

      const tiltY = clamp(drag.vx * 0.012, -14, 14);
      const tiltX = clamp(-drag.vy * 0.012, -14, 14);
      card.style.setProperty('--drag-x', `${dx.toFixed(2)}px`);
      card.style.setProperty('--drag-y', `${dy.toFixed(2)}px`);
      card.style.setProperty('--card-scale', '1.08');
      card.style.setProperty('--lift-y', '-12px');
      card.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);

      for (const [otherId, otherEl] of Object.entries(cardRefs.current)) {
        if (otherId === tileId || !otherEl) continue;
        const r = otherEl.getBoundingClientRect();
        if (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        ) {
          swapTilesById(tileId, otherId, Math.hypot(drag.vx, drag.vy));
          break;
        }
      }
      return;
    }

    if (!isFinePointer() || drag || springsRef.current.has(tileId)) return;
    card.classList.add('is-tilting', 'is-active');
    applyIdleHover(card, e.clientX, e.clientY);
  };

  const handleTilePointerUp = (tileId: string, e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.tileId !== tileId || drag.pointerId !== e.pointerId) return;
    if (drag.holdTimer) {
      window.clearTimeout(drag.holdTimer);
      drag.holdTimer = 0;
    }
    dragRef.current = null;
    delete document.body.dataset.stackRearranging;
    setRearrangingId(null);

    if (drag.armed) {
      launchReleaseSpring(tileId, drag.curX, drag.curY, drag.vx, drag.vy);
    } else {
      const card = e.currentTarget;
      card.classList.remove('is-pressed');
      if (isFinePointer() && !prefersReducedMotion()) {
        applyIdleHover(card, e.clientX, e.clientY);
      } else {
        resetCardStyle(card);
      }
    }
  };

  const handleTilePointerLeave = (tileId: string, e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (drag?.tileId === tileId) {
      if (drag.armed) return;
      if (drag.holdTimer) {
        window.clearTimeout(drag.holdTimer);
        drag.holdTimer = 0;
      }
      dragRef.current = null;
    }
    if (springsRef.current.has(tileId)) return;
    resetCardStyle(e.currentTarget);
  };

  const handleTileKeyDown = (index: number, e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const targetIdx =
      e.key === 'ArrowRight'
        ? (index + 1) % tileOrder.length
        : (index - 1 + tileOrder.length) % tileOrder.length;
    const current = tileOrder[index];
    const target = tileOrder[targetIdx];
    if (current && target) {
      swapTilesById(current.id, target.id, 600);
    }
  };

  const row1 = tileOrder.slice(0, 3);
  const row2 = tileOrder.slice(3, 5);

  const renderTile = (tile: StackTile, slotIndex: number) => {
    const delayStyle: DelayStyle = { '--delay': `${tile.delayMs}ms` };
    const isHeroSlot = slotIndex === 3;
    const isSiblingReceding = rearrangingId !== null && rearrangingId !== tile.id;
    return (
      <article
        key={tile.id}
        ref={(el) => {
          cardRefs.current[tile.id] = el;
        }}
        data-tile-id={tile.id}
        data-slot={slotIndex}
        tabIndex={0}
        aria-label={`${tile.label}: ${tile.items}. Hold briefly to rearrange, or press Arrow Left/Right to swap tile.`}
        className={`bento-card ${surfaceClass(tile.surface)} reveal${isSiblingReceding ? ' is-rearrange-sibling' : ''}`}
        style={delayStyle}
        onPointerEnter={(e) => handleTilePointerEnter(tile.id, e)}
        onPointerMove={(e) => handleTilePointerMove(tile.id, e)}
        onPointerDown={(e) => handleTilePointerDown(tile.id, e)}
        onPointerUp={(e) => handleTilePointerUp(tile.id, e)}
        onPointerCancel={(e) => handleTilePointerUp(tile.id, e)}
        onPointerLeave={(e) => handleTilePointerLeave(tile.id, e)}
        onKeyDown={(e) => handleTileKeyDown(slotIndex, e)}
      >
        <h3 className="stack-label">{tile.label}</h3>
        <p className={isHeroSlot ? 'stack-items-hero' : 'stack-items'}>{tile.items}</p>
      </article>
    );
  };

  const updateSurfaceSpot = (
    el: HTMLElement,
    clientX: number,
    clientY: number,
    litClass: string,
  ) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp((clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((clientY - rect.top) / rect.height, 0, 1);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.classList.add(litClass);
  };

  const clearSurfaceSpot = (el: HTMLElement, litClass: string) => {
    el.classList.remove(litClass);
  };

  return (
    <section className="stack-section" id="about" aria-labelledby="heading-stack">
      <div className="section-inner">
        <h2
          className="section-title stack-heading reveal"
          id="heading-stack"
          aria-label="my stack"
        >
          <KineticText text="my stack" maxHop={16} radius={150} />
        </h2>

        <div className="bento-stack">
          <div className="bento-row-1">{row1.map((tile, i) => renderTile(tile, i))}</div>
          <div className="bento-row-2">{row2.map((tile, i) => renderTile(tile, i + 3))}</div>

          <section
            className="bento-folder bento-glass frosted-glass reveal"
            aria-labelledby="heading-credentials"
            onPointerEnter={(e) =>
              updateSurfaceSpot(e.currentTarget, e.clientX, e.clientY, 'is-folder-lit')
            }
            onPointerMove={(e) =>
              updateSurfaceSpot(e.currentTarget, e.clientX, e.clientY, 'is-folder-lit')
            }
            onPointerLeave={(e) => clearSurfaceSpot(e.currentTarget, 'is-folder-lit')}
          >
            <span className="bento-folder-sheen" aria-hidden="true" />
            <div className="bento-wide-top">
              <h3 className="bento-wide-heading" id="heading-credentials">
                {CREDENTIALS.heading}
              </h3>
              <p className="bento-wide-meta">{CREDENTIALS.period}</p>
            </div>
            <div
              className="cred-folder-well"
              onPointerEnter={(e) =>
                updateSurfaceSpot(e.currentTarget, e.clientX, e.clientY, 'is-well-lit')
              }
              onPointerMove={(e) =>
                updateSurfaceSpot(e.currentTarget, e.clientX, e.clientY, 'is-well-lit')
              }
              onPointerLeave={(e) => clearSurfaceSpot(e.currentTarget, 'is-well-lit')}
            >
              <span className="cred-well-sheen" aria-hidden="true" />
              <div className="cred-folder-grid">
                {CREDENTIALS.items.map((cred) => (
                  <CredentialMiniCard key={cred.id} cred={cred} />
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
