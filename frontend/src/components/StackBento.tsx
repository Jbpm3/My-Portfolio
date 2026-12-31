import { type CSSProperties, useEffect, useRef } from 'react';
import { CREDENTIALS, PROFILE, STACK_TILES, type CredentialItem, type StackTile, type StackTileSurface } from '../data/portfolio';
import { clamp, hapticTap, isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { createSurfaceMotion, normalizePointer } from '../lib/pointerEffects';
import { applyStackClickImpulse, createStackTileChannels, useSpring } from '../lib/spring';
import { ExternalArrowIcon, IssuerLogo } from './Icons';
import { KineticText } from './KineticText';
import './StackBento.css';

interface DelayStyle extends CSSProperties { '--delay': string }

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
          <div className="about-intro-card frosted-glass reveal" style={{ '--delay': '60ms' } as DelayStyle}>
            <p className="about-intro-copy">
              {PROFILE.aboutIntro.lead}
              <span className="about-intro-accent">{PROFILE.aboutIntro.school}</span>
              {PROFILE.aboutIntro.mid}
              <span className="about-intro-accent">{PROFILE.aboutIntro.goal}</span>
              {PROFILE.aboutIntro.end}
            </p>
          </div>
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
        </div>
      </div>
    </section>
  );
}
