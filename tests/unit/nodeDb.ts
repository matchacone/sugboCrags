import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * expo-sqlite's async API over Node's built-in SQLite, so the real SQL runs. This is a stand-in:
 * it cannot show how expo-sqlite behaves on a phone.
 */
export function nodeDb(path = ':memory:'): SQLiteDatabase {
  const raw = new DatabaseSync(path);
  const execAsync = async (sql: string) => void raw.exec(sql);
  return {
    closeAsync: async () => raw.close(),
    execAsync,
    runAsync: async (sql: string, ...p: (string | number | null)[]) => raw.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: (string | number | null)[]) => raw.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: (string | number | null)[]) => raw.prepare(sql).get(...p) ?? null,
    // The same order of calls as expo-sqlite's own method, with BEGIN inside the try.
    withTransactionAsync: async (task: () => Promise<void>) => {
      try {
        await execAsync('BEGIN');
        await task();
        await execAsync('COMMIT');
      } catch (e) {
        try {
          await execAsync('ROLLBACK');
        } catch {
          // Nothing to roll back; keep the first error.
        }
        throw e;
      }
    },
  } as unknown as SQLiteDatabase;
}

/** Makes inserting one particular ID fail, as a full disk would part way through an import. */
export const failInsert = (db: SQLiteDatabase, table: 'sessions' | 'climbs' | 'climb_logs' | 'project_marks', id: string) =>
  db.execAsync(
    `CREATE TRIGGER fail_${table} BEFORE INSERT ON ${table} WHEN NEW.id = '${id}' BEGIN SELECT RAISE(ABORT, 'disk full'); END`,
  );
