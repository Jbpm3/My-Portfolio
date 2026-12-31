import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PROFILE } from '../data/portfolio';
import {
  CTA_BEAT_MS, HERO_HEARTBEAT_MS, INITIAL_IDLE_DELAY_MS, NAME_BEAT_MS, ROLE_BEAT_MS,
  ROLE_CLICK_SHINE_MS, ROLE_ROLL_MS, createChoreographerState, onBeatComplete, onBeatTick,
  onClickCta, onClickRole, onEnvironmentChange, onHoverCta, onHoverNameLine, onHoverRole,
  resetKineticSpans, runGaussianWave, splitRoleTitle, type ActiveIdleActor, type ChoreographerState,
} from '../lib/choreographer';
import { clamp, isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { SPRING_PRESETS, createChannel, useSpring } from '../lib/spring';
import { DownIcon } from './Icons';
import { KineticText } from './KineticText';
import './HeroSection.css';

const CTA_LABEL = 'scroll down';
const CTA_CHARS = Array.from(CTA_LABEL);

export function HeroSection({ onAnnounce }: { readonly onAnnounce: (message: string) => void }) {
  const [roleIndex, setRoleIndex] = useState(0);
  const [swapState, setSwapState] = useState<{ seq: number; exitingPrefix: string | null }>({ seq: 0, exitingPrefix: null });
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
  const choreoRef = useRef<ChoreographerState>(createChoreographerState(false));
  const cancelWaveRef = useRef<(() => void) | null>(null);
  const cancelRoleClickRef = useRef<(() => void) | null>(null);
  const roleRollTimerRef = useRef(0);

  const { ch: ctaCh, runner: ctaRunner } = useSpring(
    () => ({
      x: createChannel(0, SPRING_PRESETS.heroCtaPos, 0.05, 0.25),
      y: createChannel(0, SPRING_PRESETS.heroCtaPos, 0.05, 0.25),
      s: createChannel(1, SPRING_PRESETS.heroCtaScale, 0.001, 0.01),
    }),
    ({ x, y, s }) => {
      setVars(ctaRef.current, { '--mag-x': `${x.v.toFixed(2)}px`, '--mag-y': `${y.v.toFixed(2)}px`, '--mag-s': s.v.toFixed(4) });
      setVars(innerRef.current, { '--mag-ix': `${(x.v * 0.38).toFixed(2)}px`, '--mag-iy': `${(y.v * 0.38).toFixed(2)}px` });
    },
    [0, 0, 1],
  );

  const handleTopCharsReady = useCallback((c: (HTMLSpanElement | null)[]) => { topCharsRef.current = c; }, []);
  const handleBottomCharsReady = useCallback((c: (HTMLSpanElement | null)[]) => { bottomCharsRef.current = c; }, []);
  const handlePrefixCharsReady = useCallback((c: (HTMLSpanElement | null)[]) => { rolePrefixCharsRef.current = c; }, []);
  const handleSuffixCharsReady = useCallback((c: (HTMLSpanElement | null)[]) => { roleSuffixCharsRef.current = c; }, []);
  const getRoleChars = useCallback(
    () => [...rolePrefixCharsRef.current, ...roleSuffixCharsRef.current].filter((el): el is HTMLSpanElement => el !== null),
    [],
  );

  useEffect(() => { roleIndexRef.current = roleIndex; }, [roleIndex]);

  useLayoutEffect(() => {
    const prevLeft = prevSuffixLeftRef.current;
    prevSuffixLeftRef.current = null;
    const suffixEl = suffixRef.current;
    if (prevLeft === null || !suffixEl || prefersReducedMotion() || typeof suffixEl.animate !== 'function') return;
    const deltaX = prevLeft - suffixEl.getBoundingClientRect().left;
    if (Math.abs(deltaX) < 0.5) return;
    suffixEl.animate(
      [{ transform: `translate3d(${deltaX.toFixed(2)}px, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
      { duration: ROLE_ROLL_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }, [swapState.seq]);

  useEffect(() => () => { if (roleRollTimerRef.current) window.clearTimeout(roleRollTimerRef.current); }, []);

  const advanceRoleWithSlotRoll = useCallback(() => {
    const prevPrefix = splitRoleTitle(PROFILE.workTitles[roleIndexRef.current] ?? PROFILE.workTitles[0]).prefix;
    const nextIndex = (roleIndexRef.current + 1) % PROFILE.workTitles.length;
    roleIndexRef.current = nextIndex;
    if (!prefersReducedMotion() && suffixRef.current) prevSuffixLeftRef.current = suffixRef.current.getBoundingClientRect().left;
    setRoleIndex(nextIndex);
    if (prefersReducedMotion()) {
      setSwapState((p) => ({ seq: p.seq + 1, exitingPrefix: null }));
      setIsRolling(false);
      return;
    }
    if (roleRollTimerRef.current) window.clearTimeout(roleRollTimerRef.current);
    setSwapState((p) => ({ seq: p.seq + 1, exitingPrefix: prevPrefix }));
    setIsRolling(true);
    roleRollTimerRef.current = window.setTimeout(() => {
      roleRollTimerRef.current = 0;
      setIsRolling(false);
      setSwapState((p) => ({ ...p, exitingPrefix: null }));
    }, ROLE_ROLL_MS);
  }, []);

  const resetCtaWave = useCallback(() => {
    for (const s of ctaCharsRef.current) setVars(s, { '--cta-char-y': '0px', '--cta-char-s': '1', '--cta-char-r': '0deg' });
    setVars(ctaArrowRef.current, { '--cta-arrow-y': '0px' });
  }, []);

  const stopActiveVisuals = useCallback(
    (actor: ActiveIdleActor | 'all', resetVisuals: boolean) => {
      cancelWaveRef.current?.(); cancelWaveRef.current = null;
      cancelRoleClickRef.current?.(); cancelRoleClickRef.current = null;
      headingRef.current?.removeAttribute('data-shining');
      ctaRef.current?.removeAttribute('data-shining');
      roleBtnRef.current?.removeAttribute('data-shining');
      if (!resetVisuals) return;
      if (actor === 'name' || actor === 'all') resetKineticSpans([...topCharsRef.current, ...bottomCharsRef.current]);
      if (actor === 'cta' || actor === 'all') resetCtaWave();
      if (actor === 'role' || actor === 'all') resetKineticSpans(getRoleChars());
    },
    [getRoleChars, resetCtaWave],
  );

  // Constant-interval 3000ms Hero idle choreographer (O-38, O-39, O-55)
  useEffect(() => {
    const reduced = prefersReducedMotion();
    choreoRef.current = createChoreographerState(reduced);
    if (reduced) return;

    const launchActor = (actor: ActiveIdleActor) => {
      if (actor === 'name') {
        const spans = [...topCharsRef.current, ...bottomCharsRef.current].filter((el): el is HTMLSpanElement => el !== null);
        if (!spans.length) { choreoRef.current = onBeatComplete(choreoRef.current); return; }
        headingRef.current?.setAttribute('data-shining', 'true');
        cancelWaveRef.current = runGaussianWave({
          getSpans: () => spans, durationMs: NAME_BEAT_MS, sigma: 2.6, liftPx: 6.5, scaleBoost: 0.038, rotateDeg: 1.4,
          shouldContinue: () => choreoRef.current.active === 'name' && !prefersReducedMotion(),
          onDone: (ok) => {
            headingRef.current?.removeAttribute('data-shining');
            cancelWaveRef.current = null;
            if (ok) resetKineticSpans(spans);
            choreoRef.current = onBeatComplete(choreoRef.current);
          },
        });
      } else if (actor === 'cta') {
        const spans = ctaCharsRef.current.filter((el): el is HTMLSpanElement => el !== null);
        if (!spans.length) { choreoRef.current = onBeatComplete(choreoRef.current); return; }
        ctaRef.current?.setAttribute('data-shining', 'true');
        cancelWaveRef.current = runGaussianWave({
          getSpans: () => spans, durationMs: CTA_BEAT_MS, sigma: 2.15, liftPx: 5.2, scaleBoost: 0.085, rotateDeg: 2.1, varPrefix: 'cta',
          shouldContinue: () => choreoRef.current.active === 'cta' && !prefersReducedMotion(),
          onProgress: (p) => {
            const w = Math.sin(clamp((p - 0.42) / 0.54, 0, 1) * Math.PI);
            setVars(ctaArrowRef.current, { '--cta-arrow-y': `${(w * w * 4.5).toFixed(2)}px` });
          },
          onDone: () => {
            ctaRef.current?.removeAttribute('data-shining');
            cancelWaveRef.current = null;
            resetCtaWave();
            choreoRef.current = onBeatComplete(choreoRef.current);
          },
        });
      } else {
        roleBtnRef.current?.setAttribute('data-shining', 'true');
        let swapped = false;
        cancelWaveRef.current = runGaussianWave({
          getSpans: getRoleChars, durationMs: ROLE_BEAT_MS, sigma: 2.6, liftPx: 3.5, scaleBoost: 0, rotateDeg: 0,
          shouldContinue: () => choreoRef.current.active === 'role' && !prefersReducedMotion(),
          onProgress: (p) => { if (!swapped && p >= 0.14) { swapped = true; advanceRoleWithSlotRoll(); } },
          onDone: (ok) => {
            roleBtnRef.current?.removeAttribute('data-shining');
            cancelWaveRef.current = null;
            if (ok) resetKineticSpans(getRoleChars());
            choreoRef.current = onBeatComplete(choreoRef.current);
          },
        });
      }
    };

    const tick = () => {
      const { state, start } = onBeatTick(choreoRef.current);
      choreoRef.current = state;
      if (start) launchActor(start);
    };

    const initialTimer = window.setTimeout(tick, INITIAL_IDLE_DELAY_MS);
    const heartbeat = window.setInterval(tick, HERO_HEARTBEAT_MS);
    const onVis = () => {
      const res = onEnvironmentChange(choreoRef.current, { visible: !document.hidden });
      choreoRef.current = res.state;
      if (res.cancelActive) stopActiveVisuals('all', true);
    };
    document.addEventListener('visibilitychange', onVis);

    const observer = 'IntersectionObserver' in window && sectionRef.current
      ? new IntersectionObserver((entries) => {
          const entry = entries[0];
          if (!entry) return;
          const res = onEnvironmentChange(choreoRef.current, { inView: entry.isIntersecting });
          choreoRef.current = res.state;
          if (res.cancelActive) stopActiveVisuals('all', true);
        }, { threshold: 0.12 })
      : null;
    if (observer && sectionRef.current) observer.observe(sectionRef.current);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(heartbeat);
      stopActiveVisuals('all', true);
      document.removeEventListener('visibilitychange', onVis);
      observer?.disconnect();
    };
  }, [advanceRoleWithSlotRoll, getRoleChars, resetCtaWave, stopActiveVisuals]);

  const makeNameHover = useCallback(
    (line: 'top' | 'bottom') => (hovering: boolean) => {
      const res = onHoverNameLine(choreoRef.current, line, hovering);
      choreoRef.current = res.state;
      if (res.cancelActive) stopActiveVisuals('name', res.resetVisuals);
    },
    [stopActiveVisuals],
  );
  const handleTopHover = useCallback((h: boolean) => makeNameHover('top')(h), [makeNameHover]);
  const handleBottomHover = useCallback((h: boolean) => makeNameHover('bottom')(h), [makeNameHover]);

  const handleRoleHover = useCallback(
    (hovering: boolean) => {
      const res = onHoverRole(choreoRef.current, hovering);
      choreoRef.current = res.state;
      if (res.cancelActive || (hovering && cancelRoleClickRef.current)) stopActiveVisuals('role', false);
    },
    [stopActiveVisuals],
  );

  const handleRoleClick = () => {
    if (prefersReducedMotion()) { advanceRoleWithSlotRoll(); return; }
    stopActiveVisuals('all', true);
    choreoRef.current = onClickRole(choreoRef.current);
    advanceRoleWithSlotRoll();
    const raf = window.requestAnimationFrame(() => {
      roleBtnRef.current?.setAttribute('data-shining', 'true');
      cancelRoleClickRef.current = runGaussianWave({
        getSpans: getRoleChars, durationMs: ROLE_CLICK_SHINE_MS, sigma: 2.4, liftPx: 3.5, scaleBoost: 0, rotateDeg: 0,
        shouldContinue: () => !prefersReducedMotion() && !choreoRef.current.roleHover,
        onDone: (ok) => {
          roleBtnRef.current?.removeAttribute('data-shining');
          cancelRoleClickRef.current = null;
          if (ok) resetKineticSpans(getRoleChars());
        },
      });
    });
    cancelRoleClickRef.current = () => window.cancelAnimationFrame(raf);
  };

  const resetCtaHover = () => {
    choreoRef.current = onHoverCta(choreoRef.current, false).state;
    ctaCh.x.target = 0; ctaCh.y.target = 0; ctaCh.s.target = 1;
    ctaRunner.kick();
  };

  const handleDiscordClick = () => {
    const copied = `Copied Discord username: ${PROFILE.discordHandle}`;
    const fallback = `Discord: ${PROFILE.discordHandle}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(PROFILE.discordHandle).then(() => onAnnounce(copied), () => onAnnounce(fallback));
    } else onAnnounce(fallback);
  };

  return (
    <section ref={sectionRef} className="hero-section" id="home" aria-label="Hero">
      <div className="section-inner">
        <h1 ref={headingRef} className="hero-heading reveal" data-revealed="true" aria-label={`${PROFILE.firstNameLine} ${PROFILE.lastNameLine}`}>
          <span className="hero-line-top">
            <KineticText text={PROFILE.firstNameLine} maxHop={22} radius={260} onCharsReady={handleTopCharsReady} onHoverChange={handleTopHover} />
          </span>
          <span className="hero-line-bottom-row">
            <span className="hero-line-bottom">
              <KineticText text={PROFILE.lastNameLine} maxHop={22} radius={260} onCharsReady={handleBottomCharsReady} onHoverChange={handleBottomHover} />
            </span>
            <a
              ref={ctaRef}
              href="#projects"
              className="hero-cta"
              aria-label={CTA_LABEL}
              onPointerEnter={() => {
                const res = onHoverCta(choreoRef.current, true);
                choreoRef.current = res.state;
                if (res.cancelActive) stopActiveVisuals('cta', true);
              }}
              onPointerMove={(e) => {
                if (prefersReducedMotion() || !isFinePointer()) return;
                const r = e.currentTarget.getBoundingClientRect();
                if (!r.width || !r.height) return;
                ctaCh.x.target = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1) * 22;
                ctaCh.y.target = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1) * 14;
                ctaCh.s.target = 1.1;
                ctaRunner.kick();
              }}
              onPointerDown={() => { if (!prefersReducedMotion() && isFinePointer()) { ctaCh.s.target = 0.93; ctaRunner.kick(); } }}
              onPointerUp={() => { if (!prefersReducedMotion() && isFinePointer()) { ctaCh.s.target = 1.1; ctaRunner.kick(); } }}
              onPointerLeave={resetCtaHover}
              onPointerCancel={resetCtaHover}
              onClick={() => {
                const res = onClickCta(choreoRef.current);
                choreoRef.current = res.state;
                if (res.cancelActive) stopActiveVisuals('cta', true);
              }}
            >
              <span ref={innerRef} className="hero-cta-inner">
                <span className="cta-text" aria-hidden="true">
                  {CTA_CHARS.map((ch, idx) => (
                    <span key={`${idx}-${ch}`} ref={(el) => { ctaCharsRef.current[idx] = el; }} className="cta-char">
                      {ch === ' ' ? '\u00A0' : ch}
                    </span>
                  ))}
                </span>
                <DownIcon className="cta-arrow" svgRef={ctaArrowRef} />
              </span>
            </a>
          </span>
        </h1>

        <p className="hero-role reveal" data-revealed="true">
          <button ref={roleBtnRef} type="button" className="hero-role-btn" aria-label={currentRole} onClick={handleRoleClick}>
            <span className="hero-role-prefix-slot" data-rolling={isRolling ? 'true' : undefined}>
              {swapState.exitingPrefix !== null && (
                <span key={`exit-${swapState.seq}`} className="hero-role-prefix-layer is-exiting" aria-hidden="true">{swapState.exitingPrefix}</span>
              )}
              <span key={`enter-${swapState.seq}`} className={`hero-role-prefix-layer${swapState.seq > 0 ? ' is-entering' : ''}`}>
                <KineticText text={currentPrefix} maxHop={9} radius={130} onCharsReady={handlePrefixCharsReady} onHoverChange={handleRoleHover} />
              </span>
            </span>
            {currentSuffix && (
              <span ref={suffixRef} className="hero-role-suffix">
                <KineticText text={currentSuffix} maxHop={9} radius={130} onCharsReady={handleSuffixCharsReady} onHoverChange={handleRoleHover} />
              </span>
            )}
          </button>
        </p>

        <div className="hero-meta-row reveal" data-revealed="true">
          <div className="contact-block">
            <p className="contact-label" aria-label={PROFILE.contactLabel}>
              <KineticText text={PROFILE.contactLabel} maxHop={8} radius={110} />
            </p>
            <div className="contact-links">
              <span className="contact-group">
                <a className="contact-email" href={`mailto:${PROFILE.email}`} aria-label={PROFILE.email}>
                  <KineticText text={PROFILE.email} maxHop={7} radius={115} />
                </a>
                <span className="contact-sep" aria-hidden="true">/</span>
                <a className="contact-email" href={PROFILE.githubUrl} target="_blank" rel="noopener noreferrer" aria-label="GitHub profile">
                  <KineticText text="github" maxHop={7} radius={115} />
                </a>
              </span>
              <span className="contact-sep contact-sep-break" aria-hidden="true">/</span>
              <span className="contact-group">
                <a className="contact-email" href={PROFILE.linkedinUrl} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile">
                  <KineticText text="linkedin" maxHop={7} radius={115} />
                </a>
                <span className="contact-sep" aria-hidden="true">/</span>
                <a className="contact-email" href={PROFILE.resumeUrl} target="_blank" rel="noopener noreferrer" aria-label="Resume PDF">
                  <KineticText text="resume" maxHop={7} radius={115} />
                </a>
                <span className="contact-sep" aria-hidden="true">/</span>
                <button type="button" className="contact-email contact-link-btn" aria-label={`Copy Discord username ${PROFILE.discordHandle}`} onClick={handleDiscordClick}>
                  <KineticText text={`discord: ${PROFILE.discordHandle}`} maxHop={7} radius={115} />
                </button>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
