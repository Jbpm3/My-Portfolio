export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isFinePointer(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function setVars(el: HTMLElement | SVGElement | null, vars: Record<string, string>): void {
  if (!el) return;
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
}

export function hapticTap(durationMs = 12): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(durationMs); } catch { /* ignore blocked vibration */ }
  }
}
