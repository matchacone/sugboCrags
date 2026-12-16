/** The screens' changes through the real AppState and SQL. */
import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { importRecords } from '../../src/lib/backup-db';
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import {
  addLine,
  addVisit,
  deleteClimb,
  deleteLine,
  deleteSession,
  markProject,
  restore,
  reviseLine,
  reviseVisit,
  undoAdd,
  unmarkProject,
  type Change,
  type Command,
  type NewLine,
} from '../../src/lib/journal-edit';
import { toJournal } from '../../src/lib/journal-convert';
import { getJournal } from '../../src/lib/journal-db';
import { migrateDbIfNeeded } from '../../src/lib/tick-db';
import { AppStateProvider, useAppState } from '../../src/state/AppState';
import { legacy, R } from './legacyFixtures';
import { failInsert, nodeDb } from './nodeDb';

let mockSqlite: SQLiteDatabase;
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockSqlite }));

const line = (patch: Partial<NewLine> = {}): NewLine => ({
  climb: { kind: 'route', routeId: R.goldenSplit }, dateIso: '2026-12-09', outcome: 'sent', sendStyle: 'redpoint', ...patch,
});
const custom = { kind: 'custom' as const, cragId: 'poog', name: 'Blue Arete', gradeText: '6b', discipline: 'sport' as const };

async function migrated() {
  const d = nodeDb();
  await migrateDbIfNeeded(d);
  return d;
}

/** Renders the real provider over `d` without waiting for its first read. */
async function mount(d: SQLiteDatabase) {
  mockSqlite = d;
  const wrapper = ({ children }: { children: ReactNode }) => createElement(AppStateProvider, null, children);
  const view = await renderHook(() => useAppState(), { wrapper });
  return () => view.result.current;
}

async function open(d: SQLiteDatabase) {
  const state = await mount(d);
  await waitFor(() => expect(state().ready).toBe(true));
  const run = async (command: Command) => {
    let change!: Change;
    await act(async () => {
      change = await state().edit(command);
    });
    return change;
  };
  return { state, run };
}

/** The journal with each table in ID order, so state and database can be compared. */
const sorted = (journal: object) =>
  Object.fromEntries(
    Object.entries(journal).map(([k, v]) => [k, [...(v as { id: string }[])].sort((a, b) => (a.id < b.id ? -1 : 1))]),
  );

it('stores every kind of change, and reads it back after a restart', async () => {
  const d = await migrated();
  const { state, run } = await open(d);
  const visit = await run(addVisit({ cragId: 'cantabaco', dateIso: '2026-12-09' }));
  const sessionId = visit.put.sessions[0]!.id;
  const sent = await run(addLine(line({ sessionId, tries: 3, stars: 4, notes: 'n', project: true })));
  await run(addLine(line({ climb: custom, outcome: 'attempted', sendStyle: undefined })));
  await run(markProject({ kind: 'route', routeId: R.kalipay }, '2026-12-09'));
  await run(reviseVisit(sessionId, { cragId: 'cantabaco', dateIso: '2026-12-09', notes: 'windy' }));
  await run(reviseLine(sent.put.logs[0]!.id, { dateIso: '', outcome: 'sent', sendStyle: 'flash', notes: 'better' }));

  const stored = await getJournal(d);
  expect(sorted(state().journal)).toEqual(sorted(stored));
  expect(stored.logs.find((l) => l.sessionId === sessionId)).toMatchObject({ sendStyle: 'flash', tries: 1, notes: 'better' });
  expect([state().sent.has(R.goldenSplit), state().projects.has(R.kalipay)]).toEqual([true, true]);
  expect(sorted((await open(d)).state().journal)).toEqual(sorted(stored));
});

it('writes records a version 3 backup accepts and imports without duplicates', async () => {
  const d = await migrated();
  const { state, run } = await open(d);
  await run(addLine(line({ climb: custom, project: true })));
  await run(addVisit({ cragId: 'poog', dateIso: '2026-12-01' }));

  const file = parseBackup(JSON.stringify(buildExport(await state().readBackup(), 'FR')));
  const fresh = await migrated();
  await importRecords(fresh, file);
  expect(sorted(await getJournal(fresh))).toEqual(sorted(await getJournal(d)));
  expect((await importRecords(d, file)).renamed).toBe(0);
});

it('deletes one send of a converted history, and Undo puts back exactly that record', async () => {
  const d = await migrated();
  await importRecords(d, toJournal(legacy));
  const before = await getJournal(d);
  const { state, run } = await open(d);

  const change = await run(deleteLine('flash'));
  expect(sorted(await getJournal(d))).toEqual(sorted({ ...before, logs: before.logs.filter((l) => l.id !== 'flash') }));
  expect(state().sent.has(R.kalipay)).toBe(true); // the other whole send remains
  expect(state().routeTicks.sends.find((s) => s.routeId === R.kalipay)!.sendCount).toBe(1);

  await run(restore(change));
  await run(restore(change)); // a second Undo adds nothing
  expect(await getJournal(d)).toEqual(before);
});

it('moves a route to Partial sends when its whole send is deleted', async () => {
  const d = await migrated();
  const { state, run } = await open(d);
  await run(addLine(line({ climb: { kind: 'route', routeId: R.kalipay }, pitchLabel: 'P1' })));
  const whole = await run(addLine(line({ climb: { kind: 'route', routeId: R.kalipay } })));
  expect([state().routeTicks.sends.length, state().routeTicks.partials.length]).toEqual([1, 0]);

  await run(deleteLine(whole.put.logs[0]!.id));
  expect([state().routeTicks.sends.length, state().routeTicks.partials.length]).toEqual([0, 1]);
});

