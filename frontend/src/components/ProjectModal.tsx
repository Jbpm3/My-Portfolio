import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PROJECTS, type Frame2Tile } from '../data/portfolio';
import { resetKineticSpans, runGaussianWave } from '../lib/choreographer';
import { clamp, isFinePointer, prefersReducedMotion, setVars } from '../lib/motion';
import { createSurfaceMotion } from '../lib/pointerEffects';
import { SPRING_PRESETS, createChannel, useSpring } from '../lib/spring';
import { isPortraitShot, resolveSlideOnActiveChange } from '../lib/uiHelpers';
import { BackIcon, CloseIcon, ExternalArrowIcon, ForwardIcon, StepArrowIcon } from './Icons';
import { KineticText } from './KineticText';
import './ProjectModal.css';

interface ProjectModalProps {
  readonly activeIndex: number | null;
  readonly originRect: DOMRect | null;
  readonly onClose: () => void;
  readonly onSelectIndex: (index: number) => void;
}

const EASE_APPLE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const pillMotion = createSurfaceMotion<HTMLElement>({ scaleVar: '--pill-s', liftVar: '--pill-y', txVar: '--pill-tx', tyVar: '--pill-ty', sheenVars: ['--mx', '--my'], hoverScale: 1.1, hoverLiftPx: -4, tiltDeg: 12, pressScale: 0.93, pressLiftPx: -1 });
const frame2Motion = createSurfaceMotion<HTMLElement>({ scaleVar: '--f2-s', liftVar: '--f2-y', sheenVars: ['--mx', '--my'], hoverScale: 1.025, hoverLiftPx: -5 });
const stepBtnMotion = createSurfaceMotion<HTMLButtonElement>({ scaleVar: '--step-s', liftVar: '--step-y', txVar: '--step-tx', tyVar: '--step-ty', sheenVars: ['--mx', '--my'], hoverScale: 1.022, hoverLiftPx: -4, tiltDeg: 7, pressScale: 0.965, pressLiftPx: 1 });

function cancelAnimations(el: HTMLElement | null): void {
  if (!el) return;
  for (const anim of el.getAnimations()) {
    anim.onfinish = null;
    anim.oncancel = null;
    anim.cancel();
  }
}

function Frame2Card({ tile, className }: { readonly tile: Frame2Tile; readonly className: string }) {
  const w = tile.imageWidth ?? 1280;
  const h = tile.imageHeight ?? 800;
  return (
    <div className={`frame2-tile ${className}${tile.imageUrl ? ' has-shot' : ''}`} {...frame2Motion}>
      {tile.imageUrl && (
        <img className={`frame2-tile-shot${isPortraitShot(w, h) ? ' is-portrait' : ''}`} src={tile.imageUrl} alt={tile.imageAlt ?? tile.title} width={w} height={h} loading="lazy" decoding="async" />
      )}
      <div className="frame2-tile-copy">
        <span className="frame2-kicker">{tile.kicker}</span>
        <span className="frame2-title">{tile.title}</span>
        {tile.detail && <span className="frame2-detail">{tile.detail}</span>}
      </div>
    </div>
  );
}

function ModalDividerRow({ toSlide, repoUrl, onToggle }: { readonly toSlide: 0 | 1; readonly repoUrl: string; readonly onToggle: (s: 0 | 1) => void }) {
  return (
    <div className="modal-divider-row">
      <button type="button" className="modal-slide-toggle" onClick={() => onToggle(toSlide)}>
        {toSlide === 0 ? (
          <>
            <BackIcon />
            <span>project details</span>
          </>
        ) : (
          <>
            <span>screenshots &amp; features</span>
            <ForwardIcon />
          </>
        )}
      </button>
      <a className="modal-repo-link" href={repoUrl} target="_blank" rel="noopener noreferrer">
        <span>view repository</span>
        <ForwardIcon />
      </a>
    </div>
  );
}

