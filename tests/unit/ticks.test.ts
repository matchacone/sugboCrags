import { ALL_ROUTES } from '../../src/data';
import type { TickEntry } from '../../src/data/schema';
import { computeGradePyramid, computeSectorProgress, computeProgress, projectRouteIds, sentRouteIds, ticksToImport } from '../../src/lib/ticks';
import { buildRecordsExport, parseBackup as readBackup, BackupFormatError } from '../../src/lib/backup-format';
import { ticksFromJournal } from '../../src/lib/journal-adapter';

/** An older backup is converted to journal records; read its ticks back. */
const parseBackup = (text: string) => ({ ticks: ticksFromJournal(readBackup(text)) });

const byId = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const t = (id: string, routeId: string, style: TickEntry['style'], pitchLabel?: string): TickEntry => ({
  id, routeId, style, pitchLabel, dateIso: '2026-12-09',
  createdAt: '2026-12-09T08:00:00.000Z', updatedAt: '2026-12-09T08:00:00.000Z',
});
const ticks = [
  t('1', 'cantabaco-area-2-kalipay', 'redpoint'),
  t('2', 'cantabaco-area-2-kalipay', 'flash'),
  t('3', 'cantabaco-area-2-golden-split', 'onsight'),
  t('4', 'cantabaco-area-2-chaltumay', 'project'),
  t('5', 'cantabaco-area-2-wild-boyz', 'redpoint', 'P2'),
];

test('sent vs project', () => {
  expect(sentRouteIds(ticks).has('cantabaco-area-2-kalipay')).toBe(true);
  expect(projectRouteIds(ticks)).toEqual(new Set(['cantabaco-area-2-chaltumay']));
});

test('pyramid uses best style per route and skips pitch ticks', () => {
  const p = computeGradePyramid(ticks, byId);
  expect(p.map((r) => r.gradeFr)).toEqual(['6c+', '5a']);
  expect(p[0]).toMatchObject({ flash: 1, redpoint: 0, total: 1 });
});

test('progress', () => {
  const area2 = ALL_ROUTES.filter((r) => r.sectorId === 'cantabaco-area-2');
  expect(computeProgress(area2, sentRouteIds(ticks))).toEqual({ sent: 3, total: 11 });
});

test('backup round trip and merge', () => {
  const json = JSON.stringify(buildRecordsExport({ ticks, entries: [] }, 'FR'));
  const parsed = parseBackup(json);
  expect(parsed.ticks).toHaveLength(5);
  expect(ticksToImport(ticks.slice(0, 2), parsed.ticks).map((x) => x.id).sort()).toEqual(['3', '4', '5']);
  expect(() => parseBackup('{"app":"Other"}')).toThrow(BackupFormatError);
  expect(() => parseBackup('nope')).toThrow(BackupFormatError);
});

