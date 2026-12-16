/** Backups against the real SQL: import, export, collisions, rollback and app state. */
import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { AppStateProvider, useAppState } from '../../src/state/AppState';
import { importRecords, readRecords } from '../../src/lib/backup-db';
import { buildExport, buildRecordsExport, parseBackup } from '../../src/lib/backup-format';
import { toJournal } from '../../src/lib/journal-convert';
import { entriesFromJournal, ticksFromJournal } from '../../src/lib/journal-adapter';
import { deleteLine } from '../../src/lib/journal-edit';
import { applyCommand, getJournal, mergeIntoJournal } from '../../src/lib/journal-db';
import { emptyJournal } from '../../src/lib/journal-merge';
import { createLogEntry } from '../../src/lib/log-entries';
import { getPreference, migrateDbIfNeeded, setPreference } from '../../src/lib/tick-db';
import type { BackupRecords, Journal, LogEntry, TickEntry } from '../../src/data/schema';
import { R, legacy } from './legacyFixtures';
import { failInsert, nodeDb } from './nodeDb';
import { oldDatabase } from './oldSchemas';

let mockSqlite: SQLiteDatabase;
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockSqlite }));

const at = '2026-12-09T08:00:00.000Z';
const later = '2026-12-10T08:00:00.000Z';
const tick = (id: string, extra: Partial<TickEntry> = {}): TickEntry => ({
  id, routeId: R.goldenSplit, style: 'flash', dateIso: '2026-12-09', createdAt: at, updatedAt: at, ...extra,
});
const entry = (id: string, extra: Partial<LogEntry> = {}): LogEntry => ({
  ...createLogEntry({ kind: 'climb', cragId: 'cantabaco', dateIso: '2026-12-09' }, new Date(at)),
  id,
  ...extra,
});
const visit = (id: string, extra: Partial<LogEntry> = {}): LogEntry => ({
  ...createLogEntry({ kind: 'visit', cragId: 'poog', dateIso: '2026-12-08' }, new Date(at)),
  id,
  ...extra,
});
const records = (ticks: TickEntry[] = [], entries: LogEntry[] = []): BackupRecords => ({ ticks, entries });
const journalOf = (ticks: TickEntry[] = [], entries: LogEntry[] = []) => toJournal(records(ticks, entries));
/** What a version 2 backup file of these records reads as. */
const fileOf = (r: BackupRecords) => parseBackup(JSON.stringify(buildRecordsExport(r, 'FR')));

async function migrated() {
  const d = nodeDb();
  await migrateDbIfNeeded(d);
  return d;
}

const inOrder = (j: Journal) =>
  Object.fromEntries(Object.entries(j).map(([k, v]) => [k, [...v].sort((a, b) => (a.id < b.id ? -1 : 1))]));
const allIds = async (d: SQLiteDatabase) =>
  Object.values(await getJournal(d))
    .flat()
    .map((record: { id: string }) => record.id);

const incoming = () => fileOf(records([tick('t1'), tick('t2', { style: 'project' })], [entry('e1'), visit('e2')]));

it('round-trips the whole journal through a version 3 file', async () => {
  const from = await migrated();
  await mergeIntoJournal(from, toJournal(legacy));
  const stored = await readRecords(from);

  const to = await migrated();
  const file = parseBackup(JSON.stringify(buildExport(stored, 'FR')));
  const result = await importRecords(to, file);
  expect(inOrder(await readRecords(to))).toEqual(inOrder(stored));
  expect(result).toMatchObject({ added: { ticks: 10, entries: 4 }, skipped: 0, renamed: 0 });
});

it('imports and counts a climb with no log lines or project marks just once', async () => {
  const d = await migrated();
  const journal = { ...journalOf([], [entry('e1')]), logs: [] };
  const backup = parseBackup(JSON.stringify(buildExport(journal, 'FR')));

  expect(await importRecords(d, backup)).toMatchObject({
    added: { ticks: 0, entries: 0, standaloneClimbs: 1 },
    skipped: 0,
  });
  expect(await readRecords(d)).toEqual(journal);
  expect(await importRecords(d, backup)).toMatchObject({
    added: { ticks: 0, entries: 0, standaloneClimbs: 0 },
    skipped: 1,
  });
});

it('adds nothing when a version 2 backup made before the upgrade is imported after it', async () => {
  const d = nodeDb();
  await oldDatabase(d, 2, legacy);
  const file = fileOf(legacy);
  await migrateDbIfNeeded(d);
  const before = await getJournal(d);

  expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0, entries: 0 }, skipped: 14, renamed: 0 });
  expect(await getJournal(d)).toEqual(before);
});

