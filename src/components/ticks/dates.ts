import { todayIso } from '../../lib/ticks';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** "2026-12-09" -> "09 DEC 2026". Falls back to the input if it is not an ISO date. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  const month = MONTHS[Number(m) - 1];
  return y && month && d ? `${d} ${month} ${y}` : iso;
}

/** Move an ISO date by whole days in local time. */
export function shiftIso(iso: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return todayIso(new Date(y, m - 1, d + days));
}
