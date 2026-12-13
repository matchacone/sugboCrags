import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * One database operation at a time. expo-sqlite shares one connection and withTransactionAsync is
 * not exclusive: anything run while a transaction is open joins it, would be undone by its ROLLBACK,
 * and a second BEGIN would end it early.
 *
 * Never call `queued` or `transaction` from inside a task: it would wait for itself. Transaction
 * bodies use the unqueued insert and select functions.
 */
let last: Promise<unknown> = Promise.resolve();

export function queued<T>(task: () => Promise<T>): Promise<T> {
  const run = last.then(task);
  last = run.catch(() => {}); // a failure must not stop the operations waiting behind it
  return run;
}

export const transaction = (db: SQLiteDatabase, task: () => Promise<void>): Promise<void> =>
  queued(() => db.withTransactionAsync(task));
