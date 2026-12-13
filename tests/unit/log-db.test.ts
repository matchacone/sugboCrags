import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as db from '../../src/lib/tick-db';
import * as logDb from '../../src/lib/log-db';
import { assertValidLogEntry, createLogEntry, LogEntryError, parseLogEntry, reviseLogEntry } from '../../src/lib/log-entries';
import { CRAG_DIRECTORY } from '../../src/data';
import { ISLAND_GROUPS } from '../../src/data/regions';
import type { LogEntry, LogEntryInput } from '../../src/data/schema';

/** expo-sqlite's async API over Node's built-in SQLite, so the real SQL runs. */
function nodeDb(): SQLiteDatabase {
  const raw = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => void raw.exec(sql),
    runAsync: async (sql: string, ...p: (string | number | null)[]) => raw.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: (string | number | null)[]) => raw.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: (string | number | null)[]) => raw.prepare(sql).get(...p) ?? null,
    withTransactionAsync: async (fn: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  } as unknown as SQLiteDatabase;
}

async function migrated() {
  const d = nodeDb();
  await db.migrateDbIfNeeded(d);
  return d;
}

const visit: LogEntryInput = { kind: 'visit', cragId: 'cantabaco', dateIso: '2026-12-12' };
const climb: LogEntryInput = { kind: 'climb', cragId: 'cantabaco', dateIso: '2026-12-12' };
const full: LogEntryInput = {
  ...climb, routeName: 'Project wall left', gradeText: 'about 6a+', discipline: 'sport', result: 'attempted', notes: 'wet',
};
const t1 = new Date('2026-12-12T01:00:00.000Z');
const t2 = new Date('2026-12-13T02:00:00.000Z');

describe('imported log entries', () => {
  const good = createLogEntry(full, t1);
  const bare = createLogEntry(visit, t1);
  const asJson = (entry: LogEntry) => JSON.parse(JSON.stringify(entry)) as Record<string, unknown>;

  it('reads back what the app wrote, for a full climb and a bare visit', () => {
    expect(parseLogEntry(asJson(good))).toEqual(good);
    expect(parseLogEntry(asJson(bare))).toEqual(asJson(bare));
  });

  it('treats null and blank optional text as absent, and keeps other text as written', () => {
    const read = parseLogEntry({ ...asJson(bare), routeName: null, discipline: null, result: null, notes: '  ' });
    expect(read).toEqual(asJson(bare));
    expect(parseLogEntry({ ...asJson(good), notes: ' kept ' }).notes).toBe(' kept ');
  });

  it('accepts a crag this version does not know, and offset timestamps', () => {
    const odd = { ...asJson(good), cragId: 'future-crag', cragName: 'Future Crag', createdAt: '2026-12-12T09:00:00+08:00' };
    expect(parseLogEntry(odd)).toEqual(odd);
  });

  it.each([null, undefined, [], [asJson(good)], 'entry', 7, true])('rejects %p as a record', (raw) => {
    expect(() => parseLogEntry(raw)).toThrow(LogEntryError);
    expect(() => parseLogEntry(raw)).toThrow('not a readable record');
  });

  it.each(['mood', 'toString', '__proto__'])('rejects the unknown field %s', (key) => {
    const raw = JSON.parse(JSON.stringify(good).replace('{', `{${JSON.stringify(key)}:1,`));
    expect(() => parseLogEntry(raw)).toThrow('unknown field');
  });

  it.each(['id', 'kind', 'cragId', 'cragName', 'region', 'dateIso', 'createdAt', 'updatedAt'])('requires %s', (key) => {
    for (const value of [undefined, null, '', 7, {}]) {
      expect(() => parseLogEntry({ ...asJson(good), [key]: value })).toThrow(LogEntryError);
    }
  });

  it.each(['routeName', 'gradeText', 'notes', 'discipline', 'result'])('rejects a wrongly typed %s', (key) => {
    for (const value of [7, true, {}, []]) {
      expect(() => parseLogEntry({ ...asJson(good), [key]: value })).toThrow(LogEntryError);
    }
  });

  it.each([
    ['region', 'Visayas'],
    ['region', 'central visayas'],
    ['region', 'Atlantis'],
    ['region', 'toString'],
    ['createdAt', 'x'],
    ['createdAt', '2026-12-12'],
    ['createdAt', '2026-12-12T09:00:00'],
    ['updatedAt', '2026-02-30T09:00:00Z'],
    ['updatedAt', '2026-12-12T24:00:00Z'],
    ['dateIso', '2026-99-99'],
    ['kind', 'trip'],
    ['discipline', ''],
    ['result', 'flashed'],
  ])('rejects the %s %p', (key, value) => {
    expect(() => parseLogEntry({ ...asJson(good), [key]: value })).toThrow(LogEntryError);
  });

  it('applies the same region and timestamp rules to direct writes', () => {
    expect(() => assertValidLogEntry({ ...good, region: 'Atlantis' as LogEntry['region'] })).toThrow('invalid region');
    expect(() => assertValidLogEntry({ ...good, updatedAt: 'x' })).toThrow('invalid timestamp');
  });
});

