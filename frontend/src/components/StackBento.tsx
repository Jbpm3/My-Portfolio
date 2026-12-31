import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { CREDENTIALS, PROFILE, STACK_TILES, type CredentialItem, type StackTile, type StackTileSurface } from '../data/portfolio';
import { clamp, hapticTap, isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { createSurfaceMotion, normalizePointer } from '../lib/pointerEffects';
import { applyStackClickImpulse, createStackTileChannels, useSpring } from '../lib/spring';
import { GitHubContributions } from './GitHubContributions';
import { ChevronMarkerIcon, ExternalArrowIcon, IssuerLogo } from './Icons';
import { KineticText } from './KineticText';
import './StackBento.css';

interface DelayStyle extends CSSProperties { '--delay': string }

const BRIEF_SHINE_INTERVAL_MS = 4500;
const BRIEF_SHINE_DURATION_MS = 1200;

function surfaceClass(surface: StackTileSurface): string {
  switch (surface) {
    case 'glass': return 'bento-glass frosted-glass';
    case 'cream': return 'bento-cream';
    case 'coral': return 'bento-coral';
    default: { const _e: never = surface; return _e; }
  }
}

const credCardMotion = createSurfaceMotion<HTMLAnchorElement>({
  scaleVar: '--cred-scale', liftVar: '--cred-lift', txVar: '--cred-tx', tyVar: '--cred-ty', sheenVars: ['--mx', '--my'],
  hoverScale: 1.07, hoverLiftPx: -8, tiltDeg: 16, pressScale: 0.93, pressLiftPx: -1, activeClass: 'is-active', tiltingClass: 'is-tilting',
});

function CredentialMiniCard({ cred }: { readonly cred: CredentialItem }) {
  return (
    <a className="cred-mini-card" href={cred.url} target="_blank" rel="noopener noreferrer" aria-label={`${cred.title} — ${cred.issuer} (${cred.date})`} {...credCardMotion}>
      <div className="cred-mini-top">
        <span className={`cred-squircle issuer-${cred.issuerKey}`} aria-hidden="true"><IssuerLogo issuer={cred.issuerKey} /></span>
        <ExternalArrowIcon size={16} className="cred-ext-arrow" />
      </div>
      <div className="cred-mini-body">
        <span className="cred-title">{cred.title}</span>
        <span className="cred-meta">{cred.issuer} / {cred.date}</span>
      </div>
    </a>
  );
}

function AboutBriefCard() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hoveringRef = useRef(false);
  const visibleRef = useRef(false);
  const waveRafRef = useRef(0);
  const popTimersRef = useRef<Map<string, number>>(new Map());

  const clearWave = useCallback(() => {
    if (waveRafRef.current) {
      window.cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = 0;
    }
    btnRefs.current.forEach((b) => b?.style.setProperty('--bshine', '0'));
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || prefersReducedMotion()) return;

    const runWave = () => {
      clearWave();
      if (hoveringRef.current || document.hidden || !visibleRef.current || prefersReducedMotion()) return;
      const btns = btnRefs.current.filter((b): b is HTMLButtonElement => b !== null);
      if (!btns.length) return;

      const start = performance.now();
      const step = (now: number) => {
        if (hoveringRef.current || document.hidden || !visibleRef.current || prefersReducedMotion()) {
          clearWave();
          return;
        }
        const p = (now - start) / BRIEF_SHINE_DURATION_MS;
        if (p >= 1) {
          clearWave();
          return;
        }
        const center = -0.7 + p * (btns.length + 1.4);
        btns.forEach((b, i) => {
          const d = (i - center) / 0.85;
          const v = Math.exp(-0.5 * d * d);
          b.style.setProperty('--bshine', v < 0.01 ? '0' : v.toFixed(3));
        });
        waveRafRef.current = window.requestAnimationFrame(step);
      };
      waveRafRef.current = window.requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        visibleRef.current = Boolean(entry?.isIntersecting);
        if (!visibleRef.current) clearWave();
      },
      { threshold: 0.15 },
    );
    observer.observe(card);

    const onVisibility = () => {
      if (document.hidden) clearWave();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const initialTimer = window.setTimeout(runWave, 700);
    const intervalId = window.setInterval(runWave, BRIEF_SHINE_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
      clearWave();
    };
  }, [clearWave]);

  useEffect(() => {
    const timers = popTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const resetBullet = (el: HTMLButtonElement) => {
    setVars(el, { '--bx': '0px', '--by': '0px', '--bs': '1' });
  };

  return (
    <div
      ref={cardRef}
      className="about-intro-card frosted-glass reveal"
      style={{ '--delay': '60ms' } as DelayStyle}
      onPointerMove={(e) => {
        if (prefersReducedMotion() || !isFinePointer()) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const { px, py } = normalizePointer(e.clientX, e.clientY, r);
        setVars(e.currentTarget, {
          '--mx': `${(px * 100).toFixed(1)}%`,
          '--my': `${(py * 100).toFixed(1)}%`,
          '--tx': `${((0.5 - py) * 3.5).toFixed(2)}deg`,
          '--ty': `${((px - 0.5) * 3.5).toFixed(2)}deg`,
        });
        e.currentTarget.classList.add('is-lit');
      }}
      onPointerLeave={(e) => {
        setVars(e.currentTarget, { '--tx': '0deg', '--ty': '0deg' });
        e.currentTarget.classList.remove('is-lit');
      }}
    >
      <ul className="about-bullets" aria-label="About summary">
        {PROFILE.aboutBrief.map((item, idx) => {
          const isSelected = selectedId === item.id;
          return (
            <li key={item.id}>
              <button
                ref={(el) => { btnRefs.current[idx] = el; }}
                type="button"
                className={`about-bullet-btn${isSelected ? ' is-selected' : ''}`}
                aria-pressed={isSelected}
                onPointerEnter={() => {
                  if (!isFinePointer()) return;
                  hoveringRef.current = true;
                  clearWave();
                }}
                onPointerMove={(e) => {
                  if (prefersReducedMotion() || !isFinePointer()) return;
                  hoveringRef.current = true;
                  const r = e.currentTarget.getBoundingClientRect();
                  if (!r.width || !r.height) return;
                  const { px, py } = normalizePointer(e.clientX, e.clientY, r);
                  setVars(e.currentTarget, {
                    '--bmx': `${(px * 100).toFixed(1)}%`,
                    '--bmy': `${(py * 100).toFixed(1)}%`,
                    '--bx': `${((px - 0.5) * 8).toFixed(2)}px`,
                    '--by': `${((py - 0.5) * 5 - 3).toFixed(2)}px`,
                    '--bs': '1.035',
                  });
                }}
                onPointerLeave={(e) => {
                  hoveringRef.current = false;
                  resetBullet(e.currentTarget);
                }}
                onPointerDown={(e) => {
                  if (e.button !== 0 || prefersReducedMotion()) return;
                  e.currentTarget.style.setProperty('--bs', '0.94');
                }}
                onPointerUp={(e) => {
                  if (e.pointerType !== 'mouse') resetBullet(e.currentTarget);
                }}
                onPointerCancel={(e) => {
                  hoveringRef.current = false;
                  resetBullet(e.currentTarget);
                }}
                onClick={(e) => {
                  const el = e.currentTarget;
                  hapticTap(8);
                  setSelectedId((prev) => (prev === item.id ? null : item.id));
                  if (prefersReducedMotion()) return;
                  el.classList.add('is-popping');
                  el.style.setProperty('--bs', '1.08');
                  const prevTimer = popTimersRef.current.get(item.id);
                  if (prevTimer) window.clearTimeout(prevTimer);
                  const nextTimer = window.setTimeout(() => {
                    el.style.setProperty('--bs', hoveringRef.current && isFinePointer() ? '1.035' : '1');
                    el.classList.remove('is-popping');
                    popTimersRef.current.delete(item.id);
                  }, 220);
                  popTimersRef.current.set(item.id, nextTimer);
                }}
              >
                <span className="about-bullet-marker" aria-hidden="true">
                  <ChevronMarkerIcon size={12} />
                </span>
                <span className="about-bullet-text">
                  <span className="about-bullet-key">{item.key}</span>
                  {item.sub && <span className="about-bullet-sub">{item.sub}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StackFidgetTile({ tile }: { readonly tile: StackTile }) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const hoveringRef = useRef(false);
  const pressedRef = useRef(false);
  const pressOriginRef = useRef({ px: 0.5, py: 0.5 });
  const innerRef = useRef({ ix: 0, iy: 0 });
  const popTimerRef = useRef(0);

  const { ch, runner } = useSpring(
    createStackTileChannels,
    ({ s, lift, rx, ry }) => setVars(btnRef.current, {
      '--card-scale': s.v.toFixed(4), '--lift-y': `${lift.v.toFixed(2)}px`,
      '--tilt-x': `${rx.v.toFixed(2)}deg`, '--tilt-y': `${ry.v.toFixed(2)}deg`,
      '--inner-x': `${innerRef.current.ix.toFixed(2)}px`, '--inner-y': `${innerRef.current.iy.toFixed(2)}px`,
    }),
    [1, 0, 0, 0],
    () => { if (!hoveringRef.current) btnRef.current?.classList.remove('is-active'); },
  );

  useEffect(() => () => { if (popTimerRef.current) window.clearTimeout(popTimerRef.current); }, []);

  const setHoverTargets = (el: HTMLButtonElement, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const { px, py } = normalizePointer(x, y, r);
    pressOriginRef.current = { px, py };
    setVars(el, { '--mx': `${(px * 100).toFixed(1)}%`, '--my': `${(py * 100).toFixed(1)}%` });
    ch.s.target = 1.028; ch.lift.target = -5; ch.rx.target = (0.5 - py) * 8; ch.ry.target = (px - 0.5) * 8;
    innerRef.current = { ix: (px - 0.5) * 6, iy: (py - 0.5) * 4 };
  };

  const releasePress = () => {
    if (!pressedRef.current) return;
    pressedRef.current = false;
    const { px, py } = pressOriginRef.current;
    const fine = hoveringRef.current && isFinePointer();
    ch.s.target = fine ? 1.028 : 1; ch.lift.target = fine ? -5 : 0;
    ch.rx.target = fine ? (0.5 - py) * 8 : 0; ch.ry.target = fine ? (px - 0.5) * 8 : 0;
    runner.kick();
  };

  const delayStyle: DelayStyle = { '--delay': `${tile.delayMs}ms` };

  return (
    <button
      ref={btnRef}
      type="button"
      data-tile-id={tile.id}
      className={`bento-card ${surfaceClass(tile.surface)} reveal`}
      style={delayStyle}
      onPointerEnter={(e) => {
        if (prefersReducedMotion() || !isFinePointer()) return;
        hoveringRef.current = true; e.currentTarget.classList.add('is-active');
        setHoverTargets(e.currentTarget, e.clientX, e.clientY); runner.kick();
      }}
      onPointerMove={(e) => {
        if (prefersReducedMotion() || !isFinePointer()) return;
        hoveringRef.current = true; e.currentTarget.classList.add('is-active');
        if (pressedRef.current) return;
        setHoverTargets(e.currentTarget, e.clientX, e.clientY); runner.kick();
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || prefersReducedMotion()) return;
        pressedRef.current = true;
        const r = e.currentTarget.getBoundingClientRect();
        if (r.width && r.height) {
          const { px, py } = normalizePointer(e.clientX, e.clientY, r);
          pressOriginRef.current = { px, py };
          setVars(e.currentTarget, { '--mx': `${(px * 100).toFixed(1)}%`, '--my': `${(py * 100).toFixed(1)}%` });
        }
        e.currentTarget.classList.add('is-active');
        const { px, py } = pressOriginRef.current;
        ch.s.target = 0.965; ch.lift.target = 1; ch.s.vel = -0.6; ch.lift.vel = 14;
        ch.rx.target = (py - 0.5) * 6; ch.ry.target = (0.5 - px) * 6;
        runner.kick();
      }}
      onPointerUp={releasePress}
      onPointerCancel={releasePress}
      onPointerLeave={() => {
        hoveringRef.current = false; pressedRef.current = false;
        ch.s.target = 1; ch.lift.target = 0; ch.rx.target = 0; ch.ry.target = 0;
        innerRef.current = { ix: 0, iy: 0 }; runner.kick();
      }}
      onClick={() => {
        pressedRef.current = false;
        if (prefersReducedMotion() || !btnRef.current) return;
        const el = btnRef.current;
        el.classList.add('is-active', 'is-popped');
        if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
        popTimerRef.current = window.setTimeout(() => { popTimerRef.current = 0; el.classList.remove('is-popped'); }, 300);
        hapticTap(10);
        const { px, py } = pressOriginRef.current;
        applyStackClickImpulse(ch, px, py, hoveringRef.current && isFinePointer());
        runner.kick();
      }}
    >
      <span className="stack-label">{tile.label}</span>
      <span className={tile.hero ? 'stack-items-hero' : 'stack-items'}>{tile.items}</span>
    </button>
  );
}

export function StackBento() {
  const row1 = STACK_TILES.filter((t) => t.row === 1);
  const row2 = STACK_TILES.filter((t) => t.row === 2);

  const updateSpot = (el: HTMLElement, x: number, y: number, litClass: string) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    setVars(el, { '--mx': `${(clamp((x - r.left) / r.width, 0, 1) * 100).toFixed(1)}%`, '--my': `${(clamp((y - r.top) / r.height, 0, 1) * 100).toFixed(1)}%` });
    el.classList.add(litClass);
  };

  return (
    <section className="stack-section" id="about" aria-labelledby="heading-stack">
      <div className="section-inner">
        <div className="about-header-split">
          <h2 className="section-title stack-heading reveal" id="heading-stack" aria-label={PROFILE.aboutHeading}>
            <KineticText text={PROFILE.aboutHeading} maxHop={16} radius={150} />
          </h2>
          <AboutBriefCard />
        </div>

        <div className="bento-stack">
          <div className="bento-widgets">
            <div className="bento-row-1">{row1.map((t) => <StackFidgetTile key={t.id} tile={t} />)}</div>
            <div className="bento-row-2">{row2.map((t) => <StackFidgetTile key={t.id} tile={t} />)}</div>
          </div>

          <section
            className="bento-folder bento-glass frosted-glass reveal"
            aria-labelledby="heading-credentials"
            onPointerEnter={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-folder-lit')}
            onPointerMove={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-folder-lit')}
            onPointerLeave={(e) => e.currentTarget.classList.remove('is-folder-lit')}
          >
            <span className="bento-folder-sheen" aria-hidden="true" />
            <div className="bento-wide-top">
              <h3 className="bento-wide-heading" id="heading-credentials">{CREDENTIALS.heading}</h3>
              <p className="bento-wide-meta">{CREDENTIALS.period}</p>
            </div>
            <div
              className="cred-folder-well"
              onPointerEnter={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-well-lit')}
              onPointerMove={(e) => updateSpot(e.currentTarget, e.clientX, e.clientY, 'is-well-lit')}
              onPointerLeave={(e) => e.currentTarget.classList.remove('is-well-lit')}
            >
              <span className="cred-well-sheen" aria-hidden="true" />
              <div className="cred-folder-grid">
                {CREDENTIALS.items.map((cred) => <CredentialMiniCard key={cred.id} cred={cred} />)}
              </div>
            </div>
          </section>

          <GitHubContributions />
        </div>
      </div>
    </section>
  );
}