it('imports a version 1 backup', async () => {
  const d = await migrated();
  const text = JSON.stringify({ app: 'SugboCrags', schemaVersion: 1, exportedAt: at, preferredGradeSystem: 'FR', ticks: legacy.ticks });
  expect(await importRecords(d, parseBackup(text))).toMatchObject({ added: { ticks: 10, entries: 0 } });
  expect(await importRecords(d, parseBackup(text))).toMatchObject({ added: { ticks: 0 }, skipped: 10 });
});

it('skips exact duplicates and keeps both versions of a changed record', async () => {
  const d = await migrated();
  await importRecords(d, journalOf([tick('t1', { betaNotes: 'on device' })], [entry('e1', { notes: 'on device' })]));
  const file = fileOf(
    records(
      [tick('t1', { betaNotes: 'from file', style: 'onsight' }), tick('t2')],
      [entry('e1', { notes: 'from file' }), visit('e2')],
    ),
  );

  // t2 and e2 are new; t1 and e1 (a climb and its line) differ from the device's.
  expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 2, entries: 2 }, skipped: 0, renamed: 2 });
  const after = await getJournal(d);
  expect(after.logs.map((l) => [l.id, l.notes]).sort()).toEqual([
    ['entry:e1', 'on device'],
    ['entry:e1~2', 'from file'],
    ['t1', 'on device'],
    ['t1~2', 'from file'],
    ['t2', undefined],
  ]);

  expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0, entries: 0 }, skipped: 4, renamed: 0 });
  expect(await getJournal(d)).toEqual(after);
});

/** A version 3 file of what is on the device, with one record changed: same ID, creation time and climb. */
async function changedCopy(d: SQLiteDatabase, table: keyof Journal, id: string, change: object): Promise<Journal> {
  const file = buildExport(await getJournal(d), 'FR');
  const record = (file[table] as { id: string }[]).find((r) => r.id === id)!;
  Object.assign(record, change);
  return parseBackup(JSON.stringify(file));
}

async function device() {
  const d = await migrated();
  await importRecords(
    d,
    journalOf(
      [tick('t', { style: 'redpoint', betaNotes: 'mine' }), tick('m', { style: 'project' })],
      [entry('e', { result: 'sent' }), visit('v')],
    ),
  );
  return d;
}

describe('same ID, creation time and climb, different content', () => {
  it.each<[string, keyof Journal, string, object]>([
    ['notes', 'logs', 't', { notes: 'theirs' }],
    ['no notes', 'logs', 't', { notes: undefined }],
    ['outcome', 'logs', 't', { outcome: 'attempted', sendStyle: undefined }],
    ['style', 'logs', 't', { sendStyle: 'toprope' }],
    ['tries', 'logs', 't', { tries: 5 }],
    ['date', 'logs', 't', { dateIso: '2026-12-01' }],
    ['stars', 'logs', 't', { stars: 5 }],
    ['pitch', 'logs', 't', { pitchLabel: 'P1' }],
    ['update time', 'logs', 't', { updatedAt: later }],
    ['project notes', 'projectMarks', 'm', { notes: 'theirs' }],
  ])('adds a copy and keeps the original: %s', async (_, table, id, change) => {
    const d = await device();
    const before = await getJournal(d);
    const file = await changedCopy(d, table, id, change);

    expect(await importRecords(d, file)).toMatchObject({ renamed: 1 });
    const after = await getJournal(d);
    for (const name of Object.keys(before) as (keyof Journal)[]) {
      for (const record of before[name]) expect(after[name]).toContainEqual(record);
    }
    // The file's version is there too, under a new ID.
    const incomingId = `${id}~2`;
    const theirs = (file[table] as { id: string }[]).find((r) => r.id === id)!;
    const stored = (after[table] as { id: string }[]).find((r) => r.id === incomingId)!;
    expect(stored).toEqual({ ...theirs, id: incomingId });

    expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0, entries: 0 }, renamed: 0 });
    expect(await getJournal(d)).toEqual(after);
  });

  it.each<[string, keyof Journal, string, object]>([
    ['visit notes', 'sessions', 'v', { notes: 'theirs' }],
    ['visit date', 'sessions', 'v', { dateIso: '2026-12-01' }],
    ['climb name', 'climbs', 'e', { name: 'theirs' }],
  ])('keeps the device version and adds no copy: %s', async (_, table, id, change) => {
    const d = await device();
    const before = await getJournal(d);
    const file = await changedCopy(d, table, id, change);

    expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0, entries: 0 }, renamed: 0, kept: 1 });
    expect(await getJournal(d)).toEqual(before);
  });

  it('treats the same instant written with another offset as the same record', async () => {
    const d = await device();
    const file = await changedCopy(d, 'logs', 't', { createdAt: '2026-12-09T16:00:00+08:00' });
    expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0 }, renamed: 0 });
  });

  it("keeps the device's copy of a route's name and grade, which are not the user's", async () => {
    const d = await device();
    const climbId = `route:${R.goldenSplit}`;
    const file = await changedCopy(d, 'climbs', climbId, { name: 'Renamed', gradeText: '8a', updatedAt: later });
    const before = await getJournal(d);
    expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0 }, renamed: 0 });
    expect(await getJournal(d)).toEqual(before);
  });

  it('rejects the file when a copy cannot be placed', async () => {
    const d = await device();
    const before = await getJournal(d);
    // A line in the device's visit, but for a climb at another crag.
    const file = await changedCopy(d, 'logs', 't', {});
    const log = file.logs.find((l) => l.id === 't')!;
    delete log.dateIso;
    log.sessionId = 'v';
    await expect(importRecords(d, file)).rejects.toThrow('different crags');
    expect(await getJournal(d)).toEqual(before);
  });
});

