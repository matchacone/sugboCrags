import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { AppStateProvider, useAppState } from '../../src/state/AppState';
import { importRecords, readRecords } from '../../src/lib/backup-db';
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import { createLogEntry } from '../../src/lib/log-entries';
import { addLogEntry, deleteLogEntry, getAllLogEntries, getLogEntry, updateLogEntry } from '../../src/lib/log-db';
import {
  addTick, addTicks, deleteTick, getAllTicks, getPreference, getTicksByRoute, migrateDbIfNeeded, setPreference, updateTick,
} from '../../src/lib/tick-db';
import type { BackupRecords, LogEntry, TickEntry } from '../../src/data/schema';
import { failInsert, nodeDb } from './nodeDb';

let mockSqlite: SQLiteDatabase;
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockSqlite }));

const at = '2026-12-09T08:00:00.000Z';
const tick = (id: string, extra: Partial<TickEntry> = {}): TickEntry => ({
  id, routeId: 'r1', style: 'flash', dateIso: '2026-12-09', createdAt: at, updatedAt: at, ...extra,
});
const entry = (id: string, extra: Partial<LogEntry> = {}): LogEntry => ({
  ...createLogEntry({ kind: 'climb', cragId: 'cantabaco', dateIso: '2026-12-09' }, new Date(at)),
  id,
  ...extra,
});
const visit = (id: string) => ({
  ...createLogEntry({ kind: 'visit', cragId: 'poog', dateIso: '2026-12-08' }, new Date(at)),
  id,
});

async function migrated() {
  const d = nodeDb();
  await migrateDbIfNeeded(d);
  return d;
}

const ids = async (d: SQLiteDatabase) => {
  const { ticks, entries } = await readRecords(d);
  return { ticks: ticks.map((t) => t.id).sort(), entries: entries.map((e) => e.id).sort() };
};
const incoming: BackupRecords = { ticks: [tick('t1'), tick('t2')], entries: [entry('e1'), visit('e2')] };

it('restores both record types into an empty database', async () => {
  const from = await migrated();
  await addTick(from, tick('t1', { pitchLabel: 'P2', stars: 4, perceivedGradeFr: '6a', betaNotes: 'crux' }));
  await addLogEntry(from, entry('e1', { routeName: 'x', result: 'sent', discipline: 'dws', gradeText: 'V2', notes: 'n' }));
  await addLogEntry(from, visit('e2'));
  const records = await readRecords(from);

  const to = await migrated();
  const result = await importRecords(to, parseBackup(JSON.stringify(buildExport(records, 'FR'))));
  expect(result.skipped).toEqual({ ticks: 0, entries: 0 });
  expect([result.added.ticks.length, result.added.entries.length]).toEqual([1, 2]);
  expect(await readRecords(to)).toEqual(records);
});

it("keeps the device's records and adds nothing on a second import", async () => {
  const d = await migrated();
  await addTick(d, tick('t1', { betaNotes: 'on device' }));
  await addLogEntry(d, entry('e1', { notes: 'on device' }));
  const file: BackupRecords = {
    ticks: [tick('t1', { betaNotes: 'from file', style: 'onsight' }), tick('t2')],
    entries: [entry('e1', { notes: 'from file' }), visit('e2')],
  };

  const first = await importRecords(d, file);
  expect([first.added.ticks.map((t) => t.id), first.added.entries.map((e) => e.id)]).toEqual([['t2'], ['e2']]);
  expect(first.skipped).toEqual({ ticks: 1, entries: 1 });

  const second = await importRecords(d, file);
  expect(second.added).toEqual({ ticks: [], entries: [] });
  expect(second.skipped).toEqual({ ticks: 2, entries: 2 });

  const saved = await readRecords(d);
  expect(saved.ticks.find((t) => t.id === 't1')).toMatchObject({ betaNotes: 'on device', style: 'flash' });
  expect(saved.entries.find((e) => e.id === 'e1')!.notes).toBe('on device');
});

