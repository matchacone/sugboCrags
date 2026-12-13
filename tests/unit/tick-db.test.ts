/**
 * Runs the real SQL in src/lib/tick-db.ts against Node's built-in SQLite,
 * wrapped in the small slice of the expo-sqlite async API that tick-db uses.
 */
import { DatabaseSync } from 'node:sqlite';
import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as db from '../../src/lib/tick-db';
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import { AppStateProvider, useAppState } from '../../src/state/AppState';
import type { TickEntry } from '../../src/data/schema';

let mockSqlite: SQLiteDatabase;
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockSqlite }));

function nodeDb(): SQLiteDatabase {
  const raw = new DatabaseSync(':memory:');
  const api = {
    execAsync: async (sql: string) => void raw.exec(sql),
    runAsync: async (sql: string, ...p: unknown[]) => raw.prepare(sql).run(...(p as never[])),
    getAllAsync: async (sql: string, ...p: unknown[]) => raw.prepare(sql).all(...(p as never[])),
    getFirstAsync: async (sql: string, ...p: unknown[]) => raw.prepare(sql).get(...(p as never[])) ?? null,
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
  };
  return api as unknown as SQLiteDatabase;
}

const tick = (id: string, routeId: string, style: TickEntry['style'], extra: Partial<TickEntry> = {}): TickEntry => ({
  id, routeId, style, dateIso: '2026-12-09', createdAt: '2026-12-09T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z', ...extra,
});

test('migrates, then CRUD across styles and pitches', async () => {
  const d = nodeDb();
  await db.migrateDbIfNeeded(d);
  await db.migrateDbIfNeeded(d); // idempotent
  for (const [i, s] of (['onsight', 'flash', 'redpoint', 'pinkpoint', 'toprope', 'project'] as const).entries()) {
    await db.addTick(d, tick(String(i), 'r1', s));
  }
  await db.addTick(d, tick('p2', 'r2', 'redpoint', { pitchLabel: 'P2', stars: 4, betaNotes: 'crux at 3rd bolt' }));
  expect(await db.getAllTicks(d)).toHaveLength(7);
  expect((await db.getTicksByRoute(d, 'r1')).map((t) => t.style).sort()).toEqual(
    ['flash', 'onsight', 'pinkpoint', 'project', 'redpoint', 'toprope'],
  );
  const [p2] = await db.getTicksByRoute(d, 'r2');
  expect(p2).toMatchObject({ pitchLabel: 'P2', stars: 4, betaNotes: 'crux at 3rd bolt' });

  await db.updateTick(d, { ...p2!, style: 'flash' });
  expect((await db.getTicksByRoute(d, 'r2'))[0]?.style).toBe('flash');

  await db.deleteTick(d, 'p2'); // undo path
  expect(await db.getTicksByRoute(d, 'r2')).toHaveLength(0);
});

test('batch import is atomic and preferences upsert', async () => {
  const d = nodeDb();
  await db.migrateDbIfNeeded(d);
  await db.addTicks(d, [tick('a', 'r1', 'flash'), tick('b', 'r1', 'redpoint')]);
  await expect(db.addTicks(d, [tick('c', 'r1', 'flash'), tick('a', 'r1', 'flash')])).rejects.toThrow();
  expect((await db.getAllTicks(d)).map((t) => t.id).sort()).toEqual(['a', 'b']);

  await db.setPreference(d, 'grade_system', 'YDS');
  await db.setPreference(d, 'grade_system', 'FR');
  expect(await db.getPreference(d, 'grade_system')).toBe('FR');
  expect(await db.getPreference(d, 'missing')).toBeNull();
});

/** The real AppState over the real SQL: what an import does in the app. */
describe('backup import', () => {
  const stamp = '2026-12-09T00:00:00.000Z';
  const made = (id: string, extra: Partial<TickEntry> = {}) =>
    tick(id, 'r1', 'flash', { createdAt: stamp, updatedAt: stamp, ...extra });
  const read = (ticks: TickEntry[]) => parseBackup(JSON.stringify(buildExport({ ticks, entries: [] }, 'FR'))).ticks;
  const ids = async () => (await db.getAllTicks(mockSqlite)).map((t) => t.id).sort();

  async function store() {
    mockSqlite = nodeDb();
    await db.migrateDbIfNeeded(mockSqlite);
    const wrapper = ({ children }: { children: ReactNode }) => createElement(AppStateProvider, null, children);
    const view = await renderHook(() => useAppState(), { wrapper });
    await waitFor(() => expect(view.result.current.ready).toBe(true));
    const importTicks = async (ticks: TickEntry[]) => {
      let added = 0;
      await act(async () => {
        added = await view.result.current.importTicks(ticks);
      });
      return added;
    };
    return { ...view, importTicks };
  }

  it('keeps the record on the device when the backup has the same ID', async () => {
    const { importTicks } = await store();
    await db.addTick(mockSqlite, made('a', { betaNotes: 'on device' }));
    expect(await importTicks(read([made('a', { betaNotes: 'from file', style: 'onsight' }), made('b')]))).toBe(1);
    const saved = await db.getAllTicks(mockSqlite);
    expect(saved.find((t) => t.id === 'a')).toMatchObject({ betaNotes: 'on device', style: 'flash' });
    expect(await ids()).toEqual(['a', 'b']);
  });

  it('adds nothing when the same backup is imported again', async () => {
    const { importTicks, result } = await store();
    const backup = read([made('a'), made('b'), made('a')]);
    expect(await importTicks(backup)).toBe(2);
    expect(await importTicks(backup)).toBe(0);
    expect(await ids()).toEqual(['a', 'b']);
    expect(result.current.ticks).toHaveLength(2);
  });

  it('rolls back every new tick when the database fails part way', async () => {
    const { result } = await store();
    await db.addTick(mockSqlite, made('old'));
    await mockSqlite.execAsync(
      "CREATE TRIGGER fail BEFORE INSERT ON ticks WHEN NEW.id = 'c' BEGIN SELECT RAISE(ABORT, 'disk full'); END",
    );
    await expect(result.current.importTicks(read([made('b'), made('c'), made('d')]))).rejects.toThrow('disk full');
    expect(await ids()).toEqual(['old']);
  });

  it('round-trips what the database holds through an export', async () => {
    await store();
    await db.addTick(mockSqlite, made('full', { pitchLabel: 'P2', stars: 4, perceivedGradeFr: '6a', betaNotes: 'crux' }));
    await db.addTick(mockSqlite, made('plain', { routeId: 'removed-route' }));
    // Both ticks share a date and time, so compare by ID rather than by database order.
    const byId = async () => (await db.getAllTicks(mockSqlite)).sort((x, y) => x.id.localeCompare(y.id));
    const before = await byId();
    const backup = read(before);

    const newPhone = await store(); // an empty database
    expect(await newPhone.importTicks(backup)).toBe(2);
    expect(await byId()).toEqual(before);
  });
});
