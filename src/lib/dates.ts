/** Strict date checks and ordering shared by stored and imported records. Dates are checked without time zones. */

/** A real calendar date written YYYY-MM-DD. */
export function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return days != null && day >= 1 && day <= days;
}

/** ISO 8601 date-time with a time zone, as Date.toISOString() writes it. */
export function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  return match != null && isRealDate(match[1]);
}

/** Newest date first, then newest creation instant, then ID, so equal dates still have one order. */
export function newestFirst(
  a: { dateIso: string; createdAt: string; id: string },
  b: { dateIso: string; createdAt: string; id: string },
): number {
  if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? 1 : -1;
  const created = Date.parse(b.createdAt) - Date.parse(a.createdAt);
  if (created) return created;
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
}
