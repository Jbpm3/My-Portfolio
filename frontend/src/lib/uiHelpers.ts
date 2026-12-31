import { clamp } from './motion';

/* --- KineticText segmentation (O-40) --- */
export type KineticSegment =
  | { readonly kind: 'space'; readonly index: number }
  | {
      readonly kind: 'word';
      readonly items: ReadonlyArray<{ readonly ch: string; readonly index: number }>;
    };

export function segmentKineticText(text: string): KineticSegment[] {
  const chars = Array.from(text);
  const segments: Array<
    | { readonly kind: 'space'; readonly index: number }
    | { readonly kind: 'word'; items: Array<{ readonly ch: string; readonly index: number }> }
  > = [];

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? '';
    if (ch === ' ') {
      segments.push({ kind: 'space', index: i });
    } else {
      const last = segments[segments.length - 1];
      if (last && last.kind === 'word') {
        last.items.push({ ch, index: i });
      } else {
        segments.push({ kind: 'word', items: [{ ch, index: i }] });
      }
    }
  }
  return segments;
}

/* --- AmbientBackdrop wallpaper preset resolver (O-41) --- */
export type WallpaperSpeedKey = 'calm' | 'living' | 'fluid' | 'lively' | 'dynamic';
export type WallpaperAmplitudeKey = 'subtle' | 'bold';

export const WALLPAPER_SPEEDS: Readonly<Record<WallpaperSpeedKey, number>> = {
  calm: 0.6,
  living: 1.0,
  fluid: 1.5,
  lively: 1.85,
  dynamic: 2.2,
};

export const WALLPAPER_AMPLITUDES: Readonly<Record<WallpaperAmplitudeKey, number>> = {
  subtle: 1,
  bold: 1.75,
};

export interface WallpaperConfig {
  readonly speedKey: WallpaperSpeedKey;
  readonly ampKey: WallpaperAmplitudeKey;
  readonly speed: number;
  readonly amp: number;
}

function isWallpaperSpeedKey(key: string): key is WallpaperSpeedKey {
  return Object.prototype.hasOwnProperty.call(WALLPAPER_SPEEDS, key);
}

function isWallpaperAmpKey(key: string): key is WallpaperAmplitudeKey {
  return Object.prototype.hasOwnProperty.call(WALLPAPER_AMPLITUDES, key);
}

export function resolveWallpaperConfig(search: string): WallpaperConfig {
  const raw = new URLSearchParams(search).get('wallpaper')?.trim().toLowerCase() ?? '';
  const parts = raw.split(/[-_,]/).filter(Boolean);

  let speedKey: WallpaperSpeedKey = 'lively';
  let ampKey: WallpaperAmplitudeKey = 'subtle';

  for (const part of parts) {
    if (isWallpaperSpeedKey(part)) {
      speedKey = part;
    } else if (isWallpaperAmpKey(part)) {
      ampKey = part;
    }
  }

  return {
    speedKey,
    ampKey,
    speed: WALLPAPER_SPEEDS[speedKey],
    amp: WALLPAPER_AMPLITUDES[ampKey],
  };
}

/* --- PageNavDots ratio & index helpers (O-32, QA-13) --- */
export function getRailRatio(
  clientY: number,
  rectTop: number,
  rectBottom: number,
  pad = 14,
): { readonly t: number; readonly overflowPx: number } {
  const top = rectTop + pad;
  const bottom = rectBottom - pad;
  const span = Math.max(1, bottom - top);
  if (clientY < top) return { t: 0, overflowPx: clientY - top };
  if (clientY > bottom) return { t: 1, overflowPx: clientY - bottom };
  return { t: clamp((clientY - top) / span, 0, 1), overflowPx: 0 };
}

export function indexFromRatio(t: number, count: number): number {
  if (count <= 1) return 0;
  return clamp(Math.round(clamp(t, 0, 1) * (count - 1)), 0, count - 1);
}

/* --- Modal & Hold-Veil pure state helpers (O-47, O-55, QA-09, QA-14) --- */
export function resolveSlideOnActiveChange(
  prevActive: number | null,
  nextActive: number | null,
  currentSlide: 0 | 1,
): 0 | 1 {
  if (nextActive !== prevActive && nextActive !== null) return 0;
  return currentSlide;
}

export function isPortraitShot(width = 1280, height = 800): boolean {
  return height > width;
}

export function nextHoldOwner(
  currentOwner: number | null,
  cardId: number,
  holding: boolean,
): number | null {
  if (holding) return cardId;
  return currentOwner === cardId ? null : currentOwner;
}

export interface ModalLifecycleState {
  readonly openIndex: number | null;
  readonly slide: 0 | 1;
  readonly gen: number;
  readonly switchingTarget: number | null;
}

export function createModalLifecycle(openIndex: number | null = null): ModalLifecycleState {
  return { openIndex, slide: 0, gen: 0, switchingTarget: null };
}

export function startModalSwitch(s: ModalLifecycleState, targetIndex: number): ModalLifecycleState {
  if (s.openIndex === null) return s;
  return { ...s, gen: s.gen + 1, switchingTarget: targetIndex };
}

export function commitModalSwitch(s: ModalLifecycleState, expectedGen: number): ModalLifecycleState {
  if (s.openIndex === null || s.gen !== expectedGen || s.switchingTarget === null) return s;
  return { ...s, openIndex: s.switchingTarget, slide: 0, switchingTarget: null };
}

export function closeModalLifecycle(s: ModalLifecycleState): ModalLifecycleState {
  return { openIndex: null, slide: 0, gen: s.gen + 1, switchingTarget: null };
}

export function openModalLifecycle(s: ModalLifecycleState, index: number): ModalLifecycleState {
  return { openIndex: index, slide: 0, gen: s.gen + 1, switchingTarget: null };
}
