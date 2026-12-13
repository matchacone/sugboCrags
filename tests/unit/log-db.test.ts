import { DatabaseSync } from 'node:sqlite';
import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as db from '../../src/lib/tick-db';
import * as logDb from '../../src/lib/log-db';
import { assertValidLogEntry, createLogEntry, LogEntryError, parseLogEntry, reviseLogEntry } from '../../src/lib/log-entries';
import { CRAG_DIRECTORY } from '../../src/data';
import { ISLAND_GROUPS } from '../../src/data/regions';
import { AppStateProvider, useAppState } from '../../src/state/AppState';
import type { LogEntry, LogEntryInput, TickEntry } from '../../src/data/schema';

let mockSqlite: SQLiteDatabase;
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockSqlite }));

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

const version = async (d: SQLiteDatabase) =>
  (await d.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!.user_version;
const schema = async (d: SQLiteDatabase) =>
  (await d.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name")).map(
    (r) => r.name,
  );
const ALL = ['log_entries', 'log_entries_date', 'preferences', 'ticks', 'ticks_date', 'ticks_route'];

const visit: LogEntryInput = { kind: 'visit', cragId: 'cantabaco', dateIso: '2026-12-12' };
const climb: LogEntryInput = { kind: 'climb', cragId: 'cantabaco', dateIso: '2026-12-12' };
const full: LogEntryInput = {
  ...climb, routeName: 'Project wall left', gradeText: 'about 6a+', discipline: 'sport', result: 'attempted', notes: 'wet',
};
const t1 = new Date('2026-12-12T01:00:00.000Z');
const t2 = new Date('2026-12-13T02:00:00.000Z');

/** A version 1 database exactly as the released app creates it. */
async function version1(d: SQLiteDatabase) {
  await d.execAsync(`
    CREATE TABLE ticks (id TEXT PRIMARY KEY NOT NULL, route_id TEXT NOT NULL, pitch_label TEXT, style TEXT NOT NULL,
      date_iso TEXT NOT NULL, stars INTEGER, perceived_grade_fr TEXT, beta_notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX ticks_route ON ticks(route_id);
    CREATE INDEX ticks_date ON ticks(date_iso);
    CREATE TABLE preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    PRAGMA user_version = 1;
  `);
  const tick: TickEntry = {
    id: 'old', routeId: 'r1', style: 'redpoint', dateIso: '2026-11-01', stars: 4, betaNotes: 'crimpy',
    createdAt: t1.toISOString(), updatedAt: t1.toISOString(),
  };
  await db.addTick(d, tick);
  await db.setPreference(d, 'grade_system', 'YDS');
  return { ...tick, pitchLabel: undefined, perceivedGradeFr: undefined };
}

describe('migration to version 2', () => {
  it('creates everything on a fresh database, once', async () => {
    const d = await migrated();
    await db.migrateDbIfNeeded(d);
    expect(await version(d)).toBe(2);
    expect(await schema(d)).toEqual(ALL);
  });

  it('upgrades version 1 without touching ticks or preferences, and reopens safely', async () => {
    const d = nodeDb();
    const tick = await version1(d);
    const columns = await d.getAllAsync('PRAGMA table_info(ticks)');
    await db.migrateDbIfNeeded(d);
    await logDb.addLogEntry(d, createLogEntry(visit));
    await db.migrateDbIfNeeded(d);

    expect(await version(d)).toBe(2);
    expect(await schema(d)).toEqual(ALL);
    expect(await db.getAllTicks(d)).toEqual([tick]);
    expect(await d.getAllAsync('PRAGMA table_info(ticks)')).toEqual(columns);
    expect(await db.getPreference(d, 'grade_system')).toBe('YDS');
    expect(await logDb.getAllLogEntries(d)).toHaveLength(1);
  });

  it('stays at version 1 when the upgrade fails, and succeeds on the next launch', async () => {
    const d = nodeDb();
    const tick = await version1(d);
    // The index name is already taken by a table, so the second statement of the upgrade fails.
    await d.execAsync('CREATE TABLE log_entries_date (x)');
    await expect(db.migrateDbIfNeeded(d)).rejects.toThrow();
    expect(await version(d)).toBe(1);
    expect(await schema(d)).not.toContain('log_entries');

    await d.execAsync('DROP TABLE log_entries_date');
    await db.migrateDbIfNeeded(d);
    expect(await version(d)).toBe(2);
    expect(await db.getAllTicks(d)).toEqual([tick]);
  });

  it('rolls the upgrade back when it is cut off before the version number is committed', async () => {
    const d = nodeDb();
    const tick = await version1(d);
    const cutOff = {
      ...d,
      withTransactionAsync: (task: () => Promise<void>) =>
        d.withTransactionAsync(async () => {
          await task();
          throw new Error('app closed');
        }),
    } as SQLiteDatabase;
    await expect(db.migrateDbIfNeeded(cutOff)).rejects.toThrow('app closed');
    expect(await version(d)).toBe(1);
    expect(await schema(d)).not.toContain('log_entries');

    await db.migrateDbIfNeeded(d);
    expect(await version(d)).toBe(2);
    expect(await db.getAllTicks(d)).toEqual([tick]);
  });

  it('finishes a first install that stopped before any version number was saved', async () => {
    const d = nodeDb();
    const cutOff = {
      ...d,
      withTransactionAsync: async () => Promise.reject(new Error('app closed')),
    } as unknown as SQLiteDatabase;
    await expect(db.migrateDbIfNeeded(cutOff)).rejects.toThrow('app closed');
    expect(await version(d)).toBe(0);

    await db.migrateDbIfNeeded(d);
    expect(await version(d)).toBe(2);
    expect(await schema(d)).toEqual(ALL);
  });

  it('leaves a database from a newer app version alone', async () => {
    const d = nodeDb();
    await d.execAsync('PRAGMA user_version = 3');
    await db.migrateDbIfNeeded(d);
    expect(await version(d)).toBe(3);
    expect(await schema(d)).toEqual([]);
  });
});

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

describe('log entries in app state', () => {
  async function open(d: SQLiteDatabase) {
    mockSqlite = d;
    const wrapper = ({ children }: { children: ReactNode }) => createElement(AppStateProvider, null, children);
    const view = await renderHook(() => useAppState(), { wrapper });
    await waitFor(() => expect(view.result.current.ready).toBe(true));
    return () => view.result.current;
  }

  it('loads what is stored', async () => {
    const d = await migrated();
    const stored = createLogEntry(full);
    await logDb.addLogEntry(d, stored);
    const state = await open(d);
    expect(state().logEntries).toEqual([stored]);
  });

  it('follows create, update and delete without creating ticks or extra visits', async () => {
    const state = await open(await migrated());
    let added!: LogEntry;
    await act(async () => {
      added = await state().addLogEntry({ ...full, result: 'sent' });
    });
    expect(state().logEntries).toEqual([added]);
    expect(state().ticks).toEqual([]);
    expect(state().sent.size).toBe(0);

    await act(async () => void (await state().updateLogEntry(added.id, { ...climb, notes: 'edited' })));
    expect(state().logEntries).toMatchObject([{ id: added.id, notes: 'edited', createdAt: added.createdAt }]);

    await act(async () => state().removeLogEntry(added.id));
    expect(state().logEntries).toEqual([]);
  });

  it('reports a saved entry as saved even when the database cannot be read afterwards', async () => {
    const d = await migrated();
    const state = await open(d);
    const read = d.getAllAsync;
    d.getAllAsync = async () => Promise.reject(new Error('read failed'));

    let older!: LogEntry;
    let newer!: LogEntry;
    await act(async () => {
      older = await state().addLogEntry({ ...visit, dateIso: '2026-12-01' });
      newer = await state().addLogEntry(climb);
    });
    expect(state().logEntries).toEqual([newer, older]);

    let moved!: LogEntry;
    await act(async () => {
      moved = await state().updateLogEntry(older.id, { ...visit, dateIso: '2026-12-31' });
    });
    expect(state().logEntries).toEqual([moved, newer]);

    d.getAllAsync = read;
    expect(await logDb.getAllLogEntries(d)).toEqual([moved, newer]);
  });

  it('rejects an update to an entry that is gone or of the other kind', async () => {
    const d = await migrated();
    const stored = createLogEntry(visit);
    await logDb.addLogEntry(d, stored);
    const state = await open(d);
    await expect(state().updateLogEntry(stored.id, climb)).rejects.toThrow('cannot be swapped');
    await logDb.deleteLogEntry(d, stored.id);
    await expect(state().updateLogEntry(stored.id, visit)).rejects.toThrow('no longer exists');
    expect(await logDb.getAllLogEntries(d)).toEqual([]);
  });

  it('is left alone by logging, deleting and importing ticks', async () => {
    const d = await migrated();
    const stored = createLogEntry(full);
    await logDb.addLogEntry(d, stored);
    const state = await open(d);
    await act(async () => {
      const tick = await state().logTick({ routeId: 'r1', style: 'redpoint', dateIso: '2026-12-12' });
      await state().removeTick(tick.id);
      // An imported tick may reuse the entry's ID: the two tables are independent.
      await state().importTicks([{ ...tick, id: stored.id }]);
      await state().removeTick(stored.id);
    });
    expect(state().ticks).toEqual([]);
    expect(state().logEntries).toEqual([stored]);
    expect(await logDb.getAllLogEntries(d)).toEqual([stored]);
  });

  it('keeps state and storage as they were when a write fails', async () => {
    const d = await migrated();
    const stored = createLogEntry(visit);
    await logDb.addLogEntry(d, stored);
    const state = await open(d);
    for (const action of ['INSERT', 'UPDATE', 'DELETE']) {
      await d.execAsync(`CREATE TRIGGER no_${action} BEFORE ${action} ON log_entries BEGIN SELECT RAISE(ABORT, 'disk full'); END`);
    }
    await expect(state().addLogEntry(climb)).rejects.toThrow('disk full');
    await expect(state().updateLogEntry(stored.id, { ...visit, notes: 'x' })).rejects.toThrow('disk full');
    await expect(state().removeLogEntry(stored.id)).rejects.toThrow('disk full');
    await expect(state().updateLogEntry('nope', visit)).rejects.toThrow('no longer exists');
    await expect(state().addLogEntry({ ...visit, cragId: 'nowhere' })).rejects.toThrow('unknown crag');
    expect(state().logEntries).toEqual([stored]);
    expect(await logDb.getAllLogEntries(d)).toEqual([stored]);
  });
});
