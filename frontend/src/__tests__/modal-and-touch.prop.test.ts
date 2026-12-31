import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PROJECTS } from '../data/portfolio';
import { REST_SURFACE_POSE, resolveTouchReleasePose } from '../lib/pointerEffects';
import {
  DEFAULT_MOTION_INTERVAL_MS,
  MAX_MOTION_INTERVAL_MS,
  MIN_MOTION_INTERVAL_MS,
  canSwitchModalSlide,
  clampMotionIntervalMs,
  classifyShotMedia,
  closeModalLifecycle,
  closeShotPreviewLifecycle,
  commitModalSwitch,
  createModalLifecycle,
  handleModalEscapeLifecycle,
  isPortraitShot,
  nextHoldOwner,
  openModalLifecycle,
  openShotPreviewLifecycle,
  resolveSlideOnActiveChange,
  setModalSlideLifecycle,
  startModalSwitch,
} from '../lib/uiHelpers';

describe('Modal lifecycle, slideshow, shot preview & touch release invariants (O-28, O-47, O-51, O-55, O-58, QA-09, QA-10, QA-14)', () => {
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
              expect(s.previewActive).toBe(false);
            } else if (op.kind === 'switch') {
              s = startModalSwitch(s, op.idx);
              expect(s.previewActive).toBe(false);
              pendingGens.push(s.gen);
            } else if (op.kind === 'close') {
              s = closeModalLifecycle(s);
              expect(s.openIndex).toBeNull();
              expect(s.previewActive).toBe(false);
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

  it('protects single hold-veil owner under multi-touch interleavings (O-55, O-58)', () => {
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
          owner = nextHoldOwner(owner, a, false);
          expect(owner).toBe(b);
          owner = nextHoldOwner(owner, b, false);
          expect(owner).toBeNull();
        },
      ),
    );
  });

  it('classifies static, animated-image, and video shot media accurately across query/hash/case variants (O-58)', () => {
    const suffixArb = fc.constantFrom('', '?v=1', '?fmt=auto&w=800', '#preview');
    const stemArb = fc.stringMatching(/^[a-z0-9/_-]{1,24}$/);

    fc.assert(
      fc.property(
        stemArb,
        fc.constantFrom('.jpg', '.JPG', '.jpeg', '.png', '.webp'),
        suffixArb,
        (stem, ext, suf) => {
          expect(classifyShotMedia(`/projects/${stem}${ext}${suf}`)).toBe('static');
        },
      ),
    );

    fc.assert(
      fc.property(
        stemArb,
        fc.constantFrom('.mp4', '.MP4', '.webm', '.WebM'),
        suffixArb,
        (stem, ext, suf) => {
          expect(classifyShotMedia(`/projects/${stem}.jpg`, `/projects/${stem}${ext}${suf}`)).toBe('video');
          expect(classifyShotMedia(`/projects/${stem}${ext}${suf}`)).toBe('video');
        },
      ),
    );

    fc.assert(
      fc.property(
        stemArb,
        fc.constantFrom('.gif', '.GIF', '.webp', '.WEBP'),
        suffixArb,
        (stem, ext, suf) => {
          expect(classifyShotMedia(`/projects/${stem}.jpg`, `/projects/${stem}${ext}${suf}`)).toBe('animated-image');
        },
      ),
    );

    fc.assert(
      fc.property(stemArb, fc.constantFrom('.gif', '.GIF'), suffixArb, (stem, ext, suf) => {
        expect(classifyShotMedia(`/projects/${stem}${ext}${suf}`)).toBe('animated-image');
      }),
    );
  });

  it('clamps motion playback intervals to [1500, 6000]ms and defaults non-finite/undefined to 3500ms (O-58)', () => {
    expect(clampMotionIntervalMs(undefined)).toBe(DEFAULT_MOTION_INTERVAL_MS);
    expect(clampMotionIntervalMs(Number.NaN)).toBe(DEFAULT_MOTION_INTERVAL_MS);
    expect(clampMotionIntervalMs(Number.POSITIVE_INFINITY)).toBe(DEFAULT_MOTION_INTERVAL_MS);
    expect(clampMotionIntervalMs(Number.NEGATIVE_INFINITY)).toBe(DEFAULT_MOTION_INTERVAL_MS);

    fc.assert(
      fc.property(fc.double({ min: -100000, max: 100000, noNaN: true }), (raw) => {
        const clamped = clampMotionIntervalMs(raw);
        expect(Number.isInteger(clamped)).toBe(true);
        expect(clamped).toBeGreaterThanOrEqual(MIN_MOTION_INTERVAL_MS);
        expect(clamped).toBeLessThanOrEqual(MAX_MOTION_INTERVAL_MS);
        if (raw >= MIN_MOTION_INTERVAL_MS && raw <= MAX_MOTION_INTERVAL_MS) {
          expect(clamped).toBe(Math.round(raw));
        }
      }),
    );
  });

  it('enforces Slide-1 preview Escape, arrow-block, and project-switch/slide-0 reset invariants (O-58)', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.record({ kind: fc.constant('open' as const), idx: fc.integer({ min: 0, max: 3 }) }),
            fc.record({ kind: fc.constant('slide' as const), slide: fc.constantFrom<0 | 1>(0, 1) }),
            fc.constant({ kind: 'openPreview' as const }),
            fc.constant({ kind: 'closePreview' as const }),
            fc.constant({ kind: 'escape' as const }),
            fc.record({ kind: fc.constant('switch' as const), idx: fc.integer({ min: 0, max: 3 }) }),
          ),
          { maxLength: 80 },
        ),
        (ops) => {
          let s = createModalLifecycle(null);
          for (const op of ops) {
            const prev = s;
            if (op.kind === 'open') {
              s = openModalLifecycle(s, op.idx);
              expect(s.previewActive).toBe(false);
            } else if (op.kind === 'slide') {
              s = setModalSlideLifecycle(s, op.slide);
              if (prev.previewActive) {
                expect(canSwitchModalSlide(prev)).toBe(false);
                expect(s).toEqual(prev);
              }
            } else if (op.kind === 'openPreview') {
              s = openShotPreviewLifecycle(s);
              if (prev.openIndex !== null && prev.slide === 1) {
                expect(s.previewActive).toBe(true);
                expect(s.previewGen).toBeGreaterThan(prev.previewGen);
              } else {
                expect(s.previewActive).toBe(false);
              }
            } else if (op.kind === 'closePreview') {
              s = closeShotPreviewLifecycle(s);
              expect(s.previewActive).toBe(false);
            } else if (op.kind === 'escape') {
              s = handleModalEscapeLifecycle(s);
              if (prev.previewActive) {
                // First Escape closes ONLY the preview, keeping ProjectModal open on Slide 1
                expect(s.previewActive).toBe(false);
                expect(s.openIndex).toBe(prev.openIndex);
                expect(s.slide).toBe(1);
                expect(s.previewGen).toBeGreaterThan(prev.previewGen);
              } else if (prev.openIndex !== null) {
                // Second Escape closes ProjectModal
                expect(s.openIndex).toBeNull();
                expect(s.previewActive).toBe(false);
              }
            } else {
              s = startModalSwitch(s, op.idx);
              expect(s.previewActive).toBe(false);
              if (prev.openIndex !== null) expect(s.previewGen).toBeGreaterThan(prev.previewGen);
            }

            // Global invariant: preview can NEVER be active when modal is closed or on Slide 0
            if (s.openIndex === null || s.slide === 0) {
              expect(s.previewActive).toBe(false);
            }
          }
        },
      ),
    );
  });
});
