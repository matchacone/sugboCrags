import type { Crag } from '../data/schema';

export type SeasonStatus = 'prime' | 'shoulder' | 'off';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthLabel = (m: number): string => MONTHS[(m - 1 + 12) % 12] ?? '';

/** Prime if the month is a best month; shoulder if it borders one; otherwise off. */
export function getSeasonStatus(crag: Pick<Crag, 'bestMonths'>, month: number): SeasonStatus {
  const best = new Set<number>(crag.bestMonths);
  if (best.has(month)) return 'prime';
  const prev = month === 1 ? 12 : month - 1;
  const next = month === 12 ? 1 : month + 1;
  return best.has(prev) || best.has(next) ? 'shoulder' : 'off';
}

/** Compact range label such as "Mar–Sep" or "Nov–Mar" (handles wrap-around). */
export function bestMonthsLabel(months: readonly number[]): string {
  if (months.length === 0) return '';
  if (months.length === 12) return 'All year';
  const set = new Set<number>(months);
  // Find a start month whose previous month is not in the set.
  const start = months.find((m) => !set.has(m === 1 ? 12 : m - 1)) ?? months[0]!;
  let end = start;
  while (set.has(end === 12 ? 1 : end + 1) && (end === 12 ? 1 : end + 1) !== start) end = end === 12 ? 1 : end + 1;
  return `${monthLabel(start)}–${monthLabel(end)}`;
}
