import { BackupFormatError, buildRecordsExport as buildExport, parseBackup } from '../../src/lib/backup-format';
import { entriesFromJournal, ticksFromJournal } from '../../src/lib/journal-adapter';
import { createLogEntry } from '../../src/lib/log-entries';
import type { LogEntry, TickEntry } from '../../src/data/schema';

const at = '2026-12-09T08:00:00.000Z';
const tick = (id: string, extra: Partial<TickEntry> = {}): TickEntry => ({
  id, routeId: 'cantabaco-area-2-kalipay', style: 'flash', dateIso: '2026-12-09', createdAt: at, updatedAt: at, ...extra,
});
const entry = (id: string, extra: Partial<LogEntry> = {}): LogEntry => ({
  ...createLogEntry({ kind: 'climb', cragId: 'cantabaco', dateIso: '2026-12-09' }, new Date(at)),
  id,
  ...extra,
});
const visit = createLogEntry({ kind: 'visit', cragId: 'cantabaco', dateIso: '2026-12-08', notes: 'rain' }, new Date(at));
const fullClimb = createLogEntry(
  { kind: 'climb', cragId: 'poog', dateIso: '2026-12-07', routeName: 'Left crack', gradeText: '6a', discipline: 'trad', result: 'sent', notes: 'n' },
  new Date(at),
);
const emptyClimb = entry('empty');

const file = (fields: Record<string, unknown>) =>
  JSON.stringify({ app: 'SugboCrags', exportedAt: at, preferredGradeSystem: 'FR', schemaVersion: 2, ticks: [], entries: [], ...fields });
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
/** An older backup is converted to journal records; read them back as ticks and entries. */
const parse = (text: string) => {
  const journal = parseBackup(text);
  return { ticks: ticksFromJournal(journal), entries: entriesFromJournal(journal) };
};

describe('version 2', () => {
  it('round-trips ticks, a visit, a full climb and a climb with nothing optional', () => {
    const records = { ticks: [tick('a', { pitchLabel: 'P2', stars: 4 })], entries: [emptyClimb, visit, fullClimb] };
    const text = JSON.stringify(buildExport(records, 'YDS', new Date(at)));
    expect(JSON.parse(text)).toMatchObject({ schemaVersion: 2, app: 'SugboCrags', exportedAt: at, preferredGradeSystem: 'YDS' });
    expect(text).not.toContain('null');
    const read = parse(text);
    expect(read.ticks).toEqual(plain(records.ticks));
    expect(read.entries).toEqual(plain(records.entries));
    expect(read.entries.find((e) => e.id === 'empty')!.kind).toBe('climb');
  });

  it.each([
    ['no records', [], []],
    ['entries only', [], [visit]],
    ['ticks only', [tick('a')], []],
  ])('writes and reads %s', (_, ticks, entries) => {
    const payload = buildExport({ ticks, entries }, 'FR');
    expect(payload).toHaveProperty('ticks');
    expect(payload).toHaveProperty('entries');
    expect(parse(JSON.stringify(payload))).toEqual({ ticks: plain(ticks), entries: plain(entries) });
  });

  it('keeps unknown crag IDs', () => {
    const odd = entry('x', { cragId: 'future-crag', cragName: 'Future Crag' });
    expect(parse(file({ entries: [odd] })).entries).toEqual([plain(odd)]);
  });

  it.each(['ticks', 'entries'])('requires %s to be an array', (key) => {
    for (const value of [undefined, null, {}, 'x', 7]) {
      expect(() => parseBackup(file({ [key]: value }))).toThrow(/has no (tick|log entry) list/);
    }
  });

  it('rejects an unknown top-level field', () => {
    expect(() => parseBackup(file({ photos: [] }))).toThrow('data this app cannot read');
  });

  it.each([
    [{ kind: 'trip' }, 'an invalid kind'],
    [{ result: 'flashed' }, 'an invalid result'],
    [{ discipline: 'ice' }, 'an invalid discipline'],
    [{ region: 'Atlantis' }, 'an invalid region'],
    [{ dateIso: '2026-99-99' }, 'an invalid date'],
    [{ createdAt: 'x' }, 'an invalid timestamp'],
    [{ notes: 7 }, 'an invalid text field'],
    [{ mood: 'good' }, 'an unknown field'],
    [{ cragId: '' }, 'no crag ID'],
  ])('rejects the whole file and names the bad log entry: %p', (patch, reason) => {
    const text = file({ ticks: [tick('a')], entries: [visit, { ...entry('b'), ...patch }] });
    expect(() => parseBackup(text)).toThrow(BackupFormatError);
    expect(() => parseBackup(text)).toThrow(`Backup not imported: log entry 2 has ${reason}.`);
  });

  it.each([null, [], 'x'])('rejects %p as a log entry', (raw) => {
    expect(() => parseBackup(file({ entries: [raw] }))).toThrow('log entry 1 has no readable data');
  });

  it('names a bad tick the same way', () => {
    expect(() => parseBackup(file({ ticks: [tick('a', { dateIso: '2026-02-29' })] }))).toThrow('tick 1 has an invalid date');
  });
});