describe('a different record under a used ID', () => {
  it.each<[string, Journal, Journal, string]>([
    ['another tick', journalOf([tick('a')]), journalOf([tick('a', { routeId: R.kalipay, createdAt: later })]), 'a~2'],
    ['a project mark against a send', journalOf([tick('a')]), journalOf([tick('a', { style: 'project' })]), 'a~2'],
    ['another personal climb', journalOf([], [entry('a')]), journalOf([], [entry('a', { createdAt: later })]), 'a~2'],
    ['another visit', journalOf([], [visit('a')]), journalOf([], [visit('a', { createdAt: later })]), 'a~2'],
    ['a visit against a climb', journalOf([], [entry('a')]), journalOf([], [visit('a')]), 'a~2'],
    ['a climb named like a route climb', journalOf([], [entry(`route:${R.goldenSplit}`)]), journalOf([tick('a')]),
      `route:${R.goldenSplit}~2`],
  ])('is added under a new one: %s', async (_, device, file, newId) => {
    const d = await migrated();
    await importRecords(d, device);
    const before = await getJournal(d);

    const first = await importRecords(d, file);
    // A route's climb under a new ID is only grouping: none of the user's records became a copy.
    expect(first.renamed).toBe(newId.startsWith('route:') ? 0 : 1);
    expect(await allIds(d)).toContain(newId);
    // Nothing that was there has changed.
    const after = await getJournal(d);
    for (const table of Object.keys(before) as (keyof Journal)[]) {
      for (const record of before[table]) expect(after[table]).toContainEqual(record);
    }

    expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0, entries: 0 }, renamed: 0 });
    expect(await getJournal(d)).toEqual(after);
  });

  it('keeps counting up past IDs that are taken', async () => {
    const d = await migrated();
    for (const [n, style] of (['flash', 'redpoint', 'toprope'] as const).entries()) {
      await importRecords(d, journalOf([tick('a', { style, createdAt: `2026-12-0${n + 1}T00:00:00.000Z` })]));
    }
    expect((await getJournal(d)).logs.map((l) => l.id).sort()).toEqual(['a', 'a~2', 'a~3']);
  });
});

it('keeps unusual but valid legacy IDs', async () => {
  const ids = [' spaced ', 'quote\'"; DROP TABLE ticks; --', 'ünï→中', 'a~2', `route:${R.kalipay}`, 'entry:entry:x', 'x'.repeat(500)];
  const odd = records(
    ids.map((id, i) => tick(id, { createdAt: `2026-12-0${i + 1}T00:00:00.000Z` })),
    ids.map((id) => entry(id)),
  );
  const d = await migrated();
  expect(await importRecords(d, fileOf(odd))).toMatchObject({ added: { ticks: 7, entries: 7 } });
  expect(await importRecords(d, fileOf(odd))).toMatchObject({ added: { ticks: 0, entries: 0 }, skipped: 14 });

  const copy = await migrated();
  await importRecords(copy, parseBackup(JSON.stringify(buildExport(await getJournal(d), 'FR'))));
  expect(inOrder(await getJournal(copy))).toEqual(inOrder(await getJournal(d)));
});

