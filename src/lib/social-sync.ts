/**
 * Offline-first sync outbox helpers backed by the SQLite v4 `sync_outbox` table.
 * Mutations enqueue locally with zero network dependency and flush idempotently
 * when a signed-in Supabase client is configured and online.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';
import { queued } from './db-queue';
import { newTickId } from './ticks';

export type OutboxOp = 'upsert' | 'delete';

export type SyncTableName =
  | 'profiles'
  | 'follows'
  | 'user_blocks'
  | 'content_reports'
  | 'outdoor_sessions'
  | 'climbs'
  | 'climb_logs'
  | 'project_marks'
  | 'gym_sessions'
  | 'activity_kudos'
  | 'activity_comments';

const ALLOWED_TABLES = new Set<SyncTableName>([
  'profiles',
  'follows',
  'user_blocks',
  'content_reports',
  'outdoor_sessions',
  'climbs',
  'climb_logs',
  'project_marks',
  'gym_sessions',
  'activity_kudos',
  'activity_comments',
]);

export const MAX_OUTBOX_ATTEMPTS = 5;
const OUTBOX_BATCH_SIZE = 50;

export interface OutboxEntry {
  id: string;
  tableName: SyncTableName;
  recordId: string;
  op: OutboxOp;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError: string | null;
}

interface OutboxRow {
  id: string;
  table_name: string;
  record_id: string;
  op: string;
  payload_json: string;
  created_at: string;
  attempts: number;
  last_error: string | null;
}

export function enqueueOutbox(
  db: SQLiteDatabase,
  tableName: SyncTableName,
  recordId: string,
  op: OutboxOp,
  payload: Record<string, unknown>,
  now = new Date(),
): Promise<string> {
  if (!ALLOWED_TABLES.has(tableName)) {
    return Promise.reject(new Error(`Unsupported sync table: ${tableName}`));
  }
  const id = newTickId();
  return queued(async () => {
    await db.runAsync(
      `INSERT INTO sync_outbox (id, table_name, record_id, op, payload_json, created_at, attempts, last_error)
       VALUES (?, ?, ?, ?, ?, ?, 0, NULL)`,
      id,
      tableName,
      recordId,
      op,
      JSON.stringify(payload),
      now.toISOString(),
    );
    return id;
  });
}

/** Counts retryable pending outbox items (attempts < MAX_OUTBOX_ATTEMPTS). */
export function countPendingOutbox(db: SQLiteDatabase): Promise<number> {
  return queued(async () => {
    const row = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM sync_outbox WHERE attempts < ?',
      MAX_OUTBOX_ATTEMPTS,
    );
    return row?.n ?? 0;
  });
}

/** Counts dead-letter outbox items that exhausted MAX_OUTBOX_ATTEMPTS. */
export function countFailedOutbox(db: SQLiteDatabase): Promise<number> {
  return queued(async () => {
    const row = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM sync_outbox WHERE attempts >= ?',
      MAX_OUTBOX_ATTEMPTS,
    );
    return row?.n ?? 0;
  });
}

/** Resets dead-letter rows so the next flush retries them. */
export function retryFailedOutbox(db: SQLiteDatabase): Promise<void> {
  return queued(async () => {
    await db.runAsync(
      'UPDATE sync_outbox SET attempts = 0, last_error = NULL WHERE attempts >= ?',
      MAX_OUTBOX_ATTEMPTS,
    );
  });
}

export function getPendingOutbox(db: SQLiteDatabase, limit = OUTBOX_BATCH_SIZE): Promise<OutboxEntry[]> {
  return queued(async () => {
    const rows = await db.getAllAsync<OutboxRow>(
      `SELECT id, table_name, record_id, op, payload_json, created_at, attempts, last_error
       FROM sync_outbox
       WHERE attempts < ?
       ORDER BY created_at ASC, id ASC
       LIMIT ?`,
      MAX_OUTBOX_ATTEMPTS,
      limit,
    );
    return rows
      .filter((r) => ALLOWED_TABLES.has(r.table_name as SyncTableName))
      .map((r) => {
        let payload: Record<string, unknown> = {};
        try {
          const parsed = JSON.parse(r.payload_json);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            payload = parsed as Record<string, unknown>;
          }
        } catch {
          payload = {};
        }
        return {
          id: r.id,
          tableName: r.table_name as SyncTableName,
          recordId: r.record_id,
          op: r.op === 'delete' ? 'delete' : 'upsert',
          payload,
          createdAt: r.created_at,
          attempts: r.attempts,
          lastError: r.last_error,
        };
      });
  });
}

export function removeOutboxEntry(db: SQLiteDatabase, id: string): Promise<void> {
  return queued(async () => {
    await db.runAsync('DELETE FROM sync_outbox WHERE id = ?', id);
  });
}

export function recordOutboxFailure(db: SQLiteDatabase, id: string, message: string): Promise<void> {
  return queued(async () => {
    await db.runAsync(
      'UPDATE sync_outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?',
      message.slice(0, 300),
      id,
    );
  });
}

export interface FlushResult {
  synced: number;
  failed: number;
  remaining: number;
  deadLetter: number;
}

const TRANSPORT_ERROR_RE = /offline|network|failed to fetch|fetch failed|timed? ?out|econn|enotfound|jwt|unauthorized/i;

function isTransportOrAuthError(message: string): boolean {
  return TRANSPORT_ERROR_RE.test(message);
}

/**
 * Flushes pending local mutations to Supabase for the currently authenticated user.
 * Paginates across batches and stops early on network/auth errors so offline retries
 * do not burn retry counts across the entire queue.
 */
export async function flushSyncOutbox(db: SQLiteDatabase, client: SupabaseClient): Promise<FlushResult> {
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) {
    return {
      synced: 0,
      failed: 0,
      remaining: await countPendingOutbox(db),
      deadLetter: await countFailedOutbox(db),
    };
  }

  let synced = 0;
  let failed = 0;
  let aborted = false;

  while (!aborted) {
    const pending = await getPendingOutbox(db, OUTBOX_BATCH_SIZE);
    if (pending.length === 0) break;

    let batchSynced = 0;
    for (const item of pending) {
      try {
        const table = client.from(item.tableName);
        if (item.op === 'delete') {
          const { error } =
            item.tableName === 'follows'
              ? await table
                  .delete()
                  .eq('follower_id', userData.user.id)
                  .eq('following_id', item.recordId)
              : item.tableName === 'user_blocks'
                ? await table
                    .delete()
                    .eq('blocker_id', userData.user.id)
                    .eq('blocked_id', item.recordId)
                : item.tableName === 'activity_kudos'
                  ? await table
                      .delete()
                      .eq('user_id', userData.user.id)
                      .eq('activity_id', item.recordId)
                  : await table.delete().eq('id', item.recordId);
          if (error) throw new Error(error.message);
        } else {
          const { error } = await table.upsert(item.payload);
          if (error) throw new Error(error.message);
        }
        await removeOutboxEntry(db, item.id);
        synced += 1;
        batchSynced += 1;
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Sync failed';
        failed += 1;
        await recordOutboxFailure(db, item.id, msg);
        if (isTransportOrAuthError(msg)) {
          aborted = true;
          break;
        }
      }
    }

    if (batchSynced === 0 || pending.length < OUTBOX_BATCH_SIZE) break;
  }

  return {
    synced,
    failed,
    remaining: await countPendingOutbox(db),
    deadLetter: await countFailedOutbox(db),
  };
}