describe('log entry rules', () => {
  it('keeps an empty climb a climb, and blank text absent', () => {
    const entry = createLogEntry({ ...climb, routeName: '   ', notes: '' });
    expect(entry.kind).toBe('climb');
    expect([entry.routeName, entry.gradeText, entry.discipline, entry.result, entry.notes]).toEqual(Array(5).fill(undefined));
  });

  it('trims text and gives each entry its own ID and matching timestamps', () => {
    const [a, b] = [createLogEntry({ ...full, routeName: '  Kalipay ' }, t1), createLogEntry(full, t1)];
    expect(a.routeName).toBe('Kalipay');
    expect(a.id).not.toBe(b.id);
    expect([a.createdAt, a.updatedAt]).toEqual([t1.toISOString(), t1.toISOString()]);
  });

  it.each(['', '2026-99-99', '2026-02-29', '2026-13-01', '12/12/2026', '2026-12-12T00:00:00Z'])('rejects the date %p', (dateIso) => {
    expect(() => createLogEntry({ ...visit, dateIso })).toThrow('invalid date');
  });

  it.each(['2024-02-29', '2099-01-01'])('accepts the date %s', (dateIso) => {
    expect(createLogEntry({ ...visit, dateIso }).dateIso).toBe(dateIso);
  });

  it.each([{ kind: 'trip' }, { discipline: 'ice' }, { discipline: 'toString' }, { result: 'flashed' }, { notes: 7 }])(
    'rejects %p',
    (patch) => {
      expect(() => createLogEntry({ ...climb, ...patch } as LogEntryInput)).toThrow(LogEntryError);
    },
  );

  it.each([{ routeName: 'x' }, { gradeText: '6a' }, { discipline: 'sport' }, { result: 'sent' }] as const)(
    'refuses climb details on a visit: %p',
    (patch) => {
      expect(() => createLogEntry({ ...visit, ...patch })).toThrow('climb details on a visit');
    },
  );

  it.each(['id', 'cragId', 'cragName', 'region', 'dateIso', 'createdAt', 'updatedAt'])('requires %s before a write', (key) => {
    expect(() => assertValidLogEntry({ ...createLogEntry(visit), [key]: '' })).toThrow(LogEntryError);
  });

  it.each(['', 'Cantabaco', ' cantabaco', 'nowhere'])('does not guess at the crag ID %p', (cragId) => {
    expect(() => createLogEntry({ ...visit, cragId })).toThrow('unknown crag');
  });
});

