export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface ContributionDay {
  readonly idx: number;
  readonly col: number;
  readonly date: string;
  readonly label: string;
  readonly month: number;
  readonly year: number;
  readonly count: number;
  readonly level: ContributionLevel;
}

export interface MonthMark {
  readonly col: number;
  readonly name: string;
}

export interface ParsedContributions {
  readonly total: number;
  readonly weeks: number;
  readonly days: readonly ContributionDay[];
  readonly monthMarks: readonly MonthMark[];
  readonly rangeLabel: string;
}

export const CONTRIB_LEVELS: readonly ContributionLevel[] = [0, 1, 2, 3, 4] as const;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] as const;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isContributionLevel(v: unknown): v is ContributionLevel {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 4;
}

function parseIsoDate(dateStr: string): { year: number; month: number; day: number } | null {
  const m = ISO_DATE_RE.exec(dateStr);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month || dt.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function computeMonthMarks(days: readonly ContributionDay[]): MonthMark[] {
  const marks: MonthMark[] = [];
  const weeks = Math.ceil(days.length / 7);
  let lastMonth = -1;
  let lastCol = -2;
  for (let w = 0; w < weeks; w += 1) {
    const day = days[w * 7];
    if (!day) continue;
    if (day.month !== lastMonth) {
      const col = w + 1;
      const isFirstOfMonth = day.date.endsWith('-01');
      if ((w > 0 || isFirstOfMonth) && col - lastCol >= 2) {
        marks.push({ col, name: MONTHS[day.month] ?? 'jan' });
        lastCol = col;
      }
      lastMonth = day.month;
    }
  }
  return marks;
}

export function parseContributionsPayload(raw: unknown): ParsedContributions | null {
  if (!isRecord(raw)) return null;
  const totalObj = raw.total;
  const list = raw.contributions;
  if (!isRecord(totalObj) || !Array.isArray(list) || list.length < 7 || list.length > 400) return null;

  const lastYear = totalObj.lastYear;
  if (typeof lastYear !== 'number' || !Number.isInteger(lastYear) || lastYear < 0) return null;

  const days: ContributionDay[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const entry: unknown = list[i];
    if (!isRecord(entry)) return null;
    if (typeof entry.date !== 'string') return null;
    const parsedDate = parseIsoDate(entry.date);
    if (!parsedDate) return null;
    if (typeof entry.count !== 'number' || !Number.isInteger(entry.count) || entry.count < 0) return null;
    if (!isContributionLevel(entry.level)) return null;

    const monthName = MONTHS[parsedDate.month] ?? 'jan';
    days.push({
      idx: i,
      col: Math.floor(i / 7),
      date: entry.date,
      label: `${monthName} ${parsedDate.day}, ${parsedDate.year}`,
      month: parsedDate.month,
      year: parsedDate.year,
      count: entry.count,
      level: entry.level,
    });
  }

  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return null;

  const firstMonth = MONTHS[first.month] ?? 'jan';
  const lastMonth = MONTHS[last.month] ?? 'dec';
  const rangeLabel = `${firstMonth} ${first.year} – ${lastMonth} ${last.year}`;

  return {
    total: lastYear,
    weeks: Math.ceil(days.length / 7),
    days,
    monthMarks: computeMonthMarks(days),
    rangeLabel,
  };
}

export function isDayDimmed(day: ContributionDay, levelFilter: ContributionLevel | null): boolean {
  return levelFilter !== null && day.level !== levelFilter;
}

export function countDaysAtLevel(days: readonly ContributionDay[], level: ContributionLevel): number {
  let n = 0;
  for (const d of days) {
    if (d.level === level) n += 1;
  }
  return n;
}

export function formatDayReadout(day: ContributionDay): string {
  const unit = day.count === 1 ? 'contribution' : 'contributions';
  return `${day.count} ${unit} on ${day.label}`;
}
