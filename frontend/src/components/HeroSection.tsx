import { useCallback, useEffect, useRef } from 'react';
import { PROFILE } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './HeroSection.css';

interface MagneticSpring {
  x: number;
  vx: number;
  tx: number;
  y: number;
  vy: number;
  ty: number;
  s: number;
  vs: number;
  ts: number;
  rafId: number;
  lastTime: number;
}

const WAVE_INITIAL_DELAY_MS = 1200;
const WAVE_INTERVAL_MS = 3000;
const WAVE_DURATION_MS = 1150;

export function HeroSection() {
  const ctaRef = useRef<HTMLAnchorElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const topCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const bottomCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const nameHoverCountRef = useRef(0);
  const waveRafRef = useRef(0);
  const springRef = useRef<MagneticSpring>({
    x: 0,
    vx: 0,
    tx: 0,
    y: 0,
    vy: 0,
    ty: 0,
    s: 1,
    vs: 0,
    ts: 1,
    rafId: 0,
    lastTime: 0,
  });

  const handleTopCharsReady = useCallback((chars: (HTMLSpanElement | null)[]) => {
    topCharsRef.current = chars;
  }, []);

  const handleBottomCharsReady = useCallback((chars: (HTMLSpanElement | null)[]) => {
    bottomCharsRef.current = chars;
  }, []);

  const stopIdleWave = useCallback((resetChars: boolean) => {
    if (waveRafRef.current) {
      window.cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = 0;
    }
    if (!resetChars) return;
    const all = [...topCharsRef.current, ...bottomCharsRef.current];
    for (const span of all) {
      if (!span) continue;
      span.style.setProperty('--lit', '0');
      span.style.setProperty('--char-y', '0px');
      span.style.setProperty('--char-s', '1');
      span.style.setProperty('--char-r', '0deg');
    }
  }, []);

  const handleNameHoverChange = useCallback(
    (hovering: boolean) => {
      if (hovering) {
        nameHoverCountRef.current += 1;
        stopIdleWave(false);
      } else {
        nameHoverCountRef.current = Math.max(0, nameHoverCountRef.current - 1);
      }
    },
    [stopIdleWave],
  );

  // Periodic idle accent-color shine wave across Hero name (O-21)
  useEffect(() => {
    if (prefersReducedMotion()) return;

    let initialTimer = 0;
    let intervalTimer = 0;

    const runWave = () => {
      if (prefersReducedMotion() || document.hidden || nameHoverCountRef.current > 0) return;

      const allChars = [...topCharsRef.current, ...bottomCharsRef.current].filter(
        (el): el is HTMLSpanElement => el !== null,
      );
      if (!allChars.length) return;

      stopIdleWave(false);
      const startTime = performance.now();
      const totalChars = allChars.length;
      const spread = 2.4;

      const step = (now: number) => {
        if (prefersReducedMotion() || document.hidden || nameHoverCountRef.current > 0) {
          waveRafRef.current = 0;
          return;
        }

        const progress = (now - startTime) / WAVE_DURATION_MS;
        if (progress >= 1) {
          stopIdleWave(true);
          return;
        }

        const center = -spread + progress * (totalChars + spread * 2);
        for (let i = 0; i < totalChars; i += 1) {
          const span = allChars[i];
          if (!span) continue;
          const dist = Math.abs(i - center);
          const norm = Math.max(0, 1 - dist / spread);
          const lit = norm * norm * (3 - 2 * norm);
          if (lit > 0.005) {
            span.style.setProperty('--lit', lit.toFixed(3));
            span.style.setProperty('--char-y', `${(-lit * 8).toFixed(2)}px`);
            span.style.setProperty('--char-s', (1 + lit * 0.05).toFixed(4));
            span.style.setProperty('--char-r', `${(lit * 2.2).toFixed(2)}deg`);
          } else {
            span.style.setProperty('--lit', '0');
            span.style.setProperty('--char-y', '0px');
            span.style.setProperty('--char-s', '1');
            span.style.setProperty('--char-r', '0deg');
          }
        }

        waveRafRef.current = window.requestAnimationFrame(step);
      };

      waveRafRef.current = window.requestAnimationFrame(step);
    };

    initialTimer = window.setTimeout(() => {
      runWave();
      intervalTimer = window.setInterval(runWave, WAVE_INTERVAL_MS);
    }, WAVE_INITIAL_DELAY_MS);

    const onVisibility = () => {
      if (document.hidden) stopIdleWave(true);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      stopIdleWave(true);
    };
  }, [stopIdleWave]);

  useEffect(() => {
    const spring = springRef.current;
    return () => {
      if (spring.rafId) window.cancelAnimationFrame(spring.rafId);
    };
  }, []);

  const applySpring = () => {
    const cta = ctaRef.current;
    const inner = innerRef.current;
    const mag = springRef.current;
    if (!cta || !inner) return;
    cta.style.setProperty('--mag-x', `${mag.x.toFixed(2)}px`);
    cta.style.setProperty('--mag-y', `${mag.y.toFixed(2)}px`);
    cta.style.setProperty('--mag-s', mag.s.toFixed(4));
    inner.style.setProperty('--mag-ix', `${(mag.x * 0.38).toFixed(2)}px`);
    inner.style.setProperty('--mag-iy', `${(mag.y * 0.38).toFixed(2)}px`);
  };

  const kickSpring = () => {
    const mag = springRef.current;
    if (prefersReducedMotion()) {
      mag.x = 0;
      mag.y = 0;
      mag.s = 1;
      mag.tx = 0;
      mag.ty = 0;
      mag.ts = 1;
      applySpring();
      return;
    }

    if (mag.rafId) return;
    mag.lastTime = 0;

    const step = (now: number) => {
      const dt = mag.lastTime ? Math.min(0.032, (now - mag.lastTime) / 1000) : 0.016;
      mag.lastTime = now;

      // Exaggerated underdamped spring (k=340, c=15.5 -> buoyant magnetic follow + elastic snap-back)
      mag.vx += ((mag.tx - mag.x) * 340 - mag.vx * 15.5) * dt;
      mag.x += mag.vx * dt;
      mag.vy += ((mag.ty - mag.y) * 340 - mag.vy * 15.5) * dt;
      mag.y += mag.vy * dt;
      mag.vs += ((mag.ts - mag.s) * 300 - mag.vs * 16) * dt;
      mag.s += mag.vs * dt;

      const settled =
        Math.abs(mag.tx - mag.x) < 0.05 &&
        Math.abs(mag.vx) < 0.25 &&
        Math.abs(mag.ty - mag.y) < 0.05 &&
        Math.abs(mag.vy) < 0.25 &&
        Math.abs(mag.ts - mag.s) < 0.001 &&
        Math.abs(mag.vs) < 0.01;

      if (settled) {
        mag.x = mag.tx;
        mag.vx = 0;
        mag.y = mag.ty;
        mag.vy = 0;
        mag.s = mag.ts;
        mag.vs = 0;
        mag.rafId = 0;
        mag.lastTime = 0;
        applySpring();
        return;
      }

      applySpring();
      mag.rafId = window.requestAnimationFrame(step);
    };

    mag.rafId = window.requestAnimationFrame(step);
  };

  const handleCtaPointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    const mag = springRef.current;
    mag.tx = nx * 22;
    mag.ty = ny * 14;
    mag.ts = 1.1;
    kickSpring();
  };

  const handleCtaPointerDown = () => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    springRef.current.ts = 0.93;
    kickSpring();
  };

  const handleCtaPointerUp = () => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    springRef.current.ts = 1.1;
    kickSpring();
  };

  const handleCtaPointerLeave = () => {
    const mag = springRef.current;
    mag.tx = 0;
    mag.ty = 0;
    mag.ts = 1;
    kickSpring();
  };

  return (
    <section className="hero-section" id="home" aria-label="Hero">
      <div className="section-inner">
        <h1
          className="hero-heading reveal"
          data-revealed="true"
          aria-label={`${PROFILE.firstNameLine} ${PROFILE.lastNameLine}`}
        >
          <span className="hero-line-top">
            <KineticText
              text={PROFILE.firstNameLine}
              maxHop={22}
              radius={260}
              onCharsReady={handleTopCharsReady}
              onHoverChange={handleNameHoverChange}
            />
          </span>
          <span className="hero-line-bottom-row">
            <span className="hero-line-bottom">
              <KineticText
                text={PROFILE.lastNameLine}
                maxHop={22}
                radius={260}
                onCharsReady={handleBottomCharsReady}
                onHoverChange={handleNameHoverChange}
              />
            </span>
            <a
              ref={ctaRef}
              href="#projects"
              className="hero-cta"
              onPointerMove={handleCtaPointerMove}
              onPointerDown={handleCtaPointerDown}
              onPointerUp={handleCtaPointerUp}
              onPointerLeave={handleCtaPointerLeave}
            >
              <span ref={innerRef} className="hero-cta-inner">
                scroll down
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="m19 12-7 7-7-7" />
                </svg>
              </span>
            </a>
          </span>
        </h1>

        <p className="hero-role reveal" data-revealed="true" aria-label={PROFILE.workTitle}>
          <KineticText text={PROFILE.workTitle} maxHop={9} radius={130} />
        </p>

        <div className="hero-meta-row reveal" data-revealed="true">
          <div className="contact-block">
            <p className="contact-label" aria-label={PROFILE.contactLabel}>
              <KineticText text={PROFILE.contactLabel} maxHop={8} radius={110} />
            </p>
            <a
              className="contact-email"
              href={`mailto:${PROFILE.email}`}
              aria-label={PROFILE.email}
            >
              <KineticText text={PROFILE.email} maxHop={7} radius={115} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
