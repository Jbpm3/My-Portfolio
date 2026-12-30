import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PROJECTS, type Frame2Tile } from '../data/portfolio';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import { KineticText } from './KineticText';
import './ProjectModal.css';

interface ProjectModalProps {
  readonly activeIndex: number | null;
  readonly originRect: DOMRect | null;
  readonly onClose: () => void;
  readonly onSelectIndex: (index: number) => void;
}

interface CloseSpring {
  x: number;
  vx: number;
  tx: number;
  y: number;
  vy: number;
  ty: number;
  s: number;
  vs: number;
  ts: number;
  r: number;
  vr: number;
  tr: number;
  rafId: number;
  lastTime: number;
}

function handlePillPointerMove(e: React.PointerEvent<HTMLElement>) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--pill-s', '1.10');
  el.style.setProperty('--pill-y', '-4px');
  el.style.setProperty('--pill-tx', `${((0.5 - py) * 12).toFixed(2)}deg`);
  el.style.setProperty('--pill-ty', `${((px - 0.5) * 12).toFixed(2)}deg`);
}

function handlePillPointerDown(e: React.PointerEvent<HTMLElement>) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget;
  el.style.setProperty('--pill-s', '0.93');
  el.style.setProperty('--pill-y', '-1px');
}

function handlePillPointerUp(e: React.PointerEvent<HTMLElement>) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const el = e.currentTarget;
  el.style.setProperty('--pill-s', '1.10');
  el.style.setProperty('--pill-y', '-4px');
}

function handlePillPointerLeave(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--pill-s', '1');
  el.style.setProperty('--pill-y', '0px');
  el.style.setProperty('--pill-tx', '0deg');
  el.style.setProperty('--pill-ty', '0deg');
}

function handleFrame2Move(e: React.PointerEvent<HTMLElement>) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--f2-y', '-5px');
  el.style.setProperty('--f2-s', '1.025');
}

function handleFrame2Leave(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--f2-y', '0px');
  el.style.setProperty('--f2-s', '1');
}

function handleStepPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--step-y', '-4px');
  el.style.setProperty('--step-s', '1.022');
  el.style.setProperty('--step-tx', `${((0.5 - py) * 7).toFixed(2)}deg`);
  el.style.setProperty('--step-ty', `${((px - 0.5) * 7).toFixed(2)}deg`);
}

function handleStepPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget;
  el.style.setProperty('--step-s', '0.965');
  el.style.setProperty('--step-y', '1px');
}

function handleStepPointerUp(e: React.PointerEvent<HTMLButtonElement>) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const el = e.currentTarget;
  el.style.setProperty('--step-s', '1.022');
  el.style.setProperty('--step-y', '-4px');
}

function handleStepPointerLeave(e: React.PointerEvent<HTMLButtonElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--step-y', '0px');
  el.style.setProperty('--step-s', '1');
  el.style.setProperty('--step-tx', '0deg');
  el.style.setProperty('--step-ty', '0deg');
}

function Frame2Card({
  tile,
  className,
}: {
  readonly tile: Frame2Tile;
  readonly className: string;
}) {
  const imageWidth = tile.imageWidth ?? 1280;
  const imageHeight = tile.imageHeight ?? 800;
  const isPortrait = imageHeight > imageWidth;

  return (
    <div
      className={`frame2-tile ${className}${tile.imageUrl ? ' has-shot' : ''}`}
      onPointerMove={handleFrame2Move}
      onPointerLeave={handleFrame2Leave}
    >
      {tile.imageUrl && (
        <img
          className={`frame2-tile-shot${isPortrait ? ' is-portrait' : ''}`}
          src={tile.imageUrl}
          alt={tile.imageAlt ?? tile.title}
          width={imageWidth}
          height={imageHeight}
          decoding="async"
        />
      )}
      <div className="frame2-tile-copy">
        <span className="frame2-kicker">{tile.kicker}</span>
        <span className="frame2-title">{tile.title}</span>
        {tile.detail && <span className="frame2-detail">{tile.detail}</span>}
      </div>
    </div>
  );
}

