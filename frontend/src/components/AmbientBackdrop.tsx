import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';
import './AmbientBackdrop.css';

type WallpaperSpeedKey = 'calm' | 'living' | 'fluid' | 'lively' | 'dynamic';
type WallpaperAmplitudeKey = 'subtle' | 'bold';

const WALLPAPER_SPEEDS: Readonly<Record<WallpaperSpeedKey, number>> = {
  calm: 0.6,
  living: 1.0,
  fluid: 1.5,
  lively: 1.85,
  dynamic: 2.2,
};

const WALLPAPER_AMPLITUDES: Readonly<Record<WallpaperAmplitudeKey, number>> = {
  subtle: 1,
  bold: 1.75,
};

const DEFAULT_WALLPAPER_SPEED: WallpaperSpeedKey = 'lively';
const DEFAULT_WALLPAPER_AMPLITUDE: WallpaperAmplitudeKey = 'subtle';

interface WallpaperConfig {
  readonly speedKey: WallpaperSpeedKey;
  readonly ampKey: WallpaperAmplitudeKey;
  readonly speed: number;
  readonly amp: number;
}

function resolveWallpaperConfig(search: string): WallpaperConfig {
  const raw = new URLSearchParams(search).get('wallpaper')?.trim().toLowerCase() ?? '';
  const parts = raw.split(/[-_,]/).filter(Boolean);

  let speedKey: WallpaperSpeedKey = DEFAULT_WALLPAPER_SPEED;
  let ampKey: WallpaperAmplitudeKey = DEFAULT_WALLPAPER_AMPLITUDE;

  for (const part of parts) {
    if (part in WALLPAPER_SPEEDS) {
      speedKey = part as WallpaperSpeedKey;
    } else if (part in WALLPAPER_AMPLITUDES) {
      ampKey = part as WallpaperAmplitudeKey;
    }
  }

  return {
    speedKey,
    ampKey,
    speed: WALLPAPER_SPEEDS[speedKey],
    amp: WALLPAPER_AMPLITUDES[ampKey],
  };
}

interface OrbSpec {
  readonly className: string;
  readonly scrollOrigin: number;
  readonly scrollRate: number;
  readonly scrollClamp: number;
  readonly pointerX: number;
  readonly pointerY: number;
}

const ORB_SPECS: readonly OrbSpec[] = [
  { className: 'ambient-orb-hero-halo', scrollOrigin: 360, scrollRate: -0.024, scrollClamp: 42, pointerX: 28, pointerY: 18 },
  { className: 'ambient-orb-hero-dome', scrollOrigin: 360, scrollRate: -0.016, scrollClamp: 28, pointerX: 18, pointerY: 12 },
  { className: 'ambient-orb-hero-ribbon-warm', scrollOrigin: 420, scrollRate: -0.04, scrollClamp: 68, pointerX: -42, pointerY: 24 },
  { className: 'ambient-orb-hero-ribbon-ivory', scrollOrigin: 320, scrollRate: 0.032, scrollClamp: 56, pointerX: 36, pointerY: -20 },
  { className: 'ambient-orb-projects', scrollOrigin: 1650, scrollRate: -0.046, scrollClamp: 94, pointerX: -38, pointerY: 26 },
  { className: 'ambient-orb-stack', scrollOrigin: 3050, scrollRate: 0.042, scrollClamp: 86, pointerX: 34, pointerY: -22 },
  { className: 'ambient-orb-echo', scrollOrigin: 3950, scrollRate: -0.032, scrollClamp: 64, pointerX: -26, pointerY: 18 },
  { className: 'ambient-orb-footer-halo', scrollOrigin: 4900, scrollRate: -0.024, scrollClamp: 46, pointerX: -24, pointerY: -16 },
  { className: 'ambient-orb-footer-dome', scrollOrigin: 4950, scrollRate: -0.016, scrollClamp: 30, pointerX: 16, pointerY: -12 },
  { className: 'ambient-orb-footer-ribbon', scrollOrigin: 4850, scrollRate: 0.036, scrollClamp: 62, pointerX: 32, pointerY: -20 },
] as const;

export function AmbientBackdrop() {
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const config = useMemo(
    () => (typeof window === 'undefined' ? resolveWallpaperConfig('') : resolveWallpaperConfig(window.location.search)),
    [],
  );

  useEffect(() => {
    const state = ORB_SPECS.map((spec) => ({ spec, curX: 0, curY: 0 }));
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
      const pointerGain = config.ampKey === 'bold' ? 1.45 : 1;
      let moving = false;

      for (let i = 0; i < state.length; i += 1) {
        const entry = state[i];
        const el = layerRefs.current[i];
        if (!entry || !el) continue;

        const { spec } = entry;
        const rawScroll = (targetScrollY - spec.scrollOrigin) * spec.scrollRate;
        const scrollShift = Math.max(-spec.scrollClamp, Math.min(spec.scrollClamp, rawScroll));
        const tx = usePointer ? pointerNX * spec.pointerX * pointerGain : 0;
        const ty = scrollShift + (usePointer ? pointerNY * spec.pointerY * pointerGain : 0);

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
  }, [config.ampKey]);

  const stageStyle = {
    '--wp-speed': String(config.speed),
    '--wp-amp': String(config.amp),
  } as CSSProperties;

  return (
    <div
      className="ambient-stage"
      aria-hidden="true"
      data-wallpaper-speed={config.speedKey}
      data-wallpaper-amp={config.ampKey}
      style={stageStyle}
    >
      {ORB_SPECS.map((spec, idx) => (
        <div
          key={spec.className}
          className={`ambient-orb ${spec.className}`}
          ref={(el) => {
            layerRefs.current[idx] = el;
          }}
        />
      ))}
      <div className="ambient-grain" />
      <div className="ambient-mobile-scrim" />
    </div>
  );
}
