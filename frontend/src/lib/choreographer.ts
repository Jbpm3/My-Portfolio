import { clamp, setVars } from './motion';

export type IdleActor = 'none' | 'name' | 'cta' | 'role';
export type ActiveIdleActor = Exclude<IdleActor, 'none'>;
export type BeatSlot = 0 | 1 | 2 | 3;

export const HERO_HEARTBEAT_MS = 3000;
export const INITIAL_IDLE_DELAY_MS = 1200;
export const NAME_BEAT_MS = 1900;
export const CTA_BEAT_MS = 1600;
export const ROLE_BEAT_MS = 1800;
export const ROLE_CLICK_SHINE_MS = 980;
export const ROLE_ROLL_MS = 680;
const SHARED_ROLE_SUFFIX = 'engineer';
const BEAT_ORDER: readonly [ActiveIdleActor, ActiveIdleActor, ActiveIdleActor, ActiveIdleActor] = ['name', 'cta', 'name', 'role'];

export interface ChoreographerState {
  readonly active: IdleActor;
  readonly beatSlot: BeatSlot;
  readonly topHover: boolean;
  readonly bottomHover: boolean;
  readonly ctaHover: boolean;
  readonly ctaClicked: boolean;
  readonly roleHover: boolean;
  readonly visible: boolean;
  readonly inView: boolean;
  readonly reducedMotion: boolean;
}

export function createChoreographerState(reducedMotion = false): ChoreographerState {
  return {
    active: 'none', beatSlot: 0, topHover: false, bottomHover: false,
    ctaHover: false, ctaClicked: false, roleHover: false,
    visible: true, inView: true, reducedMotion,
  };
}

export const isNameHovered = (s: ChoreographerState): boolean => s.topHover || s.bottomHover;
const nextSlot = (slot: BeatSlot): BeatSlot => ((slot + 1) % 4) as BeatSlot;

function isActorEligible(s: ChoreographerState, actor: ActiveIdleActor): boolean {
  switch (actor) {
    case 'name': return !isNameHovered(s);
    case 'cta': return !s.ctaClicked && !s.ctaHover;
    case 'role': return !s.roleHover;
    default: { const _e: never = actor; return _e; }
  }
}

/** Constant-interval heartbeat transition (O-55): interrupting a beat never deadlocks future ticks. */
export function onBeatTick(s: ChoreographerState): { readonly state: ChoreographerState; readonly start: ActiveIdleActor | null } {
  if (s.reducedMotion || !s.visible || !s.inView || s.active !== 'none') return { state: s, start: null };
  const primary = BEAT_ORDER[s.beatSlot];
  if (isActorEligible(s, primary)) {
    return { state: { ...s, active: primary, beatSlot: nextSlot(s.beatSlot) }, start: primary };
  }
  if (primary === 'cta' && isActorEligible(s, 'role')) {
    return { state: { ...s, active: 'role', beatSlot: nextSlot(s.beatSlot) }, start: 'role' };
  }
  const adv = nextSlot(s.beatSlot);
  const fb = BEAT_ORDER[adv];
  if (isActorEligible(s, fb)) {
    return { state: { ...s, active: fb, beatSlot: nextSlot(adv) }, start: fb };
  }
  return { state: { ...s, beatSlot: adv }, start: null };
}

export const onBeatComplete = (s: ChoreographerState): ChoreographerState =>
  s.active === 'none' ? s : { ...s, active: 'none' };

export function onHoverNameLine(s: ChoreographerState, line: 'top' | 'bottom', hovering: boolean) {
  const next = line === 'top' ? { ...s, topHover: hovering } : { ...s, bottomHover: hovering };
  const cancelActive = hovering && s.active === 'name';
  return { state: cancelActive ? { ...next, active: 'none' as const } : next, cancelActive, resetVisuals: false };
}

export function onHoverCta(s: ChoreographerState, hovering: boolean) {
  const next = { ...s, ctaHover: hovering };
  const cancelActive = hovering && s.active === 'cta';
  return { state: cancelActive ? { ...next, active: 'none' as const } : next, cancelActive };
}

