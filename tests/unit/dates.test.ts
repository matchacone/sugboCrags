import { isRealDate, isTimestamp } from '../../src/lib/dates';
import { createLogEntry, parseLogEntry } from '../../src/lib/log-entries';
import { parseBackup } from '../../src/lib/backup-format';

const dates: [unknown, boolean][] = [
  ['2026-12-13', true],
  ['2024-02-29', true],
  ['2000-02-29', true],
  ['2099-01-01', true],
  ['2026-02-29', false],
  ['1900-02-29', false],
  ['2026-04-31', false],
  ['2026-00-10', false],
  ['2026-13-01', false],
  ['2026-99-99', false],
  ['2026-1-05', false],
  ['2026/01/05', false],
  [' 2026-01-05', false],
  ['2026-01-05T00:00:00Z', false],
  ['', false],
  [20260105, false],
  [null, false],
];

const timestamps: [unknown, boolean][] = [
  ['2026-12-13T08:00:00.000Z', true],
  ['2026-12-13T08:00:00Z', true],
  ['2026-12-13T16:00:00+08:00', true],
  ['2026-12-12T23:30:00.5-05:30', true],
  ['2026-12-13', false],
  ['2026-12-13T08:00:00', false],
  ['2026-12-13 08:00:00Z', false],
  ['2026-12-13T08:00Z', false],
  ['2026-12-13T24:00:00Z', false],
  ['2026-12-13T08:60:00Z', false],
  ['2026-12-13T08:00:00+0800', false],
  ['2026-02-30T08:00:00Z', false],
  ['x', false],
  [1765267200000, false],
  [null, false],
];

/** Both import parsers, each given one record with a single value replaced. */
const stamp = '2026-12-13T08:00:00.000Z';
const readTick = (patch: Record<string, unknown>) =>
  parseBackup(
    JSON.stringify({
      schemaVersion: 1,
      app: 'SugboCrags',
      ticks: [{ id: 'a', routeId: 'r', style: 'flash', dateIso: '2026-12-13', createdAt: stamp, updatedAt: stamp, ...patch }],
    }),
  );
const entry = createLogEntry({ kind: 'visit', cragId: 'cantabaco', dateIso: '2026-12-13' }, new Date(stamp));
const readEntry = (patch: Record<string, unknown>) => parseLogEntry({ ...entry, ...patch });
const accepts = (read: () => unknown) => {
  try {
    read();
    return true;
  } catch {
    return false;
  }
};

test.each(dates)('date %p is valid: %p, in the check and in both imports', (value, valid) => {
  expect(isRealDate(value)).toBe(valid);
  expect(accepts(() => readTick({ dateIso: value }))).toBe(valid);
  expect(accepts(() => readEntry({ dateIso: value }))).toBe(valid);
});

test.each(timestamps)('timestamp %p is valid: %p, in the check and in both imports', (value, valid) => {
  expect(isTimestamp(value)).toBe(valid);
  for (const key of ['createdAt', 'updatedAt']) {
    expect(accepts(() => readTick({ [key]: value }))).toBe(valid);
    expect(accepts(() => readEntry({ [key]: value }))).toBe(valid);
  }
});
