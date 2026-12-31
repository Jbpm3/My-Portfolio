import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PROJECTS } from '../data/portfolio';
import { REST_SURFACE_POSE, resolveTouchReleasePose } from '../lib/pointerEffects';
import {
  closeModalLifecycle,
  commitModalSwitch,
  createModalLifecycle,
  isPortraitShot,
  nextHoldOwner,
  openModalLifecycle,
  resolveSlideOnActiveChange,
  startModalSwitch,
} from '../lib/uiHelpers';

describe('Modal lifecycle, slideshow & touch release invariants (O-28, O-47, O-51, O-55, QA-09, QA-10, QA-14)', () => {
  it('guarantees zero zombie reopen when Escape/close interrupts an in-flight project switch (O-55)', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.record({ kind: fc.constant('open' as const), idx: fc.integer({ min: 0, max: 3 }) }),
            fc.record({ kind: fc.constant('switch' as const), idx: fc.integer({ min: 0, max: 3 }) }),
            fc.constant({ kind: 'close' as const }),
            fc.record({ kind: fc.constant('commit' as const), genOffset: fc.integer({ min: -3, max: 1 }) }),
          ),
          { maxLength: 60 },
        ),
        (ops) => {
          let s = createModalLifecycle(null);
          const pendingGens: number[] = [];
          for (const op of ops) {
            if (op.kind === 'open') {
              s = openModalLifecycle(s, op.idx);
              expect(s.slide).toBe(0);
            } else if (op.kind === 'switch') {
              s = startModalSwitch(s, op.idx);
              pendingGens.push(s.gen);
            } else if (op.kind === 'close') {
              s = closeModalLifecycle(s);
              expect(s.openIndex).toBeNull();
              // Replaying every pending animation callback after close must NEVER reopen
              for (const g of pendingGens) {
                s = commitModalSwitch(s, g);
                expect(s.openIndex).toBeNull();
              }
            } else {
              const targetGen = Math.max(0, s.gen + op.genOffset);
              const wasClosed = s.openIndex === null;
              s = commitModalSwitch(s, targetGen);
              if (wasClosed) expect(s.openIndex).toBeNull();
            }
          }
        },
      ),
    );
  });

  it('enforces single non-inert slide (QA-09) and fresh-open reset to Slide 0 (QA-14)', () => {
    fc.assert(
      fc.property(
        fc.option(fc.integer({ min: 0, max: 3 }), { nil: null }),
        fc.integer({ min: 0, max: 3 }),
        fc.constantFrom<0 | 1>(0, 1),
        (prev, next, currentSlide) => {
          const slide = resolveSlideOnActiveChange(prev, next, currentSlide);
          if (prev !== next) expect(slide).toBe(0);
          const page0Inert = slide !== 0;
          const page1Inert = slide !== 1;
          expect(page0Inert !== page1Inert).toBe(true);
        },
      ),
    );
  });

  it('detects portrait screenshots accurately (O-47)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 4000 }), fc.integer({ min: 1, max: 4000 }), (w, h) => {
        expect(isPortraitShot(w, h)).toBe(h > w);
      }),
    );
    const dd = PROJECTS.find((p) => p.id === 'dailydish');
    expect(dd).toBeDefined();
    expect(isPortraitShot(dd?.frame2.rightTall[0].imageWidth, dd?.frame2.rightTall[0].imageHeight)).toBe(true);
    expect(isPortraitShot(dd?.frame2.rightTall[1].imageWidth, dd?.frame2.rightTall[1].imageHeight)).toBe(true);
    expect(isPortraitShot(dd?.frame2.rightBar.imageWidth, dd?.frame2.rightBar.imageHeight)).toBe(false);
  });

  it('unconditionally resets coarse-pointer release pose to rest (O-51, O-55)', () => {
    fc.assert(
      fc.property(
        fc.record({
          scale: fc.double({ min: 0.5, max: 1.5, noNaN: true }),
          liftPx: fc.double({ min: -30, max: 30, noNaN: true }),
          txDeg: fc.double({ min: -25, max: 25, noNaN: true }),
          tyDeg: fc.double({ min: -25, max: 25, noNaN: true }),
        }),
        (hoverPose) => {
          expect(resolveTouchReleasePose(false, hoverPose)).toEqual(REST_SURFACE_POSE);
          expect(resolveTouchReleasePose(true, hoverPose)).toEqual(hoverPose);
        },
      ),
    );
  });

  it('protects single hold-veil owner under multi-touch interleavings (O-55)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 0, max: 3 }),
        (a, b) => {
          fc.pre(a !== b);
          let owner: number | null = null;
          owner = nextHoldOwner(owner, a, true);
          expect(owner).toBe(a);
          owner = nextHoldOwner(owner, b, true);
          expect(owner).toBe(b);
          // Releasing card A while card B holds must NOT drop card B's veil
          owner = nextHoldOwner(owner, a, false);
          expect(owner).toBe(b);
          // Releasing card B cleanly drops the veil
          owner = nextHoldOwner(owner, b, false);
          expect(owner).toBeNull();
        },
      ),
    );
  });
});