it.each([
  ['ticks', 't2'],
  ['log_entries', 'e2'],
] as const)('rolls back both tables when an insert into %s fails', async (table, id) => {
  const d = await migrated();
  await addTick(d, tick('old-tick', { betaNotes: 'mine' }));
  await addLogEntry(d, entry('old-entry', { notes: 'mine' }));
  const before = await readRecords(d);
  await failInsert(d, table, id);

  await expect(importRecords(d, incoming)).rejects.toThrow('disk full');
  expect(await readRecords(d)).toEqual(before);
});

it('rolls back the ticks when a log entry is rejected by the storage rules', async () => {
  const d = await migrated();
  await expect(importRecords(d, { ticks: [tick('t1')], entries: [entry('e1', { dateIso: 'nope' })] })).rejects.toThrow('invalid date');
  expect(await ids(d)).toEqual({ ticks: [], entries: [] });
});

it('writes nothing when the file is rejected before the database is touched', async () => {
  const d = await migrated();
  for (const schemaVersion of [3, 99]) {
    expect(() => parseBackup(JSON.stringify({ app: 'SugboCrags', schemaVersion, ticks: [], entries: [] }))).toThrow('newer app version');
  }
  expect(await ids(d)).toEqual({ ticks: [], entries: [] });
});

/**
 * Starts `operation` while the import's transaction is open: just after the record `after` is inserted.
 * It is not awaited there, so the import carries on exactly as it would with a user tapping Save.
 */
function duringImport<T>(d: SQLiteDatabase, operation: () => Promise<T>, after = 't1'): () => Promise<T> {
  const run = d.runAsync.bind(d);
  let pending: Promise<T> | undefined;
  d.runAsync = (async (sql: string, ...params: (string | number | null)[]) => {
    const result = await run(sql, ...params);
    if (!pending && params[0] === after) pending = operation();
    return result;
  }) as SQLiteDatabase['runAsync'];
  return () => {
    if (!pending) throw new Error('the operation never started');
    return pending;
  };
}

describe('operations that overlap a failing import', () => {
  const oldTick = tick('old');
  const oldEntry = entry('old-entry', { notes: 'before' });

  async function seeded() {
    const d = await migrated();
    await addTick(d, oldTick);
    await addLogEntry(d, oldEntry);
    await failInsert(d, 'log_entries', 'e2');
    return d;
  }

  it.each<[string, (d: SQLiteDatabase) => Promise<unknown>, (d: SQLiteDatabase) => Promise<void>]>([
    ['a new tick', (d) => addTick(d, tick('mine')), async (d) => expect((await ids(d)).ticks).toEqual(['mine', 'old'])],
    ['a tick edit', (d) => updateTick(d, { ...oldTick, betaNotes: 'edited' }), async (d) =>
      expect((await getAllTicks(d))[0]!.betaNotes).toBe('edited')],
    ['a tick deletion', (d) => deleteTick(d, 'old'), async (d) => expect((await ids(d)).ticks).toEqual([])],
    ['a batch of ticks (Undo)', (d) => addTicks(d, [tick('undo')]), async (d) => expect((await ids(d)).ticks).toEqual(['old', 'undo'])],
    ['a new log entry', (d) => addLogEntry(d, visit('mine')), async (d) =>
      expect((await ids(d)).entries).toEqual(['mine', 'old-entry'])],
    ['a log entry edit', (d) => updateLogEntry(d, { ...oldEntry, notes: 'edited' }), async (d) =>
      expect((await getLogEntry(d, 'old-entry'))!.notes).toBe('edited')],
    ['a log entry deletion', (d) => deleteLogEntry(d, 'old-entry'), async (d) => expect((await ids(d)).entries).toEqual([])],
    ['a preference', (d) => setPreference(d, 'grade_system', 'YDS'), async (d) =>
      expect(await getPreference(d, 'grade_system')).toBe('YDS')],
  ])('keeps %s', async (_, write, check) => {
    const d = await seeded();
    const pending = duringImport(d, () => write(d));
    await expect(importRecords(d, incoming)).rejects.toThrow('disk full');
    await pending();
    await check(d);
    const after = await ids(d);
    expect(after.ticks).not.toContain('t1'); // and the import left nothing behind
    expect(after.entries).not.toContain('e1');
  });

  it.each<[string, (d: SQLiteDatabase) => Promise<unknown[]>]>([
    ['ticks', getAllTicks],
    ['ticks for a route', (d) => getTicksByRoute(d, 'r1')],
    ['log entries', getAllLogEntries],
    ['export records', async (d) => Object.values(await readRecords(d)).flat()],
  ])('never reads uncommitted %s', async (_, read) => {
    const d = await seeded();
    // After the first log entry: both tables now hold uncommitted rows.
    const pending = duringImport(d, () => read(d), 'e1');
    await expect(importRecords(d, incoming)).rejects.toThrow('disk full');
    const seen = (await pending()).map((record) => (record as { id: string }).id);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((id) => ['t1', 't2', 'e1', 'e2'].includes(id))).toEqual([]);
  });

  it('keeps going after a failure, and lets a second import succeed', async () => {
    const d = await seeded();
    const pending = duringImport(d, () => importRecords(d, { ticks: [tick('t1')], entries: [] }));
    await expect(importRecords(d, incoming)).rejects.toThrow('disk full');
    expect((await pending()).added.ticks).toHaveLength(1);
    expect((await ids(d)).ticks).toEqual(['old', 't1']);
  });
});

