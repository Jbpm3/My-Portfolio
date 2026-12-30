import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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

const INITIAL_IDLE_DELAY_MS = 1300;
const CALM_GAP_MS = 1150;
const NAME_BEAT_MS = 1950;
const CTA_BEAT_MS = 1650;
const ROLE_BEAT_MS = 1850;
const ROLE_CLICK_SHINE_MS = 980;
const ROLE_ROLL_MS = 680;
const SHARED_ROLE_SUFFIX = 'engineer';

function splitRoleTitle(title: string): { prefix: string; suffix: string } {
  const suffixToken = ` ${SHARED_ROLE_SUFFIX}`;
  if (title.endsWith(suffixToken)) {
    return {
      prefix: title.slice(0, -suffixToken.length),
      suffix: SHARED_ROLE_SUFFIX,
    };
  }
  return { prefix: title, suffix: '' };
}

function easeInOutSine(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * clamped) - 1) / 2;
}

function gaussianWave(dist: number, sigma: number): number {
  const ratio = dist / sigma;
  return Math.exp(-0.5 * ratio * ratio);
}

interface HeroSectionProps {
  readonly onAnnounce: (message: string) => void;
}

export function HeroSection({ onAnnounce }: HeroSectionProps) {
  const [roleIndex, setRoleIndex] = useState(0);
  const [swapState, setSwapState] = useState<{ seq: number; exitingPrefix: string | null }>({
    seq: 0,
    exitingPrefix: null,
  });
  const [isRolling, setIsRolling] = useState(false);

  const currentRole = PROFILE.workTitles[roleIndex] ?? PROFILE.workTitles[0];
  const { prefix: currentPrefix, suffix: currentSuffix } = splitRoleTitle(currentRole);

  const sectionRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const ctaRef = useRef<HTMLAnchorElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const ctaCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const ctaArrowRef = useRef<SVGSVGElement | null>(null);
  const roleBtnRef = useRef<HTMLButtonElement | null>(null);
  const suffixRef = useRef<HTMLSpanElement | null>(null);
  const prevSuffixLeftRef = useRef<number | null>(null);
  const topCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const bottomCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const rolePrefixCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const roleSuffixCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const roleIndexRef = useRef(0);

  const nameHoverCountRef = useRef(0);
  const ctaHoveringRef = useRef(false);
  const ctaClickedRef = useRef(false);
  const roleHoveringRef = useRef(false);
  const heroInViewRef = useRef(true);

  const activeBeatRef = useRef<IdleActor>('none');
  const beatRafRef = useRef(0);
  const roleClickRafRef = useRef(0);
  const roleRollTimerRef = useRef(0);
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

  const handlePrefixCharsReady = useCallback((chars: (HTMLSpanElement | null)[]) => {
    rolePrefixCharsRef.current = chars;
  }, []);

  const handleSuffixCharsReady = useCallback((chars: (HTMLSpanElement | null)[]) => {
    roleSuffixCharsRef.current = chars;
  }, []);

  const getRoleChars = useCallback(
    () =>
      [...rolePrefixCharsRef.current, ...roleSuffixCharsRef.current].filter(
        (el): el is HTMLSpanElement => el !== null,
      ),
    [],
  );

  useEffect(() => {
    roleIndexRef.current = roleIndex;
  }, [roleIndex]);

  // GPU-composited FLIP glide for persistent `engineer` suffix (zero layout animation)
  useLayoutEffect(() => {
    const prevLeft = prevSuffixLeftRef.current;
    prevSuffixLeftRef.current = null;
    const suffixEl = suffixRef.current;
    if (prevLeft === null || !suffixEl || prefersReducedMotion() || typeof suffixEl.animate !== 'function') {
      return;
    }
    const nextLeft = suffixEl.getBoundingClientRect().left;
    const deltaX = prevLeft - nextLeft;
    if (Math.abs(deltaX) < 0.5) return;
    suffixEl.animate(
      [
        { transform: `translate3d(${deltaX.toFixed(2)}px, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      {
        duration: ROLE_ROLL_MS,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    );
  }, [swapState.seq]);

  useEffect(() => {
    return () => {
      if (roleRollTimerRef.current) window.clearTimeout(roleRollTimerRef.current);
    };
  }, []);

  const advanceRoleWithSlotRoll = useCallback(() => {
    const prevRole = PROFILE.workTitles[roleIndexRef.current] ?? PROFILE.workTitles[0];
    const { prefix: prevPrefix } = splitRoleTitle(prevRole);
    const nextIndex = (roleIndexRef.current + 1) % PROFILE.workTitles.length;
    roleIndexRef.current = nextIndex;

    if (!prefersReducedMotion() && suffixRef.current) {
      prevSuffixLeftRef.current = suffixRef.current.getBoundingClientRect().left;
    }
    setRoleIndex(nextIndex);

    if (prefersReducedMotion()) {
      setSwapState((prev) => ({ seq: prev.seq + 1, exitingPrefix: null }));
      setIsRolling(false);
      return;
    }

    if (roleRollTimerRef.current) window.clearTimeout(roleRollTimerRef.current);
    setSwapState((prev) => ({ seq: prev.seq + 1, exitingPrefix: prevPrefix }));
    setIsRolling(true);
    roleRollTimerRef.current = window.setTimeout(() => {
      roleRollTimerRef.current = 0;
      setIsRolling(false);
      setSwapState((prev) => ({ ...prev, exitingPrefix: null }));
    }, ROLE_ROLL_MS);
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
    for (const span of getRoleChars()) {
      span.style.setProperty('--lit', '0');
      span.style.setProperty('--char-y', '0px');
      span.style.setProperty('--char-s', '1');
      span.style.setProperty('--char-r', '0deg');
    }
  }, [getRoleChars]);

  const stopActiveBeat = useCallback(
    (resetVisuals: boolean) => {
      if (beatRafRef.current) {
        window.cancelAnimationFrame(beatRafRef.current);
        beatRafRef.current = 0;
      }
      if (roleClickRafRef.current) {
        window.cancelAnimationFrame(roleClickRafRef.current);
        roleClickRafRef.current = 0;
      }
      headingRef.current?.removeAttribute('data-shining');
      ctaRef.current?.removeAttribute('data-shining');
      roleBtnRef.current?.removeAttribute('data-shining');
      const prev = activeBeatRef.current;
      activeBeatRef.current = 'none';
      if (!resetVisuals) return;
      if (prev === 'name') resetNameChars();
      if (prev === 'cta') resetCtaWave();
      if (prev === 'role') resetRoleChars();
    },
    [resetCtaWave, resetNameChars, resetRoleChars],
  );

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
      headingRef.current?.setAttribute('data-shining', 'true');
      const startTime = performance.now();
      const totalChars = allChars.length;
      const sigma = 2.6;
      const margin = sigma * 3.1;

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

        const eased = easeInOutSine(progress);
        const center = -margin + eased * (totalChars - 1 + margin * 2);
        for (let i = 0; i < totalChars; i += 1) {
          const span = allChars[i];
          if (!span) continue;
          const lit = gaussianWave(Math.abs(i - center), sigma);
          if (lit > 0.004) {
            span.style.setProperty('--lit', lit.toFixed(3));
            span.style.setProperty('--char-y', `${(-lit * 6.5).toFixed(2)}px`);
            span.style.setProperty('--char-s', (1 + lit * 0.038).toFixed(4));
            span.style.setProperty('--char-r', `${(lit * 1.4).toFixed(2)}deg`);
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
      ctaRef.current?.setAttribute('data-shining', 'true');
      const startTime = performance.now();
      const totalChars = chars.length;
      const sigma = 2.15;
      const margin = sigma * 3.1;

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

        const eased = easeInOutSine(progress);
        const center = -margin + eased * (totalChars - 1 + margin * 2);
        for (let i = 0; i < totalChars; i += 1) {
          const span = chars[i];
          if (!span) continue;
          const hop = gaussianWave(Math.abs(i - center), sigma);
          if (hop > 0.004) {
            span.style.setProperty('--cta-char-y', `${(-hop * 5.2).toFixed(2)}px`);
            span.style.setProperty('--cta-char-s', (1 + hop * 0.085).toFixed(4));
            span.style.setProperty('--cta-char-r', `${(hop * 2.1).toFixed(2)}deg`);
          } else {
            span.style.setProperty('--cta-char-y', '0px');
            span.style.setProperty('--cta-char-s', '1');
            span.style.setProperty('--cta-char-r', '0deg');
          }
        }

        if (ctaArrowRef.current) {
          // Silky sin-squared downward arrow glide trailing the letter wave
          const arrowT = Math.min(1, Math.max(0, (progress - 0.42) / 0.54));
          const arrowWave = Math.sin(arrowT * Math.PI);
          ctaArrowRef.current.style.setProperty('--cta-arrow-y', `${(arrowWave * arrowWave * 4.5).toFixed(2)}px`);
        }

        beatRafRef.current = window.requestAnimationFrame(step);
      };

      beatRafRef.current = window.requestAnimationFrame(step);
    };

    const runRoleBeat = () => {
      activeBeatRef.current = 'role';
      roleBtnRef.current?.setAttribute('data-shining', 'true');
      const startTime = performance.now();
      let swapped = false;
      const sigma = 2.6;
      const margin = sigma * 3.1;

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

        // Roll prefix early so `engineer` glides smoothly as the shine wave sweeps across it
        if (!swapped && progress >= 0.14) {
          swapped = true;
          advanceRoleWithSlotRoll();
        }

        const chars = getRoleChars();
        const totalChars = chars.length;
        if (totalChars > 0) {
          const eased = easeInOutSine(progress);
          const center = -margin + eased * (totalChars - 1 + margin * 2);
          for (let i = 0; i < totalChars; i += 1) {
            const span = chars[i];
            if (!span) continue;
            const lit = gaussianWave(Math.abs(i - center), sigma);
            if (lit > 0.004) {
              span.style.setProperty('--lit', lit.toFixed(3));
              span.style.setProperty('--char-y', `${(-lit * 3.5).toFixed(2)}px`);
              span.style.setProperty('--char-s', '1');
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
  }, [advanceRoleWithSlotRoll, getRoleChars, stopActiveBeat]);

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
      if (hovering && (activeBeatRef.current === 'role' || roleClickRafRef.current)) {
        stopActiveBeat(false);
      }
    },
    [stopActiveBeat],
  );

  const handleRoleClick = () => {
    if (prefersReducedMotion()) {
      advanceRoleWithSlotRoll();
      return;
    }
    stopActiveBeat(true);
    advanceRoleWithSlotRoll();
    nextIsNameRef.current = true;
    scheduleNextRef.current(CALM_GAP_MS + 900);

    // Silky left-to-right Gaussian shine sweep across the rolling prefix and gliding suffix
    roleClickRafRef.current = window.requestAnimationFrame(() => {
      const chars = getRoleChars();
      if (!chars.length) {
        roleClickRafRef.current = 0;
        return;
      }
      roleBtnRef.current?.setAttribute('data-shining', 'true');
      const startTime = performance.now();
      const sigma = 2.4;
      const margin = sigma * 3.1;
      const step = (now: number) => {
        if (prefersReducedMotion() || roleHoveringRef.current) {
          roleBtnRef.current?.removeAttribute('data-shining');
          roleClickRafRef.current = 0;
          return;
        }
        const p = (now - startTime) / ROLE_CLICK_SHINE_MS;
        if (p >= 1) {
          roleBtnRef.current?.removeAttribute('data-shining');
          roleClickRafRef.current = 0;
          resetRoleChars();
          return;
        }
        const eased = easeInOutSine(p);
        const center = -margin + eased * (chars.length - 1 + margin * 2);
        for (let i = 0; i < chars.length; i += 1) {
          const span = chars[i];
          if (!span) continue;
          const lit = gaussianWave(Math.abs(i - center), sigma);
          span.style.setProperty('--lit', lit > 0.004 ? lit.toFixed(3) : '0');
          span.style.setProperty('--char-y', lit > 0.004 ? `${(-lit * 3.5).toFixed(2)}px` : '0px');
          span.style.setProperty('--char-s', '1');
        }
        roleClickRafRef.current = window.requestAnimationFrame(step);
      };
      roleClickRafRef.current = window.requestAnimationFrame(step);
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

  const handleDiscordClick = () => {
    const copied = `Copied Discord username: ${PROFILE.discordHandle}`;
    const fallback = `Discord: ${PROFILE.discordHandle}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(PROFILE.discordHandle).then(
        () => onAnnounce(copied),
        () => onAnnounce(fallback),
      );
      return;
    }
    onAnnounce(fallback);
  };

  return (
    <section ref={sectionRef} className="hero-section" id="home" aria-label="Hero">
      <div className="section-inner">
        <h1
          ref={headingRef}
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
            <span
              className="hero-role-prefix-slot"
              data-rolling={isRolling ? 'true' : undefined}
            >
              {swapState.exitingPrefix !== null ? (
                <span
                  key={`exit-${swapState.seq}`}
                  className="hero-role-prefix-layer is-exiting"
                  aria-hidden="true"
                >
                  {swapState.exitingPrefix}
                </span>
              ) : null}
              <span
                key={`enter-${swapState.seq}`}
                className={`hero-role-prefix-layer${swapState.seq > 0 ? ' is-entering' : ''}`}
              >
                <KineticText
                  text={currentPrefix}
                  maxHop={9}
                  radius={130}
                  onCharsReady={handlePrefixCharsReady}
                  onHoverChange={handleRoleHoverChange}
                />
              </span>
            </span>
            {currentSuffix ? (
              <span ref={suffixRef} className="hero-role-suffix">
                <KineticText
                  text={currentSuffix}
                  maxHop={9}
                  radius={130}
                  onCharsReady={handleSuffixCharsReady}
                  onHoverChange={handleRoleHoverChange}
                />
              </span>
            ) : null}
          </button>
        </p>

        <div className="hero-meta-row reveal" data-revealed="true">
          <div className="contact-block">
            <p className="contact-label" aria-label={PROFILE.contactLabel}>
              <KineticText text={PROFILE.contactLabel} maxHop={8} radius={110} />
            </p>
            <div className="contact-links">
              <a
                className="contact-email"
                href={`mailto:${PROFILE.email}`}
                aria-label={PROFILE.email}
              >
                <KineticText text={PROFILE.email} maxHop={7} radius={115} />
              </a>
              <span className="contact-sep" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                className="contact-email contact-link-btn"
                aria-label={`Copy Discord username ${PROFILE.discordHandle}`}
                onClick={handleDiscordClick}
              >
                <KineticText text={`discord: ${PROFILE.discordHandle}`} maxHop={7} radius={115} />
              </button>
              <span className="contact-sep" aria-hidden="true">
                /
              </span>
              <a
                className="contact-email"
                href={PROFILE.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile"
              >
                <KineticText text="linkedin" maxHop={7} radius={115} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