describe('nationwide crags', () => {
  it('accepts every directory crag, with or without routes or confirmed access', async () => {
    const d = await migrated();
    for (const crag of CRAG_DIRECTORY) await logDb.addLogEntry(d, createLogEntry({ ...visit, cragId: crag.id }));
    const saved = await logDb.getAllLogEntries(d);
    expect(saved.map((e) => `${e.cragId}|${e.cragName}|${e.region}`).sort()).toEqual(
      CRAG_DIRECTORY.map((c) => `${c.id}|${c.name}|${c.region}`).sort(),
    );
    expect(new Set(CRAG_DIRECTORY.map((c) => c.kind))).toEqual(new Set(['full', 'overview']));
    expect(new Set(CRAG_DIRECTORY.map((c) => c.islandGroup))).toEqual(new Set(ISLAND_GROUPS));
    expect(CRAG_DIRECTORY.some((c) => c.status === 'unknown')).toBe(true);
  });

  it('keeps the stored name and region when the directory no longer matches', () => {
    const old: LogEntry = { ...createLogEntry(visit, t1), cragId: 'removed-crag', cragName: 'Old Name' };
    const edited = reviseLogEntry(old, { ...visit, cragId: 'removed-crag', notes: 'later' }, t2);
    expect(edited).toMatchObject({ cragId: 'removed-crag', cragName: 'Old Name', region: old.region, notes: 'later' });
    const moved = reviseLogEntry(old, visit, t2);
    expect(moved.cragName).toBe(CRAG_DIRECTORY.find((c) => c.id === 'cantabaco')!.name);
  });
});

describe('log entry storage', () => {
  it('creates, reads, updates and deletes', async () => {
    const d = await migrated();
    const first = createLogEntry(full, t1);
    const later = createLogEntry({ ...visit, dateIso: '2026-12-20' }, t1);
    await logDb.addLogEntry(d, first);
    await logDb.addLogEntry(d, later);
    expect((await logDb.getAllLogEntries(d)).map((e) => e.id)).toEqual([later.id, first.id]);
    expect(await logDb.getLogEntry(d, first.id)).toEqual(first);

    const edited = reviseLogEntry(first, { ...climb, result: 'sent' }, t2);
    await logDb.updateLogEntry(d, edited);
    const saved = await logDb.getLogEntry(d, first.id);
    expect(saved).toEqual(edited);
    expect(saved).toMatchObject({ createdAt: t1.toISOString(), updatedAt: t2.toISOString(), result: 'sent' });
    expect(saved!.routeName).toBeUndefined(); // left out of the edit, so cleared

    await logDb.deleteLogEntry(d, first.id);
    expect(await logDb.getLogEntry(d, first.id)).toBeNull();
    expect(await logDb.getAllLogEntries(d)).toHaveLength(1);
  });

  it('reads and deletes nothing for a missing ID, but refuses to update it', async () => {
    const d = await migrated();
    expect(await logDb.getLogEntry(d, 'nope')).toBeNull();
    await expect(logDb.updateLogEntry(d, createLogEntry(visit))).rejects.toThrow('no log entry with that ID');
    await logDb.deleteLogEntry(d, 'nope');
    expect(await logDb.getAllLogEntries(d)).toEqual([]);
  });

  it('refuses an update whose kind does not match the stored entry', async () => {
    const d = await migrated();
    const stored = createLogEntry(visit);
    await logDb.addLogEntry(d, stored);
    await expect(logDb.updateLogEntry(d, { ...stored, kind: 'climb' })).rejects.toThrow('ID and kind');
    expect(await logDb.getAllLogEntries(d)).toEqual([stored]);
  });

  it('writes nothing invalid, in code or in the table itself', async () => {
    const d = await migrated();
    const good = createLogEntry(visit);
    await expect(logDb.addLogEntry(d, { ...good, dateIso: '2026-99-99' })).rejects.toThrow(LogEntryError);
    await logDb.addLogEntry(d, good);
    await expect(logDb.addLogEntry(d, good)).rejects.toThrow(); // same ID
    await expect(logDb.updateLogEntry(d, { ...good, result: 'sent' })).rejects.toThrow(LogEntryError);
    await expect(d.runAsync("UPDATE log_entries SET kind = 'trip'")).rejects.toThrow();
    await expect(d.runAsync("UPDATE log_entries SET result = 'sent'")).rejects.toThrow();
    await expect(d.runAsync("UPDATE log_entries SET crag_id = ' '")).rejects.toThrow();
    expect(await logDb.getAllLogEntries(d)).toEqual([good]);
  });

  it('does not allow a visit and a climb to be swapped', () => {
    expect(() => reviseLogEntry(createLogEntry(climb), visit)).toThrow('cannot be swapped');
  });
});