describe('backup validation', () => {
  const good = {
    id: 'a', routeId: 'cantabaco-area-2-kalipay', style: 'redpoint', dateIso: '2026-12-09',
    createdAt: '2026-12-09T08:00:00.000Z', updatedAt: '2026-12-09T08:00:00.000Z',
  };
  const file = (ticks: unknown, extra: Record<string, unknown> = {}) =>
    JSON.stringify({
      schemaVersion: 1, app: 'SugboCrags', exportedAt: '2026-12-09T08:00:00.000Z', preferredGradeSystem: 'FR', ticks, ...extra,
    });
  const one = (patch: Record<string, unknown>) => () => parseBackup(file([{ ...good, ...patch }]));

  test('accepts a version 1 backup with every optional field', () => {
    const full = { ...good, pitchLabel: 'P2', stars: 5, perceivedGradeFr: '6a', betaNotes: 'x'.repeat(2000) };
    expect(parseBackup(file([full])).ticks).toEqual([full]);
  });

  test('accepts unknown route IDs, future dates and offset timestamps', () => {
    const odd = { ...good, routeId: 'removed-route', dateIso: '2099-01-01', createdAt: '2026-12-09T16:00:00+08:00' };
    expect(parseBackup(file([odd])).ticks).toEqual([odd]);
  });

  test('treats a null optional field as absent', () => {
    const [read] = parseBackup(file([{ ...good, stars: null, betaNotes: null }])).ticks;
    expect(read).toEqual(good);
  });

  test.each(['not json', '', '{"ticks":'])('rejects invalid JSON %p', (text) => {
    expect(() => parseBackup(text)).toThrow('Not a JSON file.');
  });

  test.each(['null', '[]', '7', '"x"', '{"app":"Other","schemaVersion":1,"ticks":[]}'])('rejects a foreign file %p', (text) => {
    expect(() => parseBackup(text)).toThrow('Not a SugboCrags backup.');
  });

  test.each([4, 99])('asks for an app update on version %p', (schemaVersion) => {
    expect(() => parseBackup(file([good], { schemaVersion }))).toThrow(/newer app version\. Update/);
  });

  test.each([undefined, null, '1', '2', 0, -1, 1.5])('rejects the version %p', (schemaVersion) => {
    expect(() => parseBackup(file([good], { schemaVersion }))).toThrow(/missing or invalid version/);
  });

  test('rejects data a version 1 app would drop', () => {
    expect(() => parseBackup(file([good], { entries: [] }))).toThrow(/cannot read/);
    expect(one({ mood: 'great' })).toThrow(/unknown field/);
  });

  test.each([undefined, null, {}, 'x'])('rejects a tick list of %p', (ticks) => {
    expect(() => parseBackup(file(ticks))).toThrow(BackupFormatError);
  });

  test.each([null, 'x', 7, []])('rejects a tick that is %p', (raw) => {
    expect(() => parseBackup(file([raw]))).toThrow(/tick 1 has no readable data/);
  });

  test.each(['id', 'routeId', 'style', 'dateIso', 'createdAt', 'updatedAt'])('requires %s', (key) => {
    expect(one({ [key]: undefined })).toThrow(BackupFormatError);
  });

  test.each(['id', 'routeId'])('rejects an empty or non-string %s', (key) => {
    for (const value of ['', '   ', 7, null]) expect(one({ [key]: value })).toThrow(BackupFormatError);
  });

  test.each(['send', 'Redpoint', '', 1])('rejects the style %p', (style) => {
    expect(one({ style })).toThrow(/invalid style/);
  });

  test.each([0, 6, -1, 2.5, '3', true])('rejects %p stars', (stars) => {
    expect(one({ stars })).toThrow(/invalid stars/);
  });

  test.each(['2024-02-29', '2000-02-29', '2026-01-31', '2026-04-30', '2026-12-31'])('accepts the date %s', (dateIso) => {
    expect(one({ dateIso })).not.toThrow();
  });

  test.each([
    '2026-02-29', '1900-02-29', '2100-02-29', '2026-02-30', '2026-04-31', '2026-99-99', '2026-00-10', '2026-13-01',
    '2026-01-00', '2026-01-32', '2026-1-05', '2026/01/05', '05-01-2026', '2026-01-05T00:00:00Z', ' 2026-01-05', '',
    20260105, null,
  ])('rejects the date %p', (dateIso) => {
    expect(one({ dateIso })).toThrow(/invalid date/);
  });

  test.each([
    'x', '', '2026-12-09', '2026-12-09T08:00:00', '2026-02-30T08:00:00Z', '2026-12-09T24:00:00Z',
    '2026-12-09T08:60:00Z', 1765267200000, null,
  ])('rejects the timestamp %p', (value) => {
    expect(one({ createdAt: value })).toThrow(/invalid timestamp/);
    expect(one({ updatedAt: value })).toThrow(/invalid timestamp/);
  });

  test.each(['pitchLabel', 'perceivedGradeFr', 'betaNotes'])('rejects a non-string %s', (key) => {
    for (const value of [7, true, {}, []]) expect(one({ [key]: value })).toThrow(/invalid text field/);
  });

  test('collapses identical repeats, ignoring key order and null optionals', () => {
    const reordered = { stars: null, ...Object.fromEntries(Object.entries(good).reverse()) };
    expect(parseBackup(file([good, reordered, good])).ticks).toEqual([good]);
  });

  test.each([
    { style: 'flash' }, { dateIso: '2026-12-08' }, { stars: 3 }, { betaNotes: '' }, { updatedAt: '2026-12-10T08:00:00.000Z' },
  ])('rejects the whole file when a repeated ID differs by %p', (patch) => {
    expect(() => parseBackup(file([good, { ...good, id: 'b' }, { ...good, ...patch }]))).toThrow(/share an ID/);
  });

  test('names the position of the bad record', () => {
    expect(() => parseBackup(file([good, { ...good, id: 'b', stars: 9 }]))).toThrow('tick 2 has invalid stars');
  });
});

test('sector progress', () => {
  const area2 = ALL_ROUTES.filter((r) => r.sectorId.startsWith('cantabaco-area-'));
  const m = computeSectorProgress(area2, ticks);
  expect(m.get('cantabaco-area-2')).toEqual({ sent: 3, total: 11 });
  expect(m.get('cantabaco-area-5')?.sent).toBe(0);
});