export function ProjectModal({
  activeIndex,
  originRect,
  onClose,
  onSelectIndex,
}: ProjectModalProps) {
  const [expandedForIndex, setExpandedForIndex] = useState<number | null>(null);
  const [slidePage, setSlidePage] = useState<0 | 1>(0);
  const [prevActiveIndex, setPrevActiveIndex] = useState<number | null>(activeIndex);

  if (activeIndex !== prevActiveIndex) {
    setPrevActiveIndex(activeIndex);
    if (activeIndex !== null && slidePage !== 0) {
      setSlidePage(0);
    }
  }

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const morphCoverRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const titleCharsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const titleHoveringRef = useRef(false);
  const titleWaveRafRef = useRef(0);
  const closingRef = useRef(false);
  const switchingRef = useRef(false);
  const wasOpenRef = useRef(false);

  const swipeRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    dx: 0,
    locked: false,
  });

  const closeSpringRef = useRef<CloseSpring>({
    x: 0,
    vx: 0,
    tx: 0,
    y: 0,
    vy: 0,
    ty: 0,
    s: 1,
    vs: 0,
    ts: 1,
    r: 0,
    vr: 0,
    tr: 0,
    rafId: 0,
    lastTime: 0,
  });

  const handleTitleCharsReady = useCallback((chars: (HTMLSpanElement | null)[]) => {
    titleCharsRef.current = chars;
  }, []);

  const stopTitleWave = useCallback((reset: boolean) => {
    if (titleWaveRafRef.current) {
      window.cancelAnimationFrame(titleWaveRafRef.current);
      titleWaveRafRef.current = 0;
    }
    if (!reset) return;
    for (const span of titleCharsRef.current) {
      if (!span) continue;
      span.style.setProperty('--lit', '0');
      span.style.setProperty('--char-y', '0px');
      span.style.setProperty('--char-s', '1');
      span.style.setProperty('--char-r', '0deg');
    }
  }, []);

  const handleTitleHoverChange = useCallback(
    (hovering: boolean) => {
      titleHoveringRef.current = hovering;
      if (hovering) stopTitleWave(false);
    },
    [stopTitleWave],
  );

  // Periodic ~3s idle shine wave across .modal-title (O-27)
  useEffect(() => {
    if (activeIndex === null || prefersReducedMotion()) return;

    const runWave = () => {
      if (prefersReducedMotion() || document.hidden || titleHoveringRef.current) return;
      const chars = titleCharsRef.current.filter((el): el is HTMLSpanElement => el !== null);
      if (!chars.length) return;

      stopTitleWave(false);
      const startTime = performance.now();
      const duration = 900;
      const spread = 2.1;

      const step = (now: number) => {
        if (prefersReducedMotion() || document.hidden || titleHoveringRef.current) {
          titleWaveRafRef.current = 0;
          return;
        }
        const progress = (now - startTime) / duration;
        if (progress >= 1) {
          stopTitleWave(true);
          return;
        }
        const center = -spread + progress * (chars.length + spread * 2);
        for (let i = 0; i < chars.length; i += 1) {
          const span = chars[i];
          if (!span) continue;
          const dist = Math.abs(i - center);
          const norm = Math.max(0, 1 - dist / spread);
          const lit = norm * norm * (3 - 2 * norm);
          if (lit > 0.005) {
            span.style.setProperty('--lit', lit.toFixed(3));
            span.style.setProperty('--char-y', `${(-lit * 7).toFixed(2)}px`);
            span.style.setProperty('--char-s', (1 + lit * 0.06).toFixed(4));
            span.style.setProperty('--char-r', `${(lit * 2.5).toFixed(2)}deg`);
          } else {
            span.style.setProperty('--lit', '0');
            span.style.setProperty('--char-y', '0px');
            span.style.setProperty('--char-s', '1');
            span.style.setProperty('--char-r', '0deg');
          }
        }
        titleWaveRafRef.current = window.requestAnimationFrame(step);
      };

      titleWaveRafRef.current = window.requestAnimationFrame(step);
    };

    const initialTimer = window.setTimeout(() => {
      runWave();
    }, 1000);
    const intervalTimer = window.setInterval(runWave, 3000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
      stopTitleWave(true);
    };
  }, [activeIndex, stopTitleWave]);

  // Magnetic dynamic X close button spring (O-27)
  const applyCloseSpring = () => {
    const btn = closeBtnRef.current;
    const sp = closeSpringRef.current;
    if (!btn) return;
    btn.style.setProperty('--x-mx', `${sp.x.toFixed(2)}px`);
    btn.style.setProperty('--x-my', `${sp.y.toFixed(2)}px`);
    btn.style.setProperty('--x-ms', sp.s.toFixed(4));
    btn.style.setProperty('--x-mr', `${sp.r.toFixed(2)}deg`);
  };

  const kickCloseSpring = () => {
    const sp = closeSpringRef.current;
    if (prefersReducedMotion()) {
      sp.x = 0;
      sp.y = 0;
      sp.s = 1;
      sp.r = 0;
      sp.tx = 0;
      sp.ty = 0;
      sp.ts = 1;
      sp.tr = 0;
      applyCloseSpring();
      return;
    }
    if (sp.rafId) return;
    sp.lastTime = 0;

    const step = (now: number) => {
      const dt = sp.lastTime ? Math.min(0.032, (now - sp.lastTime) / 1000) : 0.016;
      sp.lastTime = now;

      sp.vx += ((sp.tx - sp.x) * 340 - sp.vx * 15.5) * dt;
      sp.x += sp.vx * dt;
      sp.vy += ((sp.ty - sp.y) * 340 - sp.vy * 15.5) * dt;
      sp.y += sp.vy * dt;
      sp.vs += ((sp.ts - sp.s) * 310 - sp.vs * 16) * dt;
      sp.s += sp.vs * dt;
      sp.vr += ((sp.tr - sp.r) * 290 - sp.vr * 16) * dt;
      sp.r += sp.vr * dt;

      const settled =
        Math.abs(sp.tx - sp.x) < 0.05 &&
        Math.abs(sp.vx) < 0.25 &&
        Math.abs(sp.ty - sp.y) < 0.05 &&
        Math.abs(sp.vy) < 0.25 &&
        Math.abs(sp.ts - sp.s) < 0.001 &&
        Math.abs(sp.vs) < 0.01 &&
        Math.abs(sp.tr - sp.r) < 0.15 &&
        Math.abs(sp.vr) < 0.5;

      if (settled) {
        sp.x = sp.tx;
        sp.vx = 0;
        sp.y = sp.ty;
        sp.vy = 0;
        sp.s = sp.ts;
        sp.vs = 0;
        sp.r = sp.tr;
        sp.vr = 0;
        sp.rafId = 0;
        sp.lastTime = 0;
        applyCloseSpring();
        return;
      }

      applyCloseSpring();
      sp.rafId = window.requestAnimationFrame(step);
    };

    sp.rafId = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    const sp = closeSpringRef.current;
    return () => {
      if (sp.rafId) window.cancelAnimationFrame(sp.rafId);
    };
  }, []);

  const handleClosePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion() || !isFinePointer()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    const sp = closeSpringRef.current;
    sp.tx = nx * 10;
    sp.ty = ny * 10;
    sp.ts = 1.16;
    sp.tr = 90;
    kickCloseSpring();
  };

  const handleClosePointerDown = () => {
    if (prefersReducedMotion()) return;
    closeSpringRef.current.ts = 0.9;
    kickCloseSpring();
  };

  const handleClosePointerLeave = () => {
    const sp = closeSpringRef.current;
    sp.tx = 0;
    sp.ty = 0;
    sp.ts = 1;
    sp.tr = 0;
    kickCloseSpring();
  };

  const computeFlipDelta = useCallback(
    (dialog: HTMLElement) => {
      if (!originRect) return { dx: 0, dy: 24, sx: 0.84, sy: 0.84 };
      const target = dialog.getBoundingClientRect();
      if (!target.width || !target.height) return { dx: 0, dy: 24, sx: 0.84, sy: 0.84 };
      const originCx = originRect.left + originRect.width * 0.5;
      const originCy = originRect.top + originRect.height * 0.5;
      const targetCx = target.left + target.width * 0.5;
      const targetCy = target.top + target.height * 0.5;
      const sx = Math.max(0.28, Math.min(0.92, originRect.width / target.width));
      const sy = Math.max(0.28, Math.min(0.92, originRect.height / target.height));
      return {
        dx: originCx - targetCx,
        dy: originCy - targetCy,
        sx,
        sy,
      };
    },
    [originRect],
  );

  const handleRequestClose = useCallback(() => {
    if (closingRef.current) return;
    const dialog = dialogRef.current;
    const backdrop = backdropRef.current;

    if (prefersReducedMotion() || !dialog || typeof dialog.animate !== 'function') {
      wasOpenRef.current = false;
      setSlidePage(0);
      onClose();
      return;
    }

    closingRef.current = true;
    const { dx, dy, sx, sy } = computeFlipDelta(dialog);
    const content = contentRef.current;
    const morphCover = morphCoverRef.current;
    for (const running of dialog.getAnimations()) {
      running.cancel();
    }

    backdrop?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 240,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    });

    content?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 150,
      easing: 'cubic-bezier(0.4, 0, 1, 1)',
      fill: 'forwards',
    });

    morphCover?.animate([{ opacity: 0 }, { opacity: 0.92 }], {
      duration: 160,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    });

    let finalized = false;
    const finalizeClose = () => {
      if (finalized) return;
      finalized = true;
      closingRef.current = false;
      wasOpenRef.current = false;
      setSlidePage(0);
      onClose();
    };

    const anim = dialog.animate(
      [
        {
          offset: 0,
          transform: 'translate3d(0, 0, 0) scale(1)',
          borderRadius: '52px',
          opacity: 1,
        },
        {
          offset: 0.72,
          transform: `translate3d(${(dx * 0.84).toFixed(1)}px, ${(dy * 0.84).toFixed(1)}px, 0) scale(${(sx + (1 - sx) * 0.14).toFixed(3)}, ${(sy + (1 - sy) * 0.14).toFixed(3)})`,
          borderRadius: '58px',
          opacity: 0.92,
        },
        {
          offset: 1,
          transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
          borderRadius: '60px',
          opacity: 0,
        },
      ],
      {
        duration: 250,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'forwards',
      },
    );

    anim.onfinish = finalizeClose;
    anim.oncancel = finalizeClose;
    window.setTimeout(finalizeClose, 290);
  }, [computeFlipDelta, onClose]);

  // Mobile iOS app-switcher horizontal swipe between Previous / Next Project (O-28)
  const handleSwitchProject = useCallback(
    (targetIndex: number, dir: 'prev' | 'next') => {
      const dialog = dialogRef.current;
      if (
        switchingRef.current ||
        prefersReducedMotion() ||
        !dialog ||
        typeof dialog.animate !== 'function'
      ) {
        setSlidePage(0);
        onSelectIndex(targetIndex);
        return;
      }

      switchingRef.current = true;
      for (const running of dialog.getAnimations()) {
        running.cancel();
      }

      const isNext = dir === 'next';
      const outX = isNext ? '-94%' : '94%';
      const inX = isNext ? '96%' : '-96%';
      const antX = isNext ? '10px' : '-10px';
      const outTilt = isNext ? '-2.1deg' : '2.1deg';
      const antTilt = isNext ? '0.8deg' : '-0.8deg';
      const inStartTilt = isNext ? '2deg' : '-2deg';
      const overX = isNext ? '-30px' : '30px';
      const overTilt = isNext ? '-0.9deg' : '0.9deg';
      const rebX = isNext ? '7px' : '-7px';
      const rebTilt = isNext ? '0.25deg' : '-0.25deg';

      const outAnim = dialog.animate(
        [
          { offset: 0, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
          {
            offset: 0.24,
            transform: `translate3d(${antX}, 0, 0) scale(0.97) rotate(${antTilt})`,
            opacity: 1,
          },
          {
            offset: 1,
            transform: `translate3d(${outX}, 0, 0) scale(0.92) rotate(${outTilt})`,
            opacity: 0.14,
          },
        ],
        {
          duration: 210,
          easing: 'cubic-bezier(0.38, 0, 0.72, 1)',
          fill: 'forwards',
        },
      );

      let swapped = false;
      const runIncoming = () => {
        if (swapped) return;
        swapped = true;
        setSlidePage(0);
        onSelectIndex(targetIndex);

        window.requestAnimationFrame(() => {
          const el = dialogRef.current;
          if (!el) {
            switchingRef.current = false;
            return;
          }
          for (const running of el.getAnimations()) {
            running.cancel();
          }
          const inAnim = el.animate(
            [
              {
                offset: 0,
                transform: `translate3d(${inX}, 0, 0) scale(0.92) rotate(${inStartTilt})`,
                opacity: 0.2,
              },
              {
                offset: 0.56,
                transform: `translate3d(${overX}, 0, 0) scale(1.022) rotate(${overTilt})`,
                opacity: 1,
              },
              {
                offset: 0.8,
                transform: `translate3d(${rebX}, 0, 0) scale(0.996) rotate(${rebTilt})`,
                opacity: 1,
              },
              {
                offset: 1,
                transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
                opacity: 1,
              },
            ],
            {
              duration: 500,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          );
          const done = () => {
            switchingRef.current = false;
          };
          inAnim.onfinish = done;
          inAnim.oncancel = done;
          window.setTimeout(done, 540);
        });
      };

      outAnim.onfinish = runIncoming;
      outAnim.oncancel = runIncoming;
      window.setTimeout(runIncoming, 250);
    },
    [onSelectIndex],
  );

  // Horizontal pointer/touch swipe across the 2-page intra-project slideshow (O-29)
  const handleSlidePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button')) return;
    const sw = swipeRef.current;
    sw.active = true;
    sw.pointerId = e.pointerId;
    sw.startX = e.clientX;
    sw.startY = e.clientY;
    sw.dx = 0;
    sw.locked = false;
  };

  const handleSlidePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sw = swipeRef.current;
    if (!sw.active || e.pointerId !== sw.pointerId) return;
    const dx = e.clientX - sw.startX;
    const dy = e.clientY - sw.startY;
    if (!sw.locked) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
        sw.active = false;
        return;
      }
      if (Math.abs(dx) > 8) {
        sw.locked = true;
        trackRef.current?.classList.add('is-swiping');
      } else {
        return;
      }
    }
    sw.dx = dx;
    const damped =
      (slidePage === 0 && dx > 0) || (slidePage === 1 && dx < 0) ? dx * 0.25 : dx * 0.85;
    trackRef.current?.style.setProperty('--swipe-dx', `${damped.toFixed(1)}px`);
  };

  const finishSlideSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const sw = swipeRef.current;
    if (!sw.active || e.pointerId !== sw.pointerId) return;
    sw.active = false;
    sw.pointerId = -1;
    trackRef.current?.classList.remove('is-swiping');
    trackRef.current?.style.setProperty('--swipe-dx', '0px');

    if (sw.locked) {
      if (sw.dx < -42 && slidePage === 0) {
        setSlidePage(1);
      } else if (sw.dx > 42 && slidePage === 1) {
        setSlidePage(0);
      }
    }
    sw.dx = 0;
    sw.locked = false;
  };

  // True Haptic Touch thumbnail-to-modal morph + animated backdrop blur (O-23, O-49)
  useLayoutEffect(() => {
    if (activeIndex === null) {
      wasOpenRef.current = false;
      closingRef.current = false;
      return;
    }

    const isFreshOpen = !wasOpenRef.current;
    wasOpenRef.current = true;
    if (!isFreshOpen || prefersReducedMotion()) return;

    const dialog = dialogRef.current;
    const backdrop = backdropRef.current;
    const content = contentRef.current;
    const morphCover = morphCoverRef.current;
    if (!dialog || typeof dialog.animate !== 'function') return;

    const { dx, dy, sx, sy } = computeFlipDelta(dialog);

    backdrop?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 280,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'both',
    });

    const coverAnim = morphCover?.animate(
      [
        { offset: 0, opacity: 1 },
        { offset: 0.35, opacity: 0 },
        { offset: 1, opacity: 0 },
      ],
      {
        duration: 480,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      },
    );

    const contentAnim = content?.animate(
      [
        { offset: 0, opacity: 0 },
        { offset: 0.14, opacity: 0 },
        { offset: 0.52, opacity: 1 },
        { offset: 1, opacity: 1 },
      ],
      {
        duration: 480,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      },
    );

    const anim = dialog.animate(
      [
        {
          offset: 0,
          transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
          borderRadius: '60px',
          opacity: 1,
        },
        {
          offset: 0.62,
          transform: 'translate3d(0, 0, 0) scale(1.038)',
          borderRadius: '52px',
          opacity: 1,
        },
        {
          offset: 0.84,
          transform: 'translate3d(0, 0, 0) scale(0.995)',
          borderRadius: '52px',
          opacity: 1,
        },
        {
          offset: 1,
          transform: 'translate3d(0, 0, 0) scale(1)',
          borderRadius: '52px',
          opacity: 1,
        },
      ],
      {
        duration: 480,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      },
    );

    return () => {
      anim.cancel();
      coverAnim?.cancel();
      contentAnim?.cancel();
    };
  }, [activeIndex, computeFlipDelta]);

  useLayoutEffect(() => {
    if (activeIndex === null) return;
    closeBtnRef.current?.focus();

    const backdrop = backdropRef.current;
    const onBackdropClick = (e: MouseEvent) => {
      if (e.target === backdrop) handleRequestClose();
    };
    backdrop?.addEventListener('click', onBackdropClick);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleRequestClose();
        return;
      }

      if (e.key === 'ArrowRight') {
        setSlidePage(1);
        return;
      }

      if (e.key === 'ArrowLeft') {
        setSlidePage(0);
        return;
      }

      if (e.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null && !el.closest('[inert]'));

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      backdrop?.removeEventListener('click', onBackdropClick);
      document.removeEventListener('keydown', onKeyDown);
    };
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

  const tagsExpanded = expandedForIndex === safeIndex;
  const visibleTags = tagsExpanded ? project.tags : project.tags.slice(0, 3);
  const hiddenTagCount = project.tags.length - visibleTags.length;
  const { frame2 } = project;

  return (
    <div ref={backdropRef} className="modal-backdrop">
      <div
        ref={dialogRef}
        className="project-modal frosted-glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div
          ref={morphCoverRef}
          className={`modal-morph-cover ${project.toneClass}`}
          aria-hidden="true"
        >
          {project.logoUrl && (
            <img
              className="modal-morph-logo"
              src={project.logoUrl}
              width={project.logoWidth}
              height={project.logoHeight}
              alt=""
              decoding="async"
            />
          )}
        </div>

        <div ref={contentRef} className="modal-inner-content">
          <div className="modal-top-bar">
          <div>
            <p className="modal-category">{project.category}</p>
            <h2 className="modal-title" id="modal-title" aria-label={project.name}>
              <KineticText
                key={project.id}
                text={project.name}
                maxHop={14}
                radius={140}
                onCharsReady={handleTitleCharsReady}
                onHoverChange={handleTitleHoverChange}
              />
            </h2>
          </div>

          <div className="modal-actions">
            <a
              className="modal-ext-link"
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{project.liveLabel}</span>
              <svg
                width="20"
                height="20"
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
            </a>

            <button
              ref={closeBtnRef}
              type="button"
              className="modal-close"
              aria-label="Close project details"
              onClick={handleRequestClose}
              onPointerMove={handleClosePointerMove}
              onPointerDown={handleClosePointerDown}
              onPointerLeave={handleClosePointerLeave}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* 2-Page Intra-Project Slideshow (project frame-1 <-> Figma project frame-2, O-29) */}
        <div
          className="modal-slides-viewport"
          onPointerDown={handleSlidePointerDown}
          onPointerMove={handleSlidePointerMove}
          onPointerUp={finishSlideSwipe}
          onPointerCancel={finishSlideSwipe}
        >
          <div
            ref={trackRef}
            className="modal-slides-track"
            data-slide={slidePage}
            style={{ '--slide-index': slidePage } as React.CSSProperties}
          >
            {/* Page 0: project frame-1 overview */}
            <div
              className="modal-slide modal-slide-overview"
              aria-hidden={slidePage !== 0}
              inert={slidePage !== 0}
            >
              <div className="modal-overview-body">
                <div className="modal-hero-well">
                  {project.metrics.map((metric) => (
                    <div key={metric.value} className="modal-metric-box">
                      <span className="modal-metric-val">{metric.value}</span>
                      <span className="modal-metric-lbl">{metric.label}</span>
                    </div>
                  ))}
                </div>

                <div className="modal-tags-row">
                  {visibleTags.map((tag) => (
                    <span
                      key={tag}
                      className="coral-pill modal-stack-pill"
                      onPointerMove={handlePillPointerMove}
                      onPointerDown={handlePillPointerDown}
                      onPointerUp={handlePillPointerUp}
                      onPointerLeave={handlePillPointerLeave}
                    >
                      {tag}
                    </span>
                  ))}
                  {hiddenTagCount > 0 && (
                    <button
                      type="button"
                      className="coral-pill modal-stack-pill modal-more-btn"
                      onClick={() => setExpandedForIndex(safeIndex)}
                      onPointerMove={handlePillPointerMove}
                      onPointerDown={handlePillPointerDown}
                      onPointerUp={handlePillPointerUp}
                      onPointerLeave={handlePillPointerLeave}
                    >
                      +{hiddenTagCount} more
                    </button>
                  )}
                </div>

                <p className="modal-desc">{project.description}</p>
              </div>

              <div className="modal-divider-row">
                <button
                  type="button"
                  className="modal-slide-toggle"
                  onClick={() => setSlidePage(1)}
                >
                  <span>screenshots &amp; features</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                </button>

                <a
                  className="modal-repo-link"
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>view repository</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Page 1: Figma project frame-2 visual bento */}
            <div
              className="modal-slide modal-slide-gallery"
              aria-hidden={slidePage !== 1}
              inert={slidePage !== 1}
            >
              <div className="frame2-grid">
                <div className="frame2-left">
                  <div className="frame2-glass-2x2">
                    {frame2.leftTiles.map((tile) => (
                      <Frame2Card key={tile.kicker} tile={tile} className="frame2-glass" />
                    ))}
                  </div>

                  <div
                    className="frame2-tile frame2-cream-showcase"
                    onPointerMove={handleFrame2Move}
                    onPointerLeave={handleFrame2Leave}
                  >
                    {frame2.leftShowcase.imageUrl ? (
                      <div className="frame2-shot-wrap">
                        <img
                          className="frame2-shot-img"
                          src={frame2.leftShowcase.imageUrl}
                          alt={frame2.leftShowcase.imageAlt ?? frame2.leftShowcase.title}
                          width={1280}
                          height={800}
                          decoding="async"
                        />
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
                  <div className="frame2-coral-tall-row">
                    {frame2.rightTall.map((tile) => (
                      <Frame2Card key={tile.kicker} tile={tile} className="frame2-coral-tall" />
                    ))}
                  </div>

                  <div className="frame2-coral-mid-row">
                    {frame2.rightMid.map((tile) => (
                      <Frame2Card key={tile.kicker} tile={tile} className="frame2-coral-mid" />
                    ))}
                  </div>

                  <Frame2Card tile={frame2.rightBar} className="frame2-coral-bar" />
                </div>
              </div>

              <div className="modal-divider-row">
                <button
                  type="button"
                  className="modal-slide-toggle"
                  onClick={() => setSlidePage(0)}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M19 12H5m6 6-6-6 6-6" />
                  </svg>
                  <span>project details</span>
                </button>

                <a
                  className="modal-repo-link"
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>view repository</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Centered iOS Page-Control Dot Navigation (O-29) */}
        <div className="modal-dots" role="tablist" aria-label="Project detail views">
          <button
            type="button"
            role="tab"
            className={`modal-dot-btn${slidePage === 0 ? ' is-active' : ''}`}
            aria-selected={slidePage === 0}
            aria-label="Project overview"
            onClick={() => setSlidePage(0)}
          >
            <span className="modal-pip" aria-hidden="true" />
          </button>
          <button
            type="button"
            role="tab"
            className={`modal-dot-btn${slidePage === 1 ? ' is-active' : ''}`}
            aria-selected={slidePage === 1}
            aria-label="Screenshots and features"
            onClick={() => setSlidePage(1)}
          >
            <span className="modal-pip" aria-hidden="true" />
          </button>
        </div>

        <div className="modal-pager">
          <button
            type="button"
            className="modal-step-btn prev"
            onClick={() => handleSwitchProject(prevIndex, 'prev')}
            onPointerMove={handleStepPointerMove}
            onPointerDown={handleStepPointerDown}
            onPointerUp={handleStepPointerUp}
            onPointerLeave={handleStepPointerLeave}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
            <span>
              <span className="modal-step-kicker">Previous Project</span>
              <span className="modal-step-name">{prevProject.name}</span>
            </span>
          </button>

          <button
            type="button"
            className="modal-step-btn next"
            onClick={() => handleSwitchProject(nextIndex, 'next')}
            onPointerMove={handleStepPointerMove}
            onPointerDown={handleStepPointerDown}
            onPointerUp={handleStepPointerUp}
            onPointerLeave={handleStepPointerLeave}
          >
            <span>
              <span className="modal-step-kicker">Next Project</span>
              <span className="modal-step-name">{nextProject.name}</span>
            </span>
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 14 5-5-5-5" />
              <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
            </svg>
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
