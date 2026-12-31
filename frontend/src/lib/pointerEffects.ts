import type React from 'react';
import { clamp, isFinePointer, prefersReducedMotion } from './motion';

export interface SurfacePose {
  readonly scale: number;
  readonly liftPx: number;
  readonly txDeg: number;
  readonly tyDeg: number;
}

export const REST_SURFACE_POSE: SurfacePose = { scale: 1, liftPx: 0, txDeg: 0, tyDeg: 0 };

export function normalizePointer(
  clientX: number,
  clientY: number,
  rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
): { readonly px: number; readonly py: number } {
  if (!rect.width || !rect.height) return { px: 0.5, py: 0.5 };
  return {
    px: clamp((clientX - rect.left) / rect.width, 0, 1),
    py: clamp((clientY - rect.top) / rect.height, 0, 1),
  };
}

/** Pure release resolver (O-51, O-55): coarse pointers ALWAYS return rest pose on pointerup/cancel. */
export function resolveTouchReleasePose(isFine: boolean, hoverPose: SurfacePose): SurfacePose {
  return isFine ? hoverPose : REST_SURFACE_POSE;
}

export interface SurfaceMotionConfig {
  readonly scaleVar: string;
  readonly liftVar?: string;
  readonly txVar?: string;
  readonly tyVar?: string;
  readonly xVar?: string;
  readonly yVar?: string;
  readonly sheenVars?: readonly [string, string];
  readonly hoverScale: number;
  readonly hoverLiftPx?: number;
  readonly tiltDeg?: number;
  readonly magnetX?: number;
  readonly magnetY?: number;
  readonly pressScale?: number;
  readonly pressLiftPx?: number;
  readonly activeClass?: string;
  readonly tiltingClass?: string;
}

export function createSurfaceMotion<T extends HTMLElement>(cfg: SurfaceMotionConfig) {
  const applyRest = (el: T) => {
    if (cfg.activeClass) el.classList.remove(cfg.activeClass);
    if (cfg.tiltingClass) el.classList.remove(cfg.tiltingClass);
    el.style.setProperty(cfg.scaleVar, '1');
    if (cfg.liftVar) el.style.setProperty(cfg.liftVar, '0px');
    if (cfg.txVar) el.style.setProperty(cfg.txVar, '0deg');
    if (cfg.tyVar) el.style.setProperty(cfg.tyVar, '0deg');
    if (cfg.xVar) el.style.setProperty(cfg.xVar, '0px');
    if (cfg.yVar) el.style.setProperty(cfg.yVar, '0px');
  };

  const applyHover = (el: T, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { px, py } = normalizePointer(clientX, clientY, rect);
    if (cfg.activeClass) el.classList.add(cfg.activeClass);
    if (cfg.sheenVars) {
      el.style.setProperty(cfg.sheenVars[0], `${(px * 100).toFixed(1)}%`);
      el.style.setProperty(cfg.sheenVars[1], `${(py * 100).toFixed(1)}%`);
    }
    el.style.setProperty(cfg.scaleVar, String(cfg.hoverScale));
    if (cfg.liftVar && cfg.hoverLiftPx !== undefined) {
      el.style.setProperty(cfg.liftVar, `${cfg.hoverLiftPx}px`);
    }
    if (cfg.txVar && cfg.tyVar && cfg.tiltDeg) {
      el.style.setProperty(cfg.txVar, `${((0.5 - py) * cfg.tiltDeg).toFixed(2)}deg`);
      el.style.setProperty(cfg.tyVar, `${((px - 0.5) * cfg.tiltDeg).toFixed(2)}deg`);
    }
    if (cfg.xVar && cfg.magnetX) {
      el.style.setProperty(cfg.xVar, `${(((px - 0.5) * 2) * cfg.magnetX).toFixed(2)}px`);
    }
    if (cfg.yVar && cfg.magnetY) {
      const lift = cfg.hoverLiftPx ?? 0;
      el.style.setProperty(cfg.yVar, `${(((py - 0.5) * 2) * cfg.magnetY + lift).toFixed(2)}px`);
    }
  };

  return {
    onPointerEnter(e: React.PointerEvent<T>) {
      if (prefersReducedMotion() || !isFinePointer()) return;
      applyHover(e.currentTarget, e.clientX, e.clientY);
    },
    onPointerMove(e: React.PointerEvent<T>) {
      if (prefersReducedMotion() || !isFinePointer()) return;
      if (cfg.tiltingClass) e.currentTarget.classList.add(cfg.tiltingClass);
      applyHover(e.currentTarget, e.clientX, e.clientY);
    },
    onPointerDown(e: React.PointerEvent<T>) {
      if (prefersReducedMotion() || cfg.pressScale === undefined) return;
      if (cfg.tiltingClass) e.currentTarget.classList.remove(cfg.tiltingClass);
      e.currentTarget.style.setProperty(cfg.scaleVar, String(cfg.pressScale));
      if (cfg.liftVar && cfg.pressLiftPx !== undefined) {
        e.currentTarget.style.setProperty(cfg.liftVar, `${cfg.pressLiftPx}px`);
      }
    },
    onPointerUp(e: React.PointerEvent<T>) {
      if (prefersReducedMotion()) return;
      const pose = resolveTouchReleasePose(isFinePointer(), {
        scale: cfg.hoverScale,
        liftPx: cfg.hoverLiftPx ?? 0,
        txDeg: 0,
        tyDeg: 0,
      });
      if (pose === REST_SURFACE_POSE) {
        applyRest(e.currentTarget);
        return;
      }
      applyHover(e.currentTarget, e.clientX, e.clientY);
    },
    onPointerCancel(e: React.PointerEvent<T>) {
      applyRest(e.currentTarget);
    },
    onPointerLeave(e: React.PointerEvent<T>) {
      applyRest(e.currentTarget);
    },
  };
}