export function ProjectModal({ activeIndex, originRect, onClose, onSelectIndex }: ProjectModalProps) {
  const [expandedForIndex, setExpandedForIndex] = useState<number | null>(null);
  const [slidePage, setSlidePage] = useState<0 | 1>(0);
  const [prevActiveIndex, setPrevActiveIndex] = useState<number | null>(activeIndex);

  if (activeIndex !== prevActiveIndex) {
    setPrevActiveIndex(activeIndex);
    const nextSlide = resolveSlideOnActiveChange(prevActiveIndex, activeIndex, slidePage);
    if (nextSlide !== slidePage) setSlidePage(nextSlide);
  }

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const morphCoverRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const titleCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const titleHoveringRef = useRef(false);
  const cancelTitleWaveRef = useRef<(() => void) | null>(null);
  const closingRef = useRef(false);
  const switchingRef = useRef(false);
  const transitionGenRef = useRef(0);
  const wasOpenRef = useRef(false);
  const swipeRef = useRef({ active: false, pointerId: -1, startX: 0, startY: 0, dx: 0, locked: false });

  const { ch: closeCh, runner: closeRunner } = useSpring(
    () => ({
      x: createChannel(0, SPRING_PRESETS.modalClosePos, 0.05, 0.25),
      y: createChannel(0, SPRING_PRESETS.modalClosePos, 0.05, 0.25),
      s: createChannel(1, SPRING_PRESETS.modalCloseScale, 0.001, 0.01),
      r: createChannel(0, SPRING_PRESETS.modalCloseRot, 0.15, 0.5),
    }),
    ({ x, y, s, r }) => setVars(closeBtnRef.current, { '--x-mx': `${x.v.toFixed(2)}px`, '--x-my': `${y.v.toFixed(2)}px`, '--x-ms': s.v.toFixed(4), '--x-mr': `${r.v.toFixed(2)}deg` }),
    [0, 0, 1, 0],
  );

  const handleTitleCharsReady = useCallback((c: (HTMLSpanElement | null)[]) => { titleCharsRef.current = c; }, []);
  const stopTitleWave = useCallback((reset: boolean) => {
    cancelTitleWaveRef.current?.(); cancelTitleWaveRef.current = null;
    if (reset) resetKineticSpans(titleCharsRef.current);
  }, []);
  const handleTitleHover = useCallback((h: boolean) => { titleHoveringRef.current = h; if (h) stopTitleWave(false); }, [stopTitleWave]);

  useEffect(() => {
    if (activeIndex === null || prefersReducedMotion()) return;
    const runWave = () => {
      if (prefersReducedMotion() || document.hidden || titleHoveringRef.current) return;
      const chars = titleCharsRef.current.filter((el): el is HTMLSpanElement => el !== null);
      if (!chars.length) return;
      stopTitleWave(false);
      cancelTitleWaveRef.current = runGaussianWave({
        getSpans: () => chars, durationMs: 900, sigma: 1.4, liftPx: 7, scaleBoost: 0.06, rotateDeg: 2.5,
        shouldContinue: () => !prefersReducedMotion() && !document.hidden && !titleHoveringRef.current,
        onDone: (ok) => { cancelTitleWaveRef.current = null; if (ok) resetKineticSpans(chars); },
      });
    };
    const t0 = window.setTimeout(runWave, 1000);
    const iv = window.setInterval(runWave, 3000);
    return () => { window.clearTimeout(t0); window.clearInterval(iv); stopTitleWave(true); };
  }, [activeIndex, stopTitleWave]);

  const resetCloseSpring = () => { closeCh.x.target = 0; closeCh.y.target = 0; closeCh.s.target = 1; closeCh.r.target = 0; closeRunner.kick(); };

  const computeFlip = useCallback((dialog: HTMLElement) => {
    if (!originRect) return { dx: 0, dy: 24, sx: 0.84, sy: 0.84 };
    const t = dialog.getBoundingClientRect();
    if (!t.width || !t.height) return { dx: 0, dy: 24, sx: 0.84, sy: 0.84 };
    return {
      dx: originRect.left + originRect.width * 0.5 - (t.left + t.width * 0.5),
      dy: originRect.top + originRect.height * 0.5 - (t.top + t.height * 0.5),
      sx: clamp(originRect.width / t.width, 0.28, 0.92),
      sy: clamp(originRect.height / t.height, 0.28, 0.92),
    };
  }, [originRect]);

  const handleRequestClose = useCallback(() => {
    if (closingRef.current) return;
    transitionGenRef.current += 1;
    switchingRef.current = false;
    const dialog = dialogRef.current;
    if (prefersReducedMotion() || !dialog || typeof dialog.animate !== 'function') {
      wasOpenRef.current = false; setSlidePage(0); onClose(); return;
    }

    closingRef.current = true;
    const { dx, dy, sx, sy } = computeFlip(dialog);
    cancelAnimations(dialog);
    backdropRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: EASE_APPLE, fill: 'forwards' });
    contentRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
    morphCoverRef.current?.animate([{ opacity: 0 }, { opacity: 0.92 }], { duration: 160, easing: EASE_APPLE, fill: 'forwards' });

    let finalized = false;
    const finalize = () => {
      if (finalized) return;
      finalized = true; closingRef.current = false; wasOpenRef.current = false; setSlidePage(0); onClose();
    };
    const anim = dialog.animate(
      [
        { offset: 0, transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '52px', opacity: 1 },
        { offset: 0.72, transform: `translate3d(${(dx * 0.84).toFixed(1)}px, ${(dy * 0.84).toFixed(1)}px, 0) scale(${(sx + (1 - sx) * 0.14).toFixed(3)}, ${(sy + (1 - sy) * 0.14).toFixed(3)})`, borderRadius: '58px', opacity: 0.92 },
        { offset: 1, transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, borderRadius: '60px', opacity: 0 },
      ],
      { duration: 250, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
    );
    anim.onfinish = finalize; anim.oncancel = finalize;
    window.setTimeout(finalize, 290);
  }, [computeFlip, onClose]);

  const handleSwitchProject = useCallback((targetIndex: number, dir: 'prev' | 'next') => {
    const dialog = dialogRef.current;
    if (closingRef.current) return;
    if (switchingRef.current || prefersReducedMotion() || !dialog || typeof dialog.animate !== 'function') {
      setSlidePage(0); onSelectIndex(targetIndex); return;
    }

    const myGen = ++transitionGenRef.current;
    switchingRef.current = true;
    cancelAnimations(dialog);
    const s = dir === 'next' ? 1 : -1;
    const outAnim = dialog.animate(
      [
        { offset: 0, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
        { offset: 0.24, transform: `translate3d(${10 * s}px, 0, 0) scale(0.97) rotate(${0.8 * s}deg)`, opacity: 1 },
        { offset: 1, transform: `translate3d(${-94 * s}%, 0, 0) scale(0.92) rotate(${-2.1 * s}deg)`, opacity: 0.14 },
      ],
      { duration: 210, easing: 'cubic-bezier(0.38, 0, 0.72, 1)', fill: 'forwards' },
    );

    let swapped = false;
    const runIncoming = () => {
      if (swapped || closingRef.current || transitionGenRef.current !== myGen) { switchingRef.current = false; return; }
      swapped = true; setSlidePage(0); onSelectIndex(targetIndex);
      window.requestAnimationFrame(() => {
        const el = dialogRef.current;
        if (!el || closingRef.current || transitionGenRef.current !== myGen) { switchingRef.current = false; return; }
        cancelAnimations(el);
        const inAnim = el.animate(
          [
            { offset: 0, transform: `translate3d(${96 * s}%, 0, 0) scale(0.92) rotate(${2 * s}deg)`, opacity: 0.2 },
            { offset: 0.56, transform: `translate3d(${-30 * s}px, 0, 0) scale(1.022) rotate(${-0.9 * s}deg)`, opacity: 1 },
            { offset: 0.8, transform: `translate3d(${7 * s}px, 0, 0) scale(0.996) rotate(${0.25 * s}deg)`, opacity: 1 },
            { offset: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
          ],
          { duration: 500, easing: EASE_APPLE, fill: 'both' },
        );
        const done = () => { if (transitionGenRef.current === myGen) switchingRef.current = false; };
        inAnim.onfinish = done; inAnim.oncancel = done;
        window.setTimeout(done, 540);
      });
    };
    outAnim.onfinish = runIncoming;
    outAnim.oncancel = null;
    window.setTimeout(runIncoming, 250);
  }, [onSelectIndex]);

  useLayoutEffect(() => {
    if (activeIndex === null) { wasOpenRef.current = false; closingRef.current = false; return; }
    const isFresh = !wasOpenRef.current;
    wasOpenRef.current = true;
    const dialog = dialogRef.current;
    if (!isFresh || prefersReducedMotion() || !dialog || typeof dialog.animate !== 'function') return;

    const { dx, dy, sx, sy } = computeFlip(dialog);
    backdropRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: EASE_APPLE, fill: 'both' });
    const coverAnim = morphCoverRef.current?.animate([{ offset: 0, opacity: 1 }, { offset: 0.35, opacity: 0 }, { offset: 1, opacity: 0 }], { duration: 480, easing: EASE_APPLE, fill: 'both' });
    const contentAnim = contentRef.current?.animate([{ offset: 0, opacity: 0 }, { offset: 0.14, opacity: 0 }, { offset: 0.52, opacity: 1 }, { offset: 1, opacity: 1 }], { duration: 480, easing: EASE_APPLE, fill: 'both' });
    const anim = dialog.animate(
      [
        { offset: 0, transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, borderRadius: '60px', opacity: 1 },
        { offset: 0.62, transform: 'translate3d(0, 0, 0) scale(1.038)', borderRadius: '52px', opacity: 1 },
        { offset: 0.84, transform: 'translate3d(0, 0, 0) scale(0.995)', borderRadius: '52px', opacity: 1 },
        { offset: 1, transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '52px', opacity: 1 },
      ],
      { duration: 480, easing: EASE_APPLE, fill: 'both' },
    );
    return () => { anim.cancel(); coverAnim?.cancel(); contentAnim?.cancel(); };
  }, [activeIndex, computeFlip]);

  useLayoutEffect(() => {
    if (activeIndex === null) return;
    closeBtnRef.current?.focus();
    const backdrop = backdropRef.current;
    const onBackdropClick = (e: MouseEvent) => { if (e.target === backdrop) handleRequestClose(); };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); handleRequestClose(); return; }
      if (e.key === 'ArrowRight') { setSlidePage(1); return; }
      if (e.key === 'ArrowLeft') { setSlidePage(0); return; }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter((el) => el.offsetParent !== null && !el.closest('[inert]'));
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    backdrop?.addEventListener('click', onBackdropClick);
    document.addEventListener('keydown', onKeyDown);
    return () => { backdrop?.removeEventListener('click', onBackdropClick); document.removeEventListener('keydown', onKeyDown); };
  }, [activeIndex, handleRequestClose]);

  if (activeIndex === null) return null;

  const total = PROJECTS.length;
  const safeIndex = ((activeIndex % total) + total) % total;
  const prevIndex = (safeIndex - 1 + total) % total;
  const nextIndex = (safeIndex + 1) % total;
  const project = PROJECTS[safeIndex];
  const prevProject = PROJECTS[prevIndex];
  const nextProject = PROJECTS[nextIndex];
  if (!project || !prevProject || !nextProject) return null;

  const visibleTags = expandedForIndex === safeIndex ? project.tags : project.tags.slice(0, 3);
  const hiddenTagCount = project.tags.length - visibleTags.length;
  const { frame2 } = project;

  const finishSlideSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const sw = swipeRef.current;
    if (!sw.active || e.pointerId !== sw.pointerId) return;
    sw.active = false; sw.pointerId = -1;
    trackRef.current?.classList.remove('is-swiping');
    trackRef.current?.style.setProperty('--swipe-dx', '0px');
    if (sw.locked) {
      if (sw.dx < -42 && slidePage === 0) setSlidePage(1);
      else if (sw.dx > 42 && slidePage === 1) setSlidePage(0);
    }
    sw.dx = 0; sw.locked = false;
  };

  return (
    <div ref={backdropRef} className="modal-backdrop">
      <div ref={dialogRef} className="project-modal frosted-glass" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div ref={morphCoverRef} className={`modal-morph-cover ${project.toneClass}`} aria-hidden="true">
          <img className="modal-morph-logo" src={project.logoUrl} width={project.logoWidth} height={project.logoHeight} alt="" loading="lazy" decoding="async" />
        </div>

        <div ref={contentRef} className="modal-inner-content">
          <div className="modal-top-bar">
            <div className="modal-title-group">
              <p className="modal-category">{project.category}</p>
              <h2 className="modal-title" id="modal-title" aria-label={project.name}>
                <KineticText key={project.id} text={project.name} maxHop={14} radius={140} onCharsReady={handleTitleCharsReady} onHoverChange={handleTitleHover} />
              </h2>
            </div>

            <div className="modal-actions">
              <a className="modal-ext-link" href={project.liveUrl} target="_blank" rel="noopener noreferrer">
                <span>{project.liveLabel}</span><ExternalArrowIcon size={20} />
              </a>
              <button
                ref={closeBtnRef}
                type="button"
                className="modal-close"
                aria-label="Close project details"
                onClick={handleRequestClose}
                onPointerMove={(e) => {
                  if (prefersReducedMotion() || !isFinePointer()) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  if (!r.width || !r.height) return;
                  closeCh.x.target = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1) * 10;
                  closeCh.y.target = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1) * 10;
                  closeCh.s.target = 1.16; closeCh.r.target = 90; closeRunner.kick();
                }}
                onPointerDown={() => { if (!prefersReducedMotion()) { closeCh.s.target = 0.9; closeRunner.kick(); } }}
                onPointerUp={() => { if (!isFinePointer()) resetCloseSpring(); }}
                onPointerCancel={resetCloseSpring}
                onPointerLeave={resetCloseSpring}
              >
                <CloseIcon size={18} />
              </button>
            </div>
          </div>

          <div
            className="modal-slides-viewport"
            onPointerDown={(e) => {
              if (e.button !== 0 || (e.target as HTMLElement | null)?.closest('a, button')) return;
              Object.assign(swipeRef.current, { active: true, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dx: 0, locked: false });
            }}
            onPointerMove={(e) => {
              const sw = swipeRef.current;
              if (!sw.active || e.pointerId !== sw.pointerId) return;
              const dx = e.clientX - sw.startX;
              const dy = e.clientY - sw.startY;
              if (!sw.locked) {
                if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) { sw.active = false; return; }
                if (Math.abs(dx) <= 8) return;
                sw.locked = true; trackRef.current?.classList.add('is-swiping');
              }
              sw.dx = dx;
              const damped = (slidePage === 0 && dx > 0) || (slidePage === 1 && dx < 0) ? dx * 0.25 : dx * 0.85;
              trackRef.current?.style.setProperty('--swipe-dx', `${damped.toFixed(1)}px`);
            }}
            onPointerUp={finishSlideSwipe}
            onPointerCancel={finishSlideSwipe}
          >
            <div ref={trackRef} className="modal-slides-track" data-slide={slidePage} style={{ '--slide-index': slidePage } as React.CSSProperties}>
              <div className="modal-slide modal-slide-overview" aria-hidden={slidePage !== 0} inert={slidePage !== 0}>
                <div className="modal-overview-body">
                  <div className="modal-hero-well">
                    {project.metrics.map((m) => (
                      <div key={m.value} className="modal-metric-box">
                        <span className="modal-metric-val">{m.value}</span>
                        <span className="modal-metric-lbl">{m.label}</span>
                      </div>
                    ))}
                  </div>
                  <div className="modal-tags-row">
                    {visibleTags.map((tag) => <span key={tag} className="coral-pill modal-stack-pill" {...pillMotion}>{tag}</span>)}
                    {hiddenTagCount > 0 && (
                      <button type="button" className="coral-pill modal-stack-pill modal-more-btn" onClick={() => setExpandedForIndex(safeIndex)} {...pillMotion}>
                        +{hiddenTagCount} more
                      </button>
                    )}
                  </div>
                  <p className="modal-desc">{project.description}</p>
                </div>
                <ModalDividerRow toSlide={1} repoUrl={project.repoUrl} onToggle={setSlidePage} />
              </div>

              <div className="modal-slide modal-slide-gallery" aria-hidden={slidePage !== 1} inert={slidePage !== 1}>
                <div className="frame2-grid">
                  <div className="frame2-left">
                    <div className="frame2-glass-2x2">
                      {frame2.leftTiles.map((t) => <Frame2Card key={t.kicker} tile={t} className="frame2-glass" />)}
                    </div>
                    <div className="frame2-tile frame2-cream-showcase" {...frame2Motion}>
                      {frame2.leftShowcase.imageUrl ? (
                        <div className="frame2-shot-wrap">
                          <img className="frame2-shot-img" src={frame2.leftShowcase.imageUrl} alt={frame2.leftShowcase.imageAlt ?? frame2.leftShowcase.title} width={1280} height={800} loading="lazy" decoding="async" />
                          <div className="frame2-shot-caption">
                            <span className="frame2-kicker">{frame2.leftShowcase.kicker}</span>
                            <span className="frame2-title">{frame2.leftShowcase.title}</span>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span className="frame2-kicker">{frame2.leftShowcase.kicker}</span>
                          <span className="frame2-title">{frame2.leftShowcase.title}</span>
                          <span className="frame2-detail">{frame2.leftShowcase.detail}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="frame2-right">
                    <div className="frame2-coral-tall-row">{frame2.rightTall.map((t) => <Frame2Card key={t.kicker} tile={t} className="frame2-coral-tall" />)}</div>
                    <div className="frame2-coral-mid-row">{frame2.rightMid.map((t) => <Frame2Card key={t.kicker} tile={t} className="frame2-coral-mid" />)}</div>
                    <Frame2Card tile={frame2.rightBar} className="frame2-coral-bar" />
                  </div>
                </div>
                <ModalDividerRow toSlide={0} repoUrl={project.repoUrl} onToggle={setSlidePage} />
              </div>
            </div>
          </div>

          <div className="modal-dots" role="tablist" aria-label="Project detail views">
            {([{ idx: 0, label: 'Project overview' }, { idx: 1, label: 'Screenshots and features' }] as const).map(({ idx, label }) => (
              <button key={idx} type="button" role="tab" className={`modal-dot-btn${slidePage === idx ? ' is-active' : ''}`} aria-selected={slidePage === idx} aria-label={label} onClick={() => setSlidePage(idx)}>
                <span className="modal-pip" aria-hidden="true" />
              </button>
            ))}
          </div>

          <div className="modal-pager">
            <button type="button" className="modal-step-btn prev" onClick={() => handleSwitchProject(prevIndex, 'prev')} {...stepBtnMotion}>
              <StepArrowIcon dir="prev" />
              <span><span className="modal-step-kicker">Previous Project</span><span className="modal-step-name">{prevProject.name}</span></span>
            </button>
            <button type="button" className="modal-step-btn next" onClick={() => handleSwitchProject(nextIndex, 'next')} {...stepBtnMotion}>
              <span><span className="modal-step-kicker">Next Project</span><span className="modal-step-name">{nextProject.name}</span></span>
              <StepArrowIcon dir="next" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
