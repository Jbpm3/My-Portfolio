import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAX_OVERSCROLL_PX, rubberBandPull, signedRubberBandPull } from '../lib/overscroll';
import {
  MAX_SPRING_DT,
  SPRING_PRESETS,
  applyStackClickImpulse,
  createChannel,
  createStackTileChannels,
  stepChannel,
  stepChannels,
} from '../lib/spring';

describe('Overscroll rubber-band properties (O-17, O-25)', () => {
  it('is monotonic, concave, bounded in [0, MAX_OVERSCROLL_PX), and 0 on non-positive input', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 5000, noNaN: true }),
        fc.double({ min: 0, max: 5000, noNaN: true }),
        (a, b) => {
          const lo = Math.min(a, b);
          const hi = Math.max(a, b);
          const pLo = rubberBandPull(lo);
          const pHi = rubberBandPull(hi);
          expect(pLo).toBeGreaterThanOrEqual(0);
          expect(pHi).toBeLessThan(MAX_OVERSCROLL_PX);
          expect(pHi).toBeGreaterThanOrEqual(pLo);
          // Concavity: pull((lo + hi) / 2) >= (pull(lo) + pull(hi)) / 2
          const mid = rubberBandPull((lo + hi) / 2);
          expect(mid + 1e-9).toBeGreaterThanOrEqual((pLo + pHi) / 2);
        },
      ),
    );
    fc.assert(
      fc.property(fc.double({ min: -5000, max: 0, noNaN: true }), (neg) => {
        expect(rubberBandPull(neg)).toBe(0);
      }),
    );
  });

  it('signedRubberBandPull is strictly antisymmetric and bounded', () => {
    fc.assert(
      fc.property(fc.double({ min: -4000, max: 4000, noNaN: true }), (d) => {
        const pos = signedRubberBandPull(d);
        const neg = signedRubberBandPull(-d);
        expect(pos + neg).toBeCloseTo(0, 10);
        expect(Math.abs(pos)).toBeLessThan(MAX_OVERSCROLL_PX);
      }),
    );
  });
});

describe('Schur-Cohn spring stability & StackBento click cap (O-45, O-56)', () => {
  it('satisfies analytical Schur-Cohn stability & asymptotic convergence for all 13 presets', () => {
    const entries = Object.entries(SPRING_PRESETS);
    expect(entries).toHaveLength(13);

    fc.assert(
      fc.property(
        fc.constantFrom(...entries),
        fc.double({ min: 0.004, max: MAX_SPRING_DT, noNaN: true }),
        fc.double({ min: -200, max: 200, noNaN: true }),
        fc.double({ min: -400, max: 400, noNaN: true }),
        fc.double({ min: -100, max: 100, noNaN: true }),
        ([, preset], dt, initV, initVel, target) => {
          // Analytical Schur-Cohn inequalities for semi-implicit Euler
          expect(preset.c * dt).toBeGreaterThan(0);
          expect(preset.k * dt * dt).toBeGreaterThan(0);
          expect(4 - 2 * preset.c * dt - preset.k * dt * dt).toBeGreaterThan(0);

          const ch = createChannel(initV, preset, 0.05, 0.25);
          ch.vel = initVel;
          ch.target = target;
          let settled = false;
          for (let i = 0; i < 600; i += 1) {
            if (stepChannel(ch, dt)) { settled = true; break; }
          }
          expect(settled).toBe(true);
          expect(ch.v).toBe(target);
          expect(ch.vel).toBe(0);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('caps StackBento rapid click-bounce peak scale <= 1.12 (O-45)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 1, max: 6 }),
        (px, py, hovering, clicks, gapFrames) => {
          const ch = createStackTileChannels();
          const list = [ch.s, ch.lift, ch.rx, ch.ry];
          let maxScale = 1;

          for (let c = 0; c < clicks; c += 1) {
            applyStackClickImpulse(ch, px, py, hovering);
            for (let f = 0; f < gapFrames; f += 1) {
              stepChannels(list, 0.016);
              if (ch.s.v > maxScale) maxScale = ch.s.v;
            }
          }
          for (let f = 0; f < 300; f += 1) {
            const done = stepChannels(list, 0.016);
            if (ch.s.v > maxScale) maxScale = ch.s.v;
            if (done) break;
          }
          expect(maxScale).toBeLessThanOrEqual(1.12);
          expect(ch.s.v).toBeCloseTo(hovering ? 1.028 : 1, 3);
        },
      ),
    );
  });
});
