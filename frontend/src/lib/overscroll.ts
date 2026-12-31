import { clamp } from './motion';

export const MAX_OVERSCROLL_PX = 132;
export const OVERSCROLL_DECAY = 220;
export const MAX_RAW_OVERSCROLL = 1100;
export const WHEEL_IDLE_MS = 140;

/** Progressive asymptotic iOS rubber-band pull for non-negative raw delta. */
export function rubberBandPull(rawDelta: number): number {
  if (!Number.isFinite(rawDelta) || rawDelta <= 0) return 0;
  return MAX_OVERSCROLL_PX * (1 - Math.exp(-rawDelta / OVERSCROLL_DECAY));
}

/** Antisymmetric signed rubber-band pull (>0 bottom pull, <0 top pull). */
export function signedRubberBandPull(rawSignedDelta: number): number {
  if (!Number.isFinite(rawSignedDelta) || rawSignedDelta === 0) return 0;
  const clamped = clamp(rawSignedDelta, -MAX_RAW_OVERSCROLL, MAX_RAW_OVERSCROLL);
  return clamped > 0 ? rubberBandPull(clamped) : -rubberBandPull(-clamped);
}