export function onClickCta(s: ChoreographerState) {
  const cancelActive = s.active === 'cta';
  return { state: { ...s, ctaClicked: true, active: cancelActive ? ('none' as const) : s.active }, cancelActive };
}

export function onHoverRole(s: ChoreographerState, hovering: boolean) {
  const next = { ...s, roleHover: hovering };
  const cancelActive = hovering && s.active === 'role';
  return { state: cancelActive ? { ...next, active: 'none' as const } : next, cancelActive };
}

export const onClickRole = (s: ChoreographerState): ChoreographerState => ({ ...s, active: 'none', beatSlot: 0 });

export function onEnvironmentChange(s: ChoreographerState, patch: Partial<Pick<ChoreographerState, 'visible' | 'inView' | 'reducedMotion'>>) {
  const next = { ...s, ...patch };
  const cancelActive = (!next.visible || !next.inView || next.reducedMotion) && s.active !== 'none';
  return { state: cancelActive ? { ...next, active: 'none' as const } : next, cancelActive };
}

export function splitRoleTitle(title: string): { readonly prefix: string; readonly suffix: string } {
  const tok = ` ${SHARED_ROLE_SUFFIX}`;
  return title.endsWith(tok) ? { prefix: title.slice(0, -tok.length), suffix: SHARED_ROLE_SUFFIX } : { prefix: title, suffix: '' };
}

export const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
export const gaussianWave = (dist: number, sigma: number): number => {
  const r = dist / sigma;
  return Math.exp(-0.5 * r * r);
};

export function resetKineticSpans(spans: readonly (HTMLSpanElement | null)[]): void {
  for (const s of spans) setVars(s, { '--lit': '0', '--char-y': '0px', '--char-s': '1', '--char-r': '0deg' });
}

export interface GaussianWaveOptions {
  readonly getSpans: () => readonly HTMLSpanElement[];
  readonly durationMs: number;
  readonly sigma: number;
  readonly liftPx: number;
  readonly scaleBoost: number;
  readonly rotateDeg: number;
  readonly shouldContinue: () => boolean;
  readonly onProgress?: (progress: number) => void;
  readonly onDone: (completed: boolean) => void;
  readonly varPrefix?: 'kinetic' | 'cta';
}

export function runGaussianWave(opts: GaussianWaveOptions): () => void {
  let rafId = 0;
  let cancelled = false;
  const startTime = performance.now();
  const margin = opts.sigma * 3.1;
  const isCta = opts.varPrefix === 'cta';
  const yVar = isCta ? '--cta-char-y' : '--char-y';
  const sVar = isCta ? '--cta-char-s' : '--char-s';
  const rVar = isCta ? '--cta-char-r' : '--char-r';

  const step = (now: number) => {
    if (cancelled) return;
    if (!opts.shouldContinue()) { rafId = 0; opts.onDone(false); return; }
    const progress = (now - startTime) / opts.durationMs;
    if (progress >= 1) { rafId = 0; opts.onDone(true); return; }

    opts.onProgress?.(progress);
    const spans = opts.getSpans();
    const total = spans.length;
    if (total > 0) {
      const center = -margin + easeInOutSine(progress) * (total - 1 + margin * 2);
      for (let i = 0; i < total; i += 1) {
        const span = spans[i];
        if (!span) continue;
        const w = gaussianWave(Math.abs(i - center), opts.sigma);
        if (w > 0.004) {
          if (!isCta) span.style.setProperty('--lit', w.toFixed(3));
          span.style.setProperty(yVar, `${(-w * opts.liftPx).toFixed(2)}px`);
          span.style.setProperty(sVar, (1 + w * opts.scaleBoost).toFixed(4));
          if (opts.rotateDeg) span.style.setProperty(rVar, `${(w * opts.rotateDeg).toFixed(2)}deg`);
        } else {
          if (!isCta) span.style.setProperty('--lit', '0');
          span.style.setProperty(yVar, '0px');
          span.style.setProperty(sVar, '1');
          span.style.setProperty(rVar, '0deg');
        }
      }
    }
    rafId = window.requestAnimationFrame(step);
  };

  rafId = window.requestAnimationFrame(step);
  return () => {
    cancelled = true;
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
  };
}
