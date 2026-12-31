import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  WALLPAPER_AMPLITUDES,
  WALLPAPER_SPEEDS,
  getRailRatio,
  indexFromRatio,
  resolveWallpaperConfig,
  segmentKineticText,
} from '../lib/uiHelpers';

describe('KineticText segmentation, wallpaper resolver & PageNavDots math (O-40, O-41, QA-13)', () => {
  it('preserves every Unicode code point, space, and sequential index in segmentKineticText', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme-composite', maxLength: 60 }), (text) => {
        const segments = segmentKineticText(text);
        const chars = Array.from(text);
        let rebuilt = '';
        let expectedIdx = 0;

        for (const seg of segments) {
          if (seg.kind === 'space') {
            expect(seg.index).toBe(expectedIdx);
            rebuilt += ' ';
            expectedIdx += 1;
          } else {
            expect(seg.items.length).toBeGreaterThan(0);
            for (const item of seg.items) {
              expect(item.ch).not.toBe(' ');
              expect(item.index).toBe(expectedIdx);
              rebuilt += item.ch;
              expectedIdx += 1;
            }
          }
        }
        expect(expectedIdx).toBe(chars.length);
        expect(rebuilt).toBe(text);
      }),
    );
  });

  it('resolveWallpaperConfig is total over arbitrary query strings', () => {
    const validSpeeds = Object.keys(WALLPAPER_SPEEDS);
    const validAmps = Object.keys(WALLPAPER_AMPLITUDES);
    fc.assert(
      fc.property(fc.string(), (raw) => {
        const cfg = resolveWallpaperConfig(raw);
        expect(validSpeeds).toContain(cfg.speedKey);
        expect(validAmps).toContain(cfg.ampKey);
        expect(cfg.speed).toBeGreaterThan(0);
        expect(cfg.amp).toBeGreaterThan(0);
      }),
    );
    expect(resolveWallpaperConfig('')).toMatchObject({ speedKey: 'lively', ampKey: 'subtle', speed: 1.85, amp: 1 });
    expect(resolveWallpaperConfig('?wallpaper=calm-bold')).toMatchObject({ speedKey: 'calm', ampKey: 'bold', speed: 0.6, amp: 1.75 });
  });

  it('bounds getRailRatio and indexFromRatio across all pointer coordinates and rail heights', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -500, max: 2000, noNaN: true }),
        fc.double({ min: 0, max: 600, noNaN: true }),
        fc.double({ min: 40, max: 400, noNaN: true }),
        fc.integer({ min: 1, max: 12 }),
        (clientY, top, height, count) => {
          const bottom = top + height;
          const { t, overflowPx } = getRailRatio(clientY, top, bottom, 14);
          expect(t).toBeGreaterThanOrEqual(0);
          expect(t).toBeLessThanOrEqual(1);
          if (clientY < top + 14) expect(overflowPx).toBeLessThan(0);
          else if (clientY > bottom - 14) expect(overflowPx).toBeGreaterThan(0);
          else expect(overflowPx).toBe(0);

          const idx = indexFromRatio(t, count);
          expect(idx).toBeGreaterThanOrEqual(0);
          expect(idx).toBeLessThan(count);
        },
      ),
    );
  });
});
