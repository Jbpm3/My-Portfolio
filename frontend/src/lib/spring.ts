import { useEffect, useRef } from 'react';
import { clamp, prefersReducedMotion } from './motion';

export const MAX_SPRING_DT = 0.032;
export const DEFAULT_SPRING_DT = 0.016;

export interface SpringPreset { readonly k: number; readonly c: number }

export const SPRING_PRESETS = {
  overscroll: { k: 260, c: 15.5 },
  navX: { k: 290, c: 17.5 },
  navW: { k: 260, c: 21 },
  heroCtaPos: { k: 340, c: 15.5 },
  heroCtaScale: { k: 300, c: 16 },
  modalClosePos: { k: 340, c: 15.5 },
  modalCloseScale: { k: 310, c: 16 },
  modalCloseRot: { k: 290, c: 16 },
  stackTile: { k: 280, c: 18.5 },
  expTagPos: { k: 340, c: 14.5 },
  expTagScale: { k: 360, c: 14.5 },
  expCardPos: { k: 260, c: 13.5 },
  expCardScale: { k: 280, c: 13.2 },
} as const satisfies Record<string, SpringPreset>;

export interface SpringChannel {
  v: number;
  vel: number;
  target: number;
  readonly k: number;
  readonly c: number;
  readonly epsV: number;
  readonly epsVel: number;
}

export function createChannel(initial: number, preset: SpringPreset, epsV = 0.05, epsVel = 0.25): SpringChannel {
  return { v: initial, vel: 0, target: initial, k: preset.k, c: preset.c, epsV, epsVel };
}

/** Schur-Cohn-stable semi-implicit Euler integrator (clamped to dt <= 0.032s). */
export function stepChannel(ch: SpringChannel, dtRaw: number): boolean {
  const dt = clamp(dtRaw, 0, MAX_SPRING_DT);
  if (dt > 0) {
    ch.vel += ((ch.target - ch.v) * ch.k - ch.vel * ch.c) * dt;
    ch.v += ch.vel * dt;
  }
  if (Math.abs(ch.target - ch.v) < ch.epsV && Math.abs(ch.vel) < ch.epsVel) {
    ch.v = ch.target;
    ch.vel = 0;
    return true;
  }
  return false;
}

export function stepChannels(channels: readonly SpringChannel[], dtRaw: number): boolean {
  let allSettled = true;
  for (const ch of channels) {
    if (!stepChannel(ch, dtRaw)) allSettled = false;
  }
  return allSettled;
}

export function snapChannels(channels: readonly SpringChannel[], useRestValues?: readonly number[]): void {
  for (let i = 0; i < channels.length; i += 1) {
    const ch = channels[i];
    if (!ch) continue;
    const val = useRestValues?.[i] ?? ch.target;
    ch.v = val;
    ch.target = val;
    ch.vel = 0;
  }
}

export type StackTileChannels = {
  readonly s: SpringChannel;
  readonly lift: SpringChannel;
  readonly rx: SpringChannel;
  readonly ry: SpringChannel;
};

export function createStackTileChannels(): StackTileChannels {
  return {
    s: createChannel(1, SPRING_PRESETS.stackTile, 0.0008, 0.008),
    lift: createChannel(0, SPRING_PRESETS.stackTile, 0.06, 0.4),
    rx: createChannel(0, SPRING_PRESETS.stackTile, 0.05, 0.3),
    ry: createChannel(0, SPRING_PRESETS.stackTile, 0.05, 0.3),
  };
}

export function applyStackClickImpulse(ch: StackTileChannels, px: number, py: number, isHovering: boolean): void {
  ch.s.target = isHovering ? 1.028 : 1;
  ch.lift.target = isHovering ? -5 : 0;
  ch.rx.target = isHovering ? (0.5 - py) * 8 : 0;
  ch.ry.target = isHovering ? (px - 0.5) * 8 : 0;
  const maxVel = Math.max(0.3, (1.105 - ch.s.v) * 24);
  ch.s.vel = clamp(ch.s.vel + 1.45, Math.min(1.35, maxVel), Math.min(2.2, maxVel));
  ch.lift.vel = clamp(ch.lift.vel - 70, -110, -65);
  const dx = Math.abs(0.5 - py) > 0.08 ? 0.5 - py : 0.35;
  const dy = Math.abs(px - 0.5) > 0.08 ? px - 0.5 : 0.35;
  ch.rx.vel = clamp(ch.rx.vel + dx * 36, -55, 55);
  ch.ry.vel = clamp(ch.ry.vel + dy * 36, -55, 55);
}

export interface SpringRunner {
  kick: () => void;
  stop: () => void;
  snap: (values?: readonly number[]) => void;
}

export function createSpringRunner(
  channels: readonly SpringChannel[],
  onFrame: () => void,
  onSettled?: () => void,
  reducedMotionRest?: readonly number[],
): SpringRunner {
  let rafId = 0;
  let lastTime = 0;

  const stop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const snap = (values?: readonly number[]) => {
    stop();
    snapChannels(channels, values);
    onFrame();
  };

  const kick = () => {
    if (prefersReducedMotion()) {
      snap(reducedMotionRest);
      onSettled?.();
      return;
    }
    if (rafId) return;
    lastTime = 0;

    const step = (now: number) => {
      const dt = lastTime ? Math.min(MAX_SPRING_DT, (now - lastTime) / 1000) : DEFAULT_SPRING_DT;
      lastTime = now;
      const settled = stepChannels(channels, dt);
      onFrame();
      if (settled) {
        rafId = 0;
        lastTime = 0;
        onSettled?.();
        return;
      }
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
  };

  return { kick, stop, snap };
}

export function useSpring<T extends { [K in keyof T]: SpringChannel }>(
  create: () => T,
  onFrame: (ch: T) => void,
  reducedRest?: readonly number[],
  onSettled?: (ch: T) => void,
) {
  const chRef = useRef<T | null>(null);
  if (!chRef.current) chRef.current = create();
  const cbRef = useRef({ onFrame, onSettled });
  cbRef.current = { onFrame, onSettled };

  const runnerRef = useRef<SpringRunner | null>(null);
  if (!runnerRef.current) {
    const ch = chRef.current;
    runnerRef.current = createSpringRunner(
      Object.values(ch) as SpringChannel[],
      () => cbRef.current.onFrame(ch),
      () => cbRef.current.onSettled?.(ch),
      reducedRest,
    );
  }

  useEffect(() => () => runnerRef.current?.stop(), []);
  return { ch: chRef.current, runner: runnerRef.current };
}