describe('a broken version 3 file', () => {
  const good = () => buildExport(journalOf([tick('t'), tick('m', { style: 'project' })], [entry('e'), visit('v')]), 'FR');
  type File = ReturnType<typeof good>;

  it.each<[string, (f: File) => void, string]>([
    ['a missing list', (f) => delete (f as Partial<File>).logs, 'no log line list'],
    ['an unknown top-level field', (f) => Object.assign(f, { photos: [] }), 'data this app cannot read'],
    ['an unknown record field', (f) => Object.assign(f.logs[0]!, { mood: 'x' }), 'an unknown field'],
    ['a line without its climb', (f) => (f.climbs = []), 'a climb that is not in the file'],
    ['a line without its session', (f) => Object.assign(f.logs[0]!, { sessionId: 'no', dateIso: null }), 'a session that is not'],
    ['a session and a date', (f) => (f.logs[0]!.sessionId = 'v'), 'a session or a date'],
    ['another crag', (f) => {
      const log = f.logs.find((l) => l.id === 't')!;
      delete log.dateIso;
      log.sessionId = 'v';
    }, 'different crags'],
    ['a style without a send', (f) => (f.logs.find((l) => l.sendStyle)!.outcome = 'attempted'), 'a send style without a send'],
    ['a flash in two tries', (f) => (f.logs.find((l) => l.sendStyle)!.tries = 2), 'one try'],
    ['zero tries', (f) => (f.logs[0]!.tries = 0), 'an invalid tries'],
    ['a bad date', (f) => (f.sessions[0]!.dateIso = '2026-02-30'), 'an invalid dateIso'],
    ['two records under one ID', (f) => f.sessions.push({ ...f.sessions[0]!, notes: 'other' }), 'share an ID'],
    ['a line and a mark under one ID', (f) => (f.projectMarks[0]!.id = f.logs[0]!.id), 'share an ID'],
    ['a session and a climb under one ID', (f) => (f.sessions[0]!.id = 'e'), 'share an ID'],
  ])('is refused whole: %s', (_, damage, reason) => {
    const file = good();
    damage(file);
    expect(() => parseBackup(JSON.stringify(file))).toThrow(reason);
  });

  it('is refused when it is from a newer version', () => {
    expect(() => parseBackup(JSON.stringify({ ...good(), schemaVersion: 4 }))).toThrow('newer app version');
  });

  it('is refused when a line in its session disagrees with the crag already on the device', async () => {
    const d = await migrated();
    await importRecords(d, journalOf([tick('mine')]));
    const before = await getJournal(d);
    // The file says this route is at Danao; the device's climb for it, which is kept, is at Cantabaco.
    const elsewhere = { cragId: 'danao', cragName: 'Danao', region: 'Central Visayas' as const };
    const file: Journal = {
      ...emptyJournal(),
      sessions: [{ id: 's', ...elsewhere, dateIso: '2026-12-09', createdAt: at, updatedAt: at }],
      climbs: [{ ...before.climbs[0]!, ...elsewhere }],
      logs: [{ id: 'l', climbId: before.climbs[0]!.id, sessionId: 's', createdAt: at, updatedAt: at }],
    };
    await expect(importRecords(d, parseBackup(JSON.stringify(buildExport(file, 'FR'))))).rejects.toThrow('different crags');
    expect(await getJournal(d)).toEqual(before);
  });
});

const TABLES = [
  ['sessions', 'e2'],
  ['climbs', 'e1'],
  ['climb_logs', 'entry:e1'],
  ['project_marks', 't2'],
] as const;

async function seeded() {
  const d = await migrated();
  await importRecords(d, journalOf([tick('old', { routeId: R.kalipay })], [visit('old-visit')]));
  return d;
}

it.each(TABLES)('rolls everything back when an insert into %s fails', async (table, id) => {
  const d = await seeded();
  const before = await getJournal(d);
  await failInsert(d, table, id);
  await expect(importRecords(d, incoming())).rejects.toThrow('disk full');
  expect(await getJournal(d)).toEqual(before);
});