describe('version 1', () => {
  it('still imports, with no log entries', () => {
    expect(parse(file({ schemaVersion: 1, entries: undefined, ticks: [tick('a')] }))).toEqual({ ticks: [tick('a')], entries: [] });
  });

  it.each([[[]], [[visit]], [null]])('rejects an entries field (%p)', (entries) => {
    expect(() => parseBackup(file({ schemaVersion: 1, entries }))).toThrow('data this app cannot read');
  });
});

it.each([4, 99])('rejects version %p', (schemaVersion) => {
  expect(() => parseBackup(file({ schemaVersion }))).toThrow('newer app version');
});

describe('repeated IDs', () => {
  it('collapses identical ticks and entries, ignoring key order and blank optional text', () => {
    const reordered = { routeName: null, gradeText: '  ', ...Object.fromEntries(Object.entries(emptyClimb).reverse()) };
    const read = parse(file({ ticks: [tick('a'), tick('a')], entries: [plain(emptyClimb), reordered] }));
    expect(read.ticks).toHaveLength(1);
    expect(read.entries).toHaveLength(1);
  });

  it('rejects conflicting ticks', () => {
    expect(() => parseBackup(file({ ticks: [tick('a'), tick('a', { stars: 2 })] }))).toThrow('two different ticks share an ID');
  });

  it('rejects conflicting log entries', () => {
    expect(() => parseBackup(file({ entries: [entry('a'), entry('a', { notes: 'other' })] }))).toThrow(
      'two different log entries share an ID',
    );
  });

  it('lets a tick and a log entry share an ID', () => {
    const read = parse(file({ ticks: [tick('same')], entries: [entry('same')] }));
    expect([read.ticks.length, read.entries.length]).toEqual([1, 1]);
  });
});

describe('export checks', () => {
  it.each([
    [{ ticks: [tick('a', { stars: 9 as 5 })], entries: [] }, 'the tick dated 2026-12-09 has invalid stars'],
    [{ ticks: [tick('a', { dateIso: '2026-99-99' })], entries: [] }, 'the tick dated 2026-99-99 has an invalid date'],
    [{ ticks: [tick('a')], entries: [entry('b', { region: 'Atlantis' as LogEntry['region'] })] }, 'the log entry dated 2026-12-09 has an invalid region'],
  ])('refuses to export a stored record that could not be imported', (records, reason) => {
    expect(() => buildExport(records, 'FR')).toThrow(`Not exported: ${reason}.`);
  });

  it('orders by date, then creation instant, then ID, whatever order it was given', () => {
    const made = [
      tick('b'),
      tick('a'),
      tick('older-day', { dateIso: '2026-12-01', createdAt: '2026-12-20T00:00:00.000Z' }),
      // 17:00+08:00 is 09:00Z: later than 08:00Z, although it also sorts later as text.
      tick('later', { createdAt: '2026-12-09T17:00:00+08:00' }),
      // 07:30Z written with an offset: earlier than 08:00Z, although it sorts later as text.
      tick('earlier', { createdAt: '2026-12-09T15:30:00+08:00' }),
    ];
    const expected = ['later', 'a', 'b', 'earlier', 'older-day'];
    for (const ticks of [made, [...made].reverse()]) {
      expect(buildExport({ ticks, entries: [] }, 'FR').ticks.map((t) => t.id)).toEqual(expected);
    }
  });
});
