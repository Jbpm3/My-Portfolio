import { useCallback, useEffect, useRef, useState } from 'react';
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

type IdleActor = 'none' | 'name' | 'cta' | 'role';

const CTA_LABEL = 'scroll down';
const CTA_CHARS = Array.from(CTA_LABEL);

const INITIAL_IDLE_DELAY_MS = 950;
const CALM_GAP_MS = 780;
const NAME_BEAT_MS = 980;
const CTA_BEAT_MS = 980;
const ROLE_BEAT_MS = 1000;

export function HeroSection() {
  const [roleIndex, setRoleIndex] = useState(0);
  const currentRole = PROFILE.workTitles[roleIndex] ?? PROFILE.workTitles[0];

  const sectionRef = useRef<HTMLElement | null>(null);
  const ctaRef = useRef<HTMLAnchorElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const ctaCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const ctaArrowRef = useRef<SVGSVGElement | null>(null);
  const roleBtnRef = useRef<HTMLButtonElement | null>(null);
  const topCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const bottomCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const roleCharsRef = useRef<(HTMLSpanElement | null)[]>([]);

  const nameHoverCountRef = useRef(0);
  const ctaHoveringRef = useRef(false);
  const ctaClickedRef = useRef(false);
  const roleHoveringRef = useRef(false);
  const heroInViewRef = useRef(true);

  const activeBeatRef = useRef<IdleActor>('none');
  const beatRafRef = useRef(0);
  const gapTimerRef = useRef(0);
  const nextIsNameRef = useRef(true);
  const secondaryTurnRef = useRef<'cta' | 'role'>('cta');
  const scheduleNextRef = useRef<(delayMs: number) => void>(() => {});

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

  const handleRoleCharsReady = useCallback((chars: (HTMLSpanElement | null)[]) => {
    roleCharsRef.current = chars;
  }, []);

  const resetNameChars = useCallback(() => {
    const all = [...topCharsRef.current, ...bottomCharsRef.current];
    for (const span of all) {
      if (!span) continue;
      span.style.setProperty('--lit', '0');
      span.style.setProperty('--char-y', '0px');
      span.style.setProperty('--char-s', '1');
      span.style.setProperty('--char-r', '0deg');
    }
  }, []);

  const resetCtaWave = useCallback(() => {
    for (const span of ctaCharsRef.current) {
      if (!span) continue;
      span.style.setProperty('--cta-char-y', '0px');
      span.style.setProperty('--cta-char-s', '1');
      span.style.setProperty('--cta-char-r', '0deg');
    }
    if (ctaArrowRef.current) {
      ctaArrowRef.current.style.setProperty('--cta-arrow-y', '0px');
    }
  }, []);

  const resetRoleChars = useCallback(() => {
    for (const span of roleCharsRef.current) {
      if (!span) continue;
      span.style.setProperty('--lit', '0');
      span.style.setProperty('--char-y', '0px');
      span.style.setProperty('--char-s', '1');
      span.style.setProperty('--char-r', '0deg');
    }
  }, []);

  const stopActiveBeat = useCallback(
    (resetVisuals: boolean) => {
      if (beatRafRef.current) {
        window.cancelAnimationFrame(beatRafRef.current);
        beatRafRef.current = 0;
      }
      const prev = activeBeatRef.current;
      activeBeatRef.current = 'none';
      if (!resetVisuals) return;
      if (prev === 'name') resetNameChars();
      if (prev === 'cta') resetCtaWave();
      if (prev === 'role') resetRoleChars();
    },
    [resetCtaWave, resetNameChars, resetRoleChars],
  );

  const playRolePopSwap = useCallback(() => {
    const btn = roleBtnRef.current;
    if (!btn || prefersReducedMotion() || typeof btn.animate !== 'function') return;
    btn.animate(
      [
        { offset: 0, transform: 'translate3d(0, 0, 0) scale(1)', filter: 'brightness(1)' },
        { offset: 0.28, transform: 'translate3d(0, -4px, 0) scale(1.06)', filter: 'brightness(1.28)' },
        { offset: 0.68, transform: 'translate3d(0, 1px, 0) scale(0.985)', filter: 'brightness(1.06)' },
        { offset: 1, transform: 'translate3d(0, 0, 0) scale(1)', filter: 'brightness(1)' },
      ],
      {
        duration: 460,
        easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    );
  }, []);

  // Unified sequential one-at-a-time Hero idle choreographer (O-38, O-39)
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const clearGapTimer = () => {
      if (gapTimerRef.current) {
        window.clearTimeout(gapTimerRef.current);
        gapTimerRef.current = 0;
      }
    };

    const scheduleNext = (delayMs: number) => {
      clearGapTimer();
      if (prefersReducedMotion()) return;
      gapTimerRef.current = window.setTimeout(() => {
        gapTimerRef.current = 0;
        runNextBeat();
      }, delayMs);
    };

    scheduleNextRef.current = scheduleNext;

    const runNameBeat = () => {
      const allChars = [...topCharsRef.current, ...bottomCharsRef.current].filter(
        (el): el is HTMLSpanElement => el !== null,
      );
      if (!allChars.length) {
        scheduleNext(CALM_GAP_MS);
        return;
      }

      activeBeatRef.current = 'name';
      const startTime = performance.now();
      const totalChars = allChars.length;
      const spread = 2.4;

      const step = (now: number) => {
        if (
          activeBeatRef.current !== 'name' ||
          prefersReducedMotion() ||
          document.hidden ||
          !heroInViewRef.current ||
          nameHoverCountRef.current > 0
        ) {
          stopActiveBeat(nameHoverCountRef.current === 0);
          scheduleNext(CALM_GAP_MS);
          return;
        }

        const progress = (now - startTime) / NAME_BEAT_MS;
        if (progress >= 1) {
          stopActiveBeat(true);
          nextIsNameRef.current = false;
          scheduleNext(CALM_GAP_MS);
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

        beatRafRef.current = window.requestAnimationFrame(step);
      };

      beatRafRef.current = window.requestAnimationFrame(step);
    };

    const runCtaBeat = () => {
      const chars = ctaCharsRef.current.filter((el): el is HTMLSpanElement => el !== null);
      if (!chars.length) {
        nextIsNameRef.current = true;
        scheduleNext(CALM_GAP_MS);
        return;
      }

      activeBeatRef.current = 'cta';
      const startTime = performance.now();
      const totalChars = chars.length;
      const spread = 2.2;

      const step = (now: number) => {
        if (
          activeBeatRef.current !== 'cta' ||
          prefersReducedMotion() ||
          document.hidden ||
          !heroInViewRef.current ||
          ctaHoveringRef.current ||
          ctaClickedRef.current
        ) {
          stopActiveBeat(true);
          nextIsNameRef.current = true;
          scheduleNext(CALM_GAP_MS);
          return;
        }

        const progress = (now - startTime) / CTA_BEAT_MS;
        if (progress >= 1) {
          stopActiveBeat(true);
          nextIsNameRef.current = true;
          secondaryTurnRef.current = 'role';
          scheduleNext(CALM_GAP_MS);
          return;
        }

        const center = -spread + progress * (totalChars + spread * 2);
        for (let i = 0; i < totalChars; i += 1) {
          const span = chars[i];
          if (!span) continue;
          const dist = Math.abs(i - center);
          const norm = Math.max(0, 1 - dist / spread);
          const hop = norm * norm * (3 - 2 * norm);
          if (hop > 0.005) {
            span.style.setProperty('--cta-char-y', `${(-hop * 6.5).toFixed(2)}px`);
            span.style.setProperty('--cta-char-s', (1 + hop * 0.12).toFixed(4));
            span.style.setProperty('--cta-char-r', `${(hop * 3.2).toFixed(2)}deg`);
          } else {
            span.style.setProperty('--cta-char-y', '0px');
            span.style.setProperty('--cta-char-s', '1');
            span.style.setProperty('--cta-char-r', '0deg');
          }
        }

        if (ctaArrowRef.current) {
          // Gentle downward arrow nudge trailing the letter hop wave
          const arrowWave = Math.max(0, Math.sin(Math.min(1, Math.max(0, (progress - 0.45) / 0.5)) * Math.PI));
          ctaArrowRef.current.style.setProperty('--cta-arrow-y', `${(arrowWave * 5).toFixed(2)}px`);
        }

        beatRafRef.current = window.requestAnimationFrame(step);
      };

      beatRafRef.current = window.requestAnimationFrame(step);
    };

    const runRoleBeat = () => {
      activeBeatRef.current = 'role';
      const startTime = performance.now();
      let swapped = false;
      const spread = 2.6;

      const step = (now: number) => {
        if (
          activeBeatRef.current !== 'role' ||
          prefersReducedMotion() ||
          document.hidden ||
          !heroInViewRef.current ||
          roleHoveringRef.current
        ) {
          stopActiveBeat(!roleHoveringRef.current);
          nextIsNameRef.current = true;
          scheduleNext(CALM_GAP_MS);
          return;
        }

        const progress = (now - startTime) / ROLE_BEAT_MS;
        if (progress >= 1) {
          stopActiveBeat(true);
          nextIsNameRef.current = true;
          secondaryTurnRef.current = ctaClickedRef.current ? 'role' : 'cta';
          scheduleNext(CALM_GAP_MS);
          return;
        }

        if (!swapped && progress >= 0.48) {
          swapped = true;
          setRoleIndex((prev) => (prev + 1) % PROFILE.workTitles.length);
          playRolePopSwap();
        }

        const chars = roleCharsRef.current.filter((el): el is HTMLSpanElement => el !== null);
        const totalChars = chars.length;
        if (totalChars > 0) {
          const center = -spread + progress * (totalChars + spread * 2);
          for (let i = 0; i < totalChars; i += 1) {
            const span = chars[i];
            if (!span) continue;
            const dist = Math.abs(i - center);
            const norm = Math.max(0, 1 - dist / spread);
            const lit = norm * norm * (3 - 2 * norm);
            if (lit > 0.005) {
              span.style.setProperty('--lit', lit.toFixed(3));
              span.style.setProperty('--char-y', `${(-lit * 5.5).toFixed(2)}px`);
              span.style.setProperty('--char-s', (1 + lit * 0.06).toFixed(4));
            } else {
              span.style.setProperty('--lit', '0');
              span.style.setProperty('--char-y', '0px');
              span.style.setProperty('--char-s', '1');
            }
          }
        }

        beatRafRef.current = window.requestAnimationFrame(step);
      };

      beatRafRef.current = window.requestAnimationFrame(step);
    };

    const runNextBeat = () => {
      if (prefersReducedMotion() || document.hidden || !heroInViewRef.current) {
        scheduleNext(CALM_GAP_MS);
        return;
      }
      if (activeBeatRef.current !== 'none') return;

      if (nextIsNameRef.current) {
        if (nameHoverCountRef.current > 0) {
          scheduleNext(CALM_GAP_MS);
          return;
        }
        runNameBeat();
        return;
      }

      const wantCta = secondaryTurnRef.current === 'cta' && !ctaClickedRef.current;
      if (wantCta) {
        if (ctaHoveringRef.current) {
          secondaryTurnRef.current = 'role';
          if (!roleHoveringRef.current) {
            runRoleBeat();
          } else {
            nextIsNameRef.current = true;
            scheduleNext(CALM_GAP_MS);
          }
          return;
        }
        runCtaBeat();
        return;
      }

      if (roleHoveringRef.current) {
        nextIsNameRef.current = true;
        scheduleNext(CALM_GAP_MS);
        return;
      }
      runRoleBeat();
    };

    scheduleNext(INITIAL_IDLE_DELAY_MS);

    const onVisibility = () => {
      if (document.hidden) {
        clearGapTimer();
        stopActiveBeat(true);
      } else {
        scheduleNext(CALM_GAP_MS);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let observer: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window && sectionRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          heroInViewRef.current = entry.isIntersecting;
          if (!entry.isIntersecting) {
            clearGapTimer();
            stopActiveBeat(true);
          } else if (activeBeatRef.current === 'none' && !gapTimerRef.current) {
            scheduleNext(CALM_GAP_MS);
          }
        },
        { threshold: 0.12 },
      );
      observer.observe(sectionRef.current);
    }

    return () => {
      clearGapTimer();
      stopActiveBeat(true);
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, [playRolePopSwap, stopActiveBeat]);

  const handleNameHoverChange = useCallback(
    (hovering: boolean) => {
      if (hovering) {
        nameHoverCountRef.current += 1;
        if (activeBeatRef.current === 'name') {
          stopActiveBeat(false);
        }
      } else {
        nameHoverCountRef.current = Math.max(0, nameHoverCountRef.current - 1);
      }
    },
    [stopActiveBeat],
  );

  const handleRoleHoverChange = useCallback(
    (hovering: boolean) => {
      roleHoveringRef.current = hovering;
      if (hovering && activeBeatRef.current === 'role') {
        stopActiveBeat(false);
      }
    },
    [stopActiveBeat],
  );

  const handleRoleClick = () => {
    setRoleIndex((prev) => (prev + 1) % PROFILE.workTitles.length);
    if (prefersReducedMotion()) return;
    stopActiveBeat(true);
    playRolePopSwap();
    nextIsNameRef.current = true;
    scheduleNextRef.current(CALM_GAP_MS + 700);

    // Quick left-to-right shine sweep across the newly swapped title letters (O-38)
    window.requestAnimationFrame(() => {
      const chars = roleCharsRef.current.filter((el): el is HTMLSpanElement => el !== null);
      if (!chars.length) return;
      const startTime = performance.now();
      const duration = 520;
      const spread = 2.4;
      const step = (now: number) => {
        if (prefersReducedMotion() || roleHoveringRef.current) return;
        const p = (now - startTime) / duration;
        if (p >= 1) {
          resetRoleChars();
          return;
        }
        const center = -spread + p * (chars.length + spread * 2);
        for (let i = 0; i < chars.length; i += 1) {
          const span = chars[i];
          if (!span) continue;
          const dist = Math.abs(i - center);
          const norm = Math.max(0, 1 - dist / spread);
          const lit = norm * norm * (3 - 2 * norm);
          span.style.setProperty('--lit', lit > 0.005 ? lit.toFixed(3) : '0');
          span.style.setProperty('--char-y', lit > 0.005 ? `${(-lit * 6).toFixed(2)}px` : '0px');
        }
        window.requestAnimationFrame(step);
      };
      window.requestAnimationFrame(step);
    });
  };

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

  const handleCtaPointerEnter = () => {
    ctaHoveringRef.current = true;
    if (activeBeatRef.current === 'cta') {
      stopActiveBeat(true);
    }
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
    ctaHoveringRef.current = false;
    const mag = springRef.current;
    mag.tx = 0;
    mag.ty = 0;
    mag.ts = 1;
    kickSpring();
  };

  const handleCtaClick = () => {
    ctaClickedRef.current = true;
    if (activeBeatRef.current === 'cta') {
      stopActiveBeat(true);
    }
  };

  return (
    <section ref={sectionRef} className="hero-section" id="home" aria-label="Hero">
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
              aria-label={CTA_LABEL}
              onPointerEnter={handleCtaPointerEnter}
              onPointerMove={handleCtaPointerMove}
              onPointerDown={handleCtaPointerDown}
              onPointerUp={handleCtaPointerUp}
              onPointerLeave={handleCtaPointerLeave}
              onClick={handleCtaClick}
            >
              <span ref={innerRef} className="hero-cta-inner">
                <span className="cta-text" aria-hidden="true">
                  {CTA_CHARS.map((ch, idx) => (
                    <span
                      key={`${idx}-${ch}`}
                      ref={(el) => {
                        ctaCharsRef.current[idx] = el;
                      }}
                      className="cta-char"
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </span>
                  ))}
                </span>
                <svg
                  ref={ctaArrowRef}
                  className="cta-arrow"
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

        <p className="hero-role reveal" data-revealed="true">
          <button
            ref={roleBtnRef}
            type="button"
            className="hero-role-btn"
            aria-label={currentRole}
            onClick={handleRoleClick}
          >
            <KineticText
              text={currentRole}
              maxHop={9}
              radius={130}
              onCharsReady={handleRoleCharsReady}
              onHoverChange={handleRoleHoverChange}
            />
          </button>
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
