import { type CSSProperties, useCallback, useEffect, useRef } from 'react';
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

interface DelayStyle extends CSSProperties {
  '--delay': string;
}

interface TileSpring {
  s: number;
  vs: number;
  ts: number;
  lift: number;
  vlift: number;
  tlift: number;
  rx: number;
  vrx: number;
  trx: number;
  ry: number;
  vry: number;
  try: number;
  ix: number;
  iy: number;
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

  const resetCard = (el: HTMLAnchorElement) => {
    el.classList.remove('is-tilting', 'is-active');
    el.style.setProperty('--cred-scale', '1');
    el.style.setProperty('--cred-lift', '0px');
    el.style.setProperty('--cred-tx', '0deg');
    el.style.setProperty('--cred-ty', '0deg');
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion()) return;
    if (isFinePointer()) {
      applyHover(e.currentTarget, e.clientX, e.clientY);
      return;
    }
    resetCard(e.currentTarget);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLAnchorElement>) => {
    resetCard(e.currentTarget);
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
      onPointerCancel={handlePointerLeave}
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

function StackFidgetTile({ tile }: { readonly tile: StackTile }) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const hoveringRef = useRef(false);
  const pressedRef = useRef(false);
  const pressOriginRef = useRef({ px: 0.5, py: 0.5 });
  const popTimerRef = useRef(0);
  const springRef = useRef<TileSpring>({
    s: 1,
    vs: 0,
    ts: 1,
    lift: 0,
    vlift: 0,
    tlift: 0,
    rx: 0,
    vrx: 0,
    trx: 0,
    ry: 0,
    vry: 0,
    try: 0,
    ix: 0,
    iy: 0,
    rafId: 0,
    lastTime: 0,
  });

  const applySpring = useCallback(() => {
    const el = btnRef.current;
    const sp = springRef.current;
    if (!el) return;
    el.style.setProperty('--card-scale', sp.s.toFixed(4));
    el.style.setProperty('--lift-y', `${sp.lift.toFixed(2)}px`);
    el.style.setProperty('--tilt-x', `${sp.rx.toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${sp.ry.toFixed(2)}deg`);
    el.style.setProperty('--inner-x', `${sp.ix.toFixed(2)}px`);
    el.style.setProperty('--inner-y', `${sp.iy.toFixed(2)}px`);
  }, []);

  useEffect(() => {
    const sp = springRef.current;
    return () => {
      if (sp.rafId) window.cancelAnimationFrame(sp.rafId);
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    };
  }, []);

  const kickSpring = useCallback(() => {
    const sp = springRef.current;
    if (prefersReducedMotion()) {
      sp.s = 1;
      sp.vs = 0;
      sp.ts = 1;
      sp.lift = 0;
      sp.vlift = 0;
      sp.tlift = 0;
      sp.rx = 0;
      sp.vrx = 0;
      sp.trx = 0;
      sp.ry = 0;
      sp.vry = 0;
      sp.try = 0;
      sp.ix = 0;
      sp.iy = 0;
      applySpring();
      return;
    }

    if (sp.rafId) return;
    sp.lastTime = 0;

    const step = (now: number) => {
      const dt = sp.lastTime ? Math.min(0.032, (now - sp.lastTime) / 1000) : 0.016;
      sp.lastTime = now;

      // Calibrated iOS-tactile spring (zeta ~ 0.55: single crisp elastic bounce + smooth settle)
      sp.vs += ((sp.ts - sp.s) * 280 - sp.vs * 18.5) * dt;
      sp.s += sp.vs * dt;
      sp.vlift += ((sp.tlift - sp.lift) * 280 - sp.vlift * 18.5) * dt;
      sp.lift += sp.vlift * dt;
      sp.vrx += ((sp.trx - sp.rx) * 280 - sp.vrx * 18.5) * dt;
      sp.rx += sp.vrx * dt;
      sp.vry += ((sp.try - sp.ry) * 280 - sp.vry * 18.5) * dt;
      sp.ry += sp.vry * dt;

      const settled =
        Math.abs(sp.ts - sp.s) < 0.0008 &&
        Math.abs(sp.vs) < 0.008 &&
        Math.abs(sp.tlift - sp.lift) < 0.06 &&
        Math.abs(sp.vlift) < 0.4 &&
        Math.abs(sp.trx - sp.rx) < 0.05 &&
        Math.abs(sp.vrx) < 0.3 &&
        Math.abs(sp.try - sp.ry) < 0.05 &&
        Math.abs(sp.vry) < 0.3;

      if (settled) {
        sp.s = sp.ts;
        sp.vs = 0;
        sp.lift = sp.tlift;
        sp.vlift = 0;
        sp.rx = sp.trx;
        sp.vrx = 0;
        sp.ry = sp.try;
        sp.vry = 0;
        sp.rafId = 0;
        sp.lastTime = 0;
        applySpring();
        if (!hoveringRef.current) {
          btnRef.current?.classList.remove('is-active');
        }
        return;
      }

      applySpring();
      sp.rafId = window.requestAnimationFrame(step);
    };

    sp.rafId = window.requestAnimationFrame(step);
  }, [applySpring]);

  const setHoverTargets = (el: HTMLButtonElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp((clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((clientY - rect.top) / rect.height, 0, 1);
    pressOriginRef.current = { px, py };
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    const sp = springRef.current;
    sp.ts = 1.028;
    sp.tlift = -5;
    sp.trx = (0.5 - py) * 8;
    sp.try = (px - 0.5) * 8;
    sp.ix = (px - 0.5) * 6;
    sp.iy = (py - 0.5) * 4;
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    hoveringRef.current = true;
    e.currentTarget.classList.add('is-active');
    setHoverTargets(e.currentTarget, e.clientX, e.clientY);
    kickSpring();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    hoveringRef.current = true;
    e.currentTarget.classList.add('is-active');
    if (pressedRef.current) return;
    setHoverTargets(e.currentTarget, e.clientX, e.clientY);
    kickSpring();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || prefersReducedMotion()) return;
    pressedRef.current = true;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (rect.width && rect.height) {
      const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      pressOriginRef.current = { px, py };
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    }
    el.classList.add('is-active');
    const { px, py } = pressOriginRef.current;
    const sp = springRef.current;
    // Tactile corner-aware press squish
    sp.ts = 0.965;
    sp.tlift = 1;
    sp.vs = -0.6;
    sp.vlift = 14;
    sp.trx = (py - 0.5) * 6;
    sp.try = (0.5 - px) * 6;
    kickSpring();
  };

  const releasePress = () => {
    if (!pressedRef.current) return;
    pressedRef.current = false;
    const sp = springRef.current;
    if (hoveringRef.current && isFinePointer()) {
      const { px, py } = pressOriginRef.current;
      sp.ts = 1.028;
      sp.tlift = -5;
      sp.trx = (0.5 - py) * 8;
      sp.try = (px - 0.5) * 8;
    } else {
      sp.ts = 1;
      sp.tlift = 0;
      sp.trx = 0;
      sp.try = 0;
    }
    kickSpring();
  };

  const triggerBouncePop = () => {
    pressedRef.current = false;
    if (prefersReducedMotion()) return;
    const el = btnRef.current;
    if (!el) return;
    el.classList.add('is-active', 'is-popped');
    if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    popTimerRef.current = window.setTimeout(() => {
      popTimerRef.current = 0;
      el.classList.remove('is-popped');
    }, 300);

    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore browsers blocking haptic vibration.
      }
    }

    const { px, py } = pressOriginRef.current;
    const sp = springRef.current;
    const isHovering = hoveringRef.current && isFinePointer();
    sp.ts = isHovering ? 1.028 : 1;
    sp.tlift = isHovering ? -5 : 0;
    sp.trx = isHovering ? (0.5 - py) * 8 : 0;
    sp.try = isHovering ? (px - 0.5) * 8 : 0;
    sp.vs = clamp(sp.vs + 1.45, 1.35, 2.2);
    sp.vlift = clamp(sp.vlift - 70, -110, -65);
    const tiltDirX = Math.abs(0.5 - py) > 0.08 ? 0.5 - py : 0.35;
    const tiltDirY = Math.abs(px - 0.5) > 0.08 ? px - 0.5 : 0.35;
    sp.vrx = clamp(sp.vrx + tiltDirX * 36, -55, 55);
    sp.vry = clamp(sp.vry + tiltDirY * 36, -55, 55);
    kickSpring();
  };

  const handlePointerLeave = () => {
    hoveringRef.current = false;
    pressedRef.current = false;
    const sp = springRef.current;
    sp.ts = 1;
    sp.tlift = 0;
    sp.trx = 0;
    sp.try = 0;
    sp.ix = 0;
    sp.iy = 0;
    kickSpring();
  };

  const delayStyle: DelayStyle = { '--delay': `${tile.delayMs}ms` };

  return (
    <button
      ref={btnRef}
      type="button"
      data-tile-id={tile.id}
      className={`bento-card ${surfaceClass(tile.surface)} reveal`}
      style={delayStyle}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={releasePress}
      onPointerCancel={releasePress}
      onPointerLeave={handlePointerLeave}
      onClick={triggerBouncePop}
    >
      <span className="stack-label">{tile.label}</span>
      <span className={tile.hero ? 'stack-items-hero' : 'stack-items'}>{tile.items}</span>
    </button>
  );
}

export function StackBento() {
  const row1 = STACK_TILES.filter((t) => t.row === 1);
  const row2 = STACK_TILES.filter((t) => t.row === 2);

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
          <div className="bento-row-1">
            {row1.map((tile) => (
              <StackFidgetTile key={tile.id} tile={tile} />
            ))}
          </div>
          <div className="bento-row-2">
            {row2.map((tile) => (
              <StackFidgetTile key={tile.id} tile={tile} />
            ))}
          </div>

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