describe('backup in app state', () => {
  async function open(d: SQLiteDatabase) {
    mockSqlite = d;
    const wrapper = ({ children }: { children: ReactNode }) => createElement(AppStateProvider, null, children);
    const view = await renderHook(() => useAppState(), { wrapper });
    await waitFor(() => expect(view.result.current.ready).toBe(true));
    return () => view.result.current;
  }

  it('reads export records from the database, not from what is on screen', async () => {
    const d = await migrated();
    const state = await open(d);
    await addTick(d, tick('later'));
    await addLogEntry(d, visit('later-visit'));
    expect(state().ticks).toEqual([]);
    const records = await state().readBackup();
    expect([records.ticks.length, records.entries.length]).toEqual([1, 1]);
  });

  it.each(['ticks', 'log_entries'])('rejects the export read when %s cannot be read', async (table) => {
    const d = await migrated();
    const state = await open(d);
    await d.execAsync(`DROP TABLE ${table}`);
    await expect(state().readBackup()).rejects.toThrow('no such table');
  });

  it('shows imported records without reading the database again', async () => {
    const d = await migrated();
    await addTick(d, tick('old', { dateIso: '2026-12-31' }));
    const state = await open(d);
    const read = d.getAllAsync;
    let reads = 0;
    d.getAllAsync = ((sql: string) => {
      // The two reads inside the transaction are allowed; any later one fails.
      if (++reads > 2) return Promise.reject(new Error('read failed'));
      return read(sql);
    }) as SQLiteDatabase['getAllAsync'];

    await act(async () => void (await state().importBackup(incoming)));
    expect(state().ticks.map((t) => t.id)).toEqual(['old', 't1', 't2']);
    expect(state().logEntries.map((e) => e.id)).toEqual(['e1', 'e2']);
    expect(reads).toBe(2);
  });

  it('keeps a tick logged and a tick restored while an import fails', async () => {
    const d = await migrated();
    const state = await open(d);
    await failInsert(d, 'log_entries', 'e2');
    const pending = duringImport(d, () =>
      Promise.all([state().logTick({ routeId: 'r1', style: 'flash', dateIso: '2026-12-09' }), state().importTicks([tick('undo')])]),
    );
    await act(async () => {
      await expect(state().importBackup(incoming)).rejects.toThrow('disk full');
      await pending();
    });
    const saved = (await ids(d)).ticks;
    expect(saved).toHaveLength(2);
    expect(saved).toContain('undo');
    expect(state().ticks.map((t) => t.id).sort()).toEqual(saved);
    expect((await ids(d)).entries).toEqual([]);
  });

  it('leaves state alone when an import fails', async () => {
    const d = await migrated();
    const state = await open(d);
    await failInsert(d, 'log_entries', 'e2');
    await expect(state().importBackup(incoming)).rejects.toThrow('disk full');
    expect([state().ticks, state().logEntries]).toEqual([[], []]);
  });
});
