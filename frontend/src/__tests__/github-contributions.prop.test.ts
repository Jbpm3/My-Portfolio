import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CONTRIB_LEVELS,
  computeMonthMarks,
  countDaysAtLevel,
  formatDayReadout,
  isDayDimmed,
  parseContributionsPayload,
  type ContributionLevel,
} from '../lib/githubContributions';

function buildSequentialPayload(startIso: string, numDays: number, counts: number[], levels: ContributionLevel[]) {
  const start = new Date(`${startIso}T00:00:00Z`);
  let total = 0;
  const contributions = Array.from({ length: numDays }, (_, i) => {
    const dt = new Date(start);
    dt.setUTCDate(start.getUTCDate() + i);
    const count = counts[i % counts.length] ?? 0;
    const level = levels[i % levels.length] ?? 0;
    total += count;
    return {
      date: dt.toISOString().slice(0, 10),
      count,
      level,
    };
  });
  return { total: { lastYear: total }, contributions };
}

describe('GitHub Contributions parser, month placement, and level filter properties (O-64)', () => {
  it('parses any valid contribution payload with exact week counts, range labels, and valid levels', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 7, max: 371 }),
        fc.array(fc.integer({ min: 0, max: 40 }), { minLength: 1, maxLength: 30 }),
        fc.array(fc.constantFrom<ContributionLevel>(0, 1, 2, 3, 4), { minLength: 1, maxLength: 30 }),
        (numDays, counts, levels) => {
          const payload = buildSequentialPayload('2025-12-28', numDays, counts, levels);
          const parsed = parseContributionsPayload(payload);
          expect(parsed).not.toBeNull();
          if (!parsed) return;
          expect(parsed.total).toBe(payload.total.lastYear);
          expect(parsed.days).toHaveLength(numDays);
          expect(parsed.weeks).toBe(Math.ceil(numDays / 7));
          expect(parsed.rangeLabel).toMatch(/^[a-z]{3} \d{4} – [a-z]{3} \d{4}$/);
          for (let i = 0; i < parsed.days.length; i += 1) {
            const d = parsed.days[i];
            expect(d?.idx).toBe(i);
            expect(d?.col).toBe(Math.floor(i / 7));
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('rejects malformed, empty, negative, out-of-range level, or invalid calendar date payloads', () => {
    const invalidSamples: unknown[] = [
      null,
      undefined,
      'string',
      42,
      [],
      {},
      { total: {}, contributions: [] },
      { total: { lastYear: 0 }, contributions: [] },
      { total: { lastYear: -1 }, contributions: buildSequentialPayload('2026-01-01', 14, [1], [1]).contributions },
      { total: { lastYear: 1.5 }, contributions: buildSequentialPayload('2026-01-01', 14, [1], [1]).contributions },
      { total: { lastYear: 5 }, contributions: Array.from({ length: 6 }, () => ({ date: '2026-01-01', count: 1, level: 1 })) },
      {
        total: { lastYear: 5 },
        contributions: Array.from({ length: 7 }, () => ({ date: '2026-02-30', count: 1, level: 1 })),
      },
      {
        total: { lastYear: 5 },
        contributions: Array.from({ length: 7 }, () => ({ date: '2026-01-01', count: -2, level: 1 })),
      },
      {
        total: { lastYear: 5 },
        contributions: Array.from({ length: 7 }, () => ({ date: '2026-01-01', count: 1, level: 5 })),
      },
    ];

    for (const bad of invalidSamples) {
      expect(parseContributionsPayload(bad)).toBeNull();
    }
  });

  it('places month marks in strictly increasing, non-overlapping columns within 1..weeks', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 365 }),
        fc.integer({ min: 28, max: 371 }),
        (offsetDays, numDays) => {
          const base = new Date('2025-01-01T00:00:00Z');
          base.setUTCDate(base.getUTCDate() + offsetDays);
          const payload = buildSequentialPayload(base.toISOString().slice(0, 10), numDays, [1], [1]);
          const parsed = parseContributionsPayload(payload);
          expect(parsed).not.toBeNull();
          if (!parsed) return;

          const marks = computeMonthMarks(parsed.days);
          for (let i = 0; i < marks.length; i += 1) {
            const cur = marks[i];
            expect(cur).toBeDefined();
            if (!cur) continue;
            expect(cur.col).toBeGreaterThanOrEqual(1);
            expect(cur.col).toBeLessThanOrEqual(parsed.weeks);
            if (i > 0) {
              const prev = marks[i - 1];
              expect(cur.col - (prev?.col ?? 0)).toBeGreaterThanOrEqual(2);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('partitions days cleanly across intensity levels 0..4 and formats singular/plural readouts', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom<ContributionLevel>(0, 1, 2, 3, 4), { minLength: 7, maxLength: 70 }),
        fc.constantFrom<ContributionLevel | null>(null, 0, 1, 2, 3, 4),
        (levels, filter) => {
          const counts = levels.map((lv) => (lv === 0 ? 0 : lv * 2 - 1));
          const payload = buildSequentialPayload('2026-01-04', levels.length, counts, levels);
          const parsed = parseContributionsPayload(payload);
          expect(parsed).not.toBeNull();
          if (!parsed) return;

          const sumByLevel = CONTRIB_LEVELS.reduce<number>((acc, lv) => acc + countDaysAtLevel(parsed.days, lv), 0);
          expect(sumByLevel).toBe(parsed.days.length);

          let undimmed = 0;
          for (const d of parsed.days) {
            const dimmed = isDayDimmed(d, filter);
            if (filter === null) expect(dimmed).toBe(false);
            else expect(dimmed).toBe(d.level !== filter);
            if (!dimmed) undimmed += 1;
          }
          if (filter !== null) {
            expect(undimmed).toBe(countDaysAtLevel(parsed.days, filter));
          }
        },
      ),
      { numRuns: 100 },
    );

    const parsed = parseContributionsPayload(buildSequentialPayload('2026-12-25', 7, [0, 1, 7], [0, 1, 3]));
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    expect(formatDayReadout(parsed.days[0]!)).toBe('0 contributions on dec 25, 2026');
    expect(formatDayReadout(parsed.days[1]!)).toBe('1 contribution on dec 26, 2026');
    expect(formatDayReadout(parsed.days[2]!)).toBe('7 contributions on dec 27, 2026');
  });
});