it('removes a visit, a climb and marks, and undoes an add', async () => {
  const d = await migrated();
  const { run } = await open(d);
  const visit = await run(addVisit({ cragId: 'poog', dateIso: '2026-12-01' }));
  const added = await run(addLine(line({ climb: custom, project: true })));
  await run(undoAdd(added));
  expect((await getJournal(d)).climbs).toEqual([]);

  const gone = await run(deleteSession(visit.put.sessions[0]!.id));
  await run(markProject({ kind: 'route', routeId: R.kalipay }, '2026-12-09'));
  await run(unmarkProject(`route:${R.kalipay}`));
  await run(deleteClimb(`route:${R.kalipay}`));
  await run(restore(gone));
  const journal = await getJournal(d);
  expect([journal.sessions.length, journal.climbs.length, journal.projectMarks.length]).toEqual([1, 0, 0]);
});

it('leaves state and database alone when a write fails or a command refuses', async () => {
  const d = await migrated();
  const { state, run } = await open(d);
  await run(addLine(line()));
  const before = state().journal;
  const stored = await getJournal(d);
  await d.execAsync("CREATE TRIGGER full BEFORE INSERT ON project_marks BEGIN SELECT RAISE(ABORT, 'disk full'); END");

  // The new climb and line are written first, so this also shows they are rolled back.
  await expect(state().edit(addLine(line({ climb: custom, project: true })))).rejects.toThrow('disk full');
  await expect(state().edit(addLine(line({ tries: 0 })))).rejects.toThrow('Tries must be 1 or more');
  await expect(state().edit(deleteLine('nope'))).rejects.toThrow('no longer exists');
  expect(state().journal).toBe(before);
  expect(await getJournal(d)).toEqual(stored);
});

it('never overwrites a record that took the ID before Undo', async () => {
  const d = await migrated();
  await importRecords(d, toJournal(legacy));
  const { state, run } = await open(d);
  const change = await run(deleteLine('flash'));
  const other = { ...legacy.ticks.find((t) => t.id === 'flash')!, betaNotes: 'other' };
  await importRecords(d, toJournal({ ticks: [other], entries: [] }));
  const stored = await getJournal(d);

  await expect(state().edit(restore(change))).rejects.toThrow('A different record now has this ID.');
  expect(await getJournal(d)).toEqual(stored);
});

describe('loading', () => {
  it('reports a failed first read and recovers on retry', async () => {
    const d = await migrated();
    await importRecords(d, toJournal(legacy));
    const read = d.getAllAsync.bind(d);
    let broken = true;
    d.getAllAsync = (async (sql: string) => {
      if (broken && sql.includes('FROM climb_logs')) throw new Error('read failed');
      return read(sql);
    }) as SQLiteDatabase['getAllAsync'];

    const state = await mount(d);
    await waitFor(() => expect(state().loadError).toBe('Could not load your logbook.'));
    expect(state().ready).toBe(false);

    broken = false;
    await act(() => state().reloadAll());
    expect(state()).toMatchObject({ ready: true, loadError: null });
    expect(state().journal.logs.length).toBeGreaterThan(0);
  });

  it('shares one read between calls made while it runs', async () => {
    const d = await migrated();
    const { state } = await open(d);
    const reads = jest.spyOn(d, 'getAllAsync');
    await act(async () => {
      await Promise.all([state().reloadAll(), state().reloadAll()]);
    });
    expect(reads).toHaveBeenCalledTimes(5); // each table once (4 journal + gym_sessions)
  });

  it('keeps a line saved while the first read is still running', async () => {
    const d = await migrated();
    const state = await mount(d);
    await act(async () => {
      await state().edit(addLine(line()));
    });
    await waitFor(() => expect(state().ready).toBe(true));
    expect(state().journal.logs).toHaveLength(1);
  });

  it('recovers full journal state if edit succeeds after a failed first read on a non-empty DB', async () => {
    const d = await migrated();
    await importRecords(d, toJournal(legacy));
    const read = d.getAllAsync.bind(d);
    let broken = true;
    d.getAllAsync = (async (sql: string) => {
      if (broken && sql.includes('FROM climb_logs')) throw new Error('read failed');
      return read(sql);
    }) as SQLiteDatabase['getAllAsync'];

    const state = await mount(d);
    await waitFor(() => expect(state().loadError).toBe('Could not load your logbook.'));
    broken = false;

    // Adding a line to an existing route climb must pull the full journal so datedLogs never crashes.
    const existingRouteId = legacy.ticks[0]!.routeId;
    await act(async () => {
      await state().edit(addLine(line({ climb: { kind: 'route', routeId: existingRouteId } })));
    });
    expect(state().ready).toBe(true);
    expect(state().loadError).toBeNull();
    expect(state().journal.climbs.some((c) => c.routeId === existingRouteId)).toBe(true);
  });

  it('keeps a change queued behind an import that fails', async () => {
    const d = await migrated();
    const { state } = await open(d);
    await failInsert(d, 'climbs', 'route:bad');
    await act(async () => {
      const results = await Promise.allSettled([
        importRecords(d, toJournal({ ticks: [{ ...legacy.ticks[0]!, routeId: 'bad' }], entries: [] })),
        state().edit(addLine(line())),
      ]);
      expect(results.map((r) => r.status)).toEqual(['rejected', 'fulfilled']);
    });
    expect((await getJournal(d)).logs).toHaveLength(1);
  });
});