/** Starts `operation` while the import's transaction is open, without waiting for it there. */
function duringImport<T>(d: SQLiteDatabase, operation: () => Promise<T>, after = 'e2'): () => Promise<T> {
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
  async function failing() {
    const d = await seeded();
    await failInsert(d, 'project_marks', 't2');
    return d;
  }

  it.each<[string, (d: SQLiteDatabase) => Promise<unknown>, string, boolean]>([
    ['a new record', (d) => mergeIntoJournal(d, journalOf([tick('mine')])), 'mine', true],
    ['a deletion', (d) => applyCommand(d, deleteLine('old')), 'old', false],
  ])('keeps %s', async (_, write, id, present) => {
    const d = await failing();
    const pending = duringImport(d, () => write(d));
    await expect(importRecords(d, incoming())).rejects.toThrow('disk full');
    await pending();
    const ids = await allIds(d);
    expect(ids.includes(id)).toBe(present);
    expect(ids).not.toContain('e2'); // and the import left nothing behind
  });

  it('keeps a preference', async () => {
    const d = await failing();
    const pending = duringImport(d, () => setPreference(d, 'grade_system', 'YDS'));
    await expect(importRecords(d, incoming())).rejects.toThrow('disk full');
    await pending();
    expect(await getPreference(d, 'grade_system')).toBe('YDS');
  });

  it('never lets a read see uncommitted rows', async () => {
    const d = await failing();
    const pending = duringImport(d, () => readRecords(d));
    await expect(importRecords(d, incoming())).rejects.toThrow('disk full');
    const seen = Object.values(await pending()).flat().map((r: { id: string }) => r.id);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen).not.toContain('e2');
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
    await mergeIntoJournal(d, journalOf([tick('later')], [visit('later-visit')]));
    expect(state().journal.logs).toEqual([]);
    const journal = await state().readBackup();
    expect([journal.logs.length, journal.sessions.length]).toEqual([1, 1]);
  });

  it.each(['sessions', 'climbs', 'climb_logs', 'project_marks'])('rejects the export read when %s cannot be read', async (table) => {
    const d = await migrated();
    const state = await open(d);
    const read = d.getAllAsync.bind(d);
    d.getAllAsync = (async (sql: string) => {
      if (sql.includes(`FROM ${table} `)) throw new Error('read failed');
      return read(sql);
    }) as SQLiteDatabase['getAllAsync'];
    await expect(state().readBackup()).rejects.toThrow('read failed');
  });

  it('shows imported records without reading the database again', async () => {
    const d = await seeded();
    const state = await open(d);
    const read = d.getAllAsync.bind(d);
    let reads = 0;
    d.getAllAsync = (async (sql: string) => {
      // The four reads inside the transaction are allowed; any later one fails.
      if (++reads > 4) throw new Error('read failed');
      return read(sql);
    }) as SQLiteDatabase['getAllAsync'];

    let result;
    await act(async () => {
      result = await state().importBackup(incoming());
    });
    expect(result).toEqual({ added: { ticks: 2, entries: 2, standaloneClimbs: 0 }, skipped: 0, renamed: 0, kept: 0 });
    expect(ticksFromJournal(state().journal).map((t) => t.id).sort()).toEqual(['old', 't1', 't2']);
    expect(entriesFromJournal(state().journal).map((e) => e.id).sort()).toEqual(['e1', 'e2', 'old-visit']);
    expect(reads).toBe(4);
  });

  it('leaves state and database alone when adding a copy fails, or the file is refused', async () => {
    const d = await device();
    const state = await open(d);
    const before = state().journal;
    const changed = await changedCopy(d, 'logs', 't', { notes: 'theirs' });
    const stored = await getJournal(d);

    await failInsert(d, 'climb_logs', 't~2');
    await act(async () => {
      await expect(state().importBackup(changed)).rejects.toThrow('disk full');
    });
    const refused = await changedCopy(d, 'logs', 't', {});
    const log = refused.logs.find((l) => l.id === 't')!;
    delete log.dateIso;
    log.sessionId = 'v';
    await act(async () => {
      await expect(state().importBackup(refused)).rejects.toThrow('different crags');
    });

    expect(state().journal).toBe(before);
    expect(await getJournal(d)).toEqual(stored);
  });

  it.each(TABLES)('leaves state and database alone when the import fails at %s', async (table, id) => {
    const d = await seeded();
    const state = await open(d);
    const before = state().journal;
    const sent = state().sent;
    const stored = await getJournal(d);
    await failInsert(d, table, id);
    await act(async () => {
      await expect(state().importBackup(incoming())).rejects.toThrow('disk full');
    });
    expect(state().journal).toBe(before);
    expect(state().sent).toBe(sent);
    expect(await getJournal(d)).toEqual(stored);
  });
});
