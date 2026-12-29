import { useEffect, useRef } from 'react';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import './AmbientBackdrop.css';

interface CausticSpec {
  readonly className: string;
  readonly scrollOrigin: number;
  readonly scrollRate: number;
  readonly scrollClamp: number;
  readonly pointerX: number;
  readonly pointerY: number;
}

const CAUSTIC_SPECS: readonly CausticSpec[] = [
  { className: 'ambient-caustic-hero', scrollOrigin: 350, scrollRate: -0.035, scrollClamp: 64, pointerX: 28, pointerY: 20 },
  { className: 'ambient-caustic-projects', scrollOrigin: 1550, scrollRate: -0.048, scrollClamp: 96, pointerX: -36, pointerY: 24 },
  { className: 'ambient-caustic-expertise', scrollOrigin: 2850, scrollRate: 0.046, scrollClamp: 92, pointerX: 34, pointerY: -22 },
  { className: 'ambient-caustic-footer', scrollOrigin: 4300, scrollRate: -0.032, scrollClamp: 68, pointerX: -24, pointerY: -18 },
] as const;

export function AmbientBackdrop() {
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const state = CAUSTIC_SPECS.map((spec) => ({ spec, curX: 0, curY: 0 }));
    let targetScrollY = window.scrollY || 0;
    let pointerNX = 0;
    let pointerNY = 0;
    let rafId = 0;

    const step = () => {
      if (prefersReducedMotion()) {
        rafId = 0;
        return;
      }
      const usePointer = isFinePointer();
      let moving = false;

      for (let i = 0; i < state.length; i += 1) {
        const entry = state[i];
        const el = layerRefs.current[i];
        if (!entry || !el) continue;

        const { spec } = entry;
        const rawScroll = (targetScrollY - spec.scrollOrigin) * spec.scrollRate;
        const scrollShift = Math.max(-spec.scrollClamp, Math.min(spec.scrollClamp, rawScroll));
        const tx = usePointer ? pointerNX * spec.pointerX : 0;
        const ty = scrollShift + (usePointer ? pointerNY * spec.pointerY : 0);

        entry.curX += (tx - entry.curX) * 0.085;
        entry.curY += (ty - entry.curY) * 0.085;

        if (Math.abs(tx - entry.curX) > 0.08 || Math.abs(ty - entry.curY) > 0.08) {
          moving = true;
        } else {
          entry.curX = tx;
          entry.curY = ty;
        }

        el.style.translate = `${entry.curX.toFixed(2)}px ${entry.curY.toFixed(2)}px`;
      }

      if (moving) {
        rafId = window.requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    };

    const schedule = () => {
      if (prefersReducedMotion() || rafId) return;
      rafId = window.requestAnimationFrame(step);
    };

    const onScroll = () => {
      targetScrollY = window.scrollY || 0;
      schedule();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion() || !isFinePointer()) return;
      pointerNX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerNY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      schedule();
    };

    const onPointerLeave = () => {
      pointerNX = 0;
      pointerNY = 0;
      schedule();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    schedule();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="ambient-stage" aria-hidden="true">
      <div className="ambient-hd-frame">
        <img
          className="ambient-hd-img"
          src="/assets/bg-hd.jpg"
          alt=""
          width={611}
          height={2000}
          decoding="async"
        />
      </div>
      {CAUSTIC_SPECS.map((spec, idx) => (
        <div
          key={spec.className}
          className={`ambient-caustic ${spec.className}`}
          ref={(el) => {
            layerRefs.current[idx] = el;
          }}
        />
      ))}
      <div className="ambient-mobile-scrim" />
    </div>
  );
}
