/**
 * Runs the real SQL in src/lib/tick-db.ts against Node's built-in SQLite,
 * wrapped in the small slice of the expo-sqlite async API that tick-db uses.
 */
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as db from '../../src/lib/tick-db';
import type { TickEntry } from '../../src/data/schema';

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
