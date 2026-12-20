import type { SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  countPendingOutbox,
  enqueueOutbox,
  flushSyncOutbox,
  getPendingOutbox,
  MAX_OUTBOX_ATTEMPTS,
} from '../../src/lib/social-sync';
import { isSupabaseConfigured } from '../../src/lib/supabase';

interface Row {
  id: string;
  table_name: string;
  record_id: string;
  op: string;
  payload_json: string;
  created_at: string;
  attempts: number;
  last_error: string | null;
}

function makeFakeDb() {
  const rows: Row[] = [];
  const db = {
    runAsync: async (sql: string, ...args: unknown[]) => {
      if (sql.includes('INSERT INTO sync_outbox')) {
        rows.push({
          id: args[0] as string,
          table_name: args[1] as string,
          record_id: args[2] as string,
          op: args[3] as string,
          payload_json: args[4] as string,
          created_at: args[5] as string,
          attempts: 0,
          last_error: null,
        });
      } else if (sql.includes('DELETE FROM sync_outbox')) {
        const idx = rows.findIndex((r) => r.id === args[0]);
        if (idx >= 0) rows.splice(idx, 1);
      } else if (sql.includes('UPDATE sync_outbox')) {
        const target = rows.find((r) => r.id === args[1]);
        if (target) {
          target.attempts += 1;
          target.last_error = args[0] as string;
        }
      }
      return { changes: 1 };
    },
    getFirstAsync: async (sql: string) => {
      if (sql.includes('COUNT(*)')) return { n: rows.length };
      return null;
    },
    getAllAsync: async (_sql: string, maxAttempts: number, limit: number) =>
      rows.filter((r) => r.attempts < maxAttempts).slice(0, limit),
  };
  return { db: db as unknown as SQLiteDatabase, rows };
}

describe('social-sync outbox', () => {
  it('reports Supabase unconfigured when env vars are unset', () => {
    const prevUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    expect(isSupabaseConfigured()).toBe(false);
    if (prevUrl) process.env.EXPO_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey) process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  });

  it('enqueues, flushes upserts/deletes, and clears synced items', async () => {
    const { db, rows } = makeFakeDb();
    await enqueueOutbox(db, 'gym_sessions', 'gym-1', 'upsert', { id: 'gym-1', gym_name: 'Rock On' });
    await enqueueOutbox(db, 'follows', 'user-2', 'delete', {});

    expect(await countPendingOutbox(db)).toBe(2);
    expect((await getPendingOutbox(db)).map((r) => r.tableName)).toEqual(['gym_sessions', 'follows']);

    const upsert = jest.fn(async () => ({ error: null }));
    const eq2 = jest.fn(async () => ({ error: null }));
    const eq1 = jest.fn(() => ({ eq: eq2 }));
    const del = jest.fn(() => ({ eq: eq1 }));
    const fakeClient = {
      auth: { getUser: async () => ({ data: { user: { id: 'viewer-1' } } }) },
      from: jest.fn(() => ({ upsert, delete: del })),
    } as unknown as SupabaseClient;

    const result = await flushSyncOutbox(db, fakeClient);
    expect(result).toEqual({ synced: 2, failed: 0, remaining: 0 });
    expect(rows).toHaveLength(0);
    expect(upsert).toHaveBeenCalledWith({ id: 'gym-1', gym_name: 'Rock On' });
    expect(eq1).toHaveBeenCalledWith('follower_id', 'viewer-1');
    expect(eq2).toHaveBeenCalledWith('following_id', 'user-2');
  });

  it('keeps failed entries and stops retrying after MAX_OUTBOX_ATTEMPTS', async () => {
    const { db, rows } = makeFakeDb();
    await enqueueOutbox(db, 'gym_sessions', 'gym-2', 'upsert', { id: 'gym-2' });

    const fakeClient = {
      auth: { getUser: async () => ({ data: { user: { id: 'viewer-1' } } }) },
      from: jest.fn(() => ({ upsert: async () => ({ error: { message: 'offline' } }) })),
    } as unknown as SupabaseClient;

    for (let i = 0; i < MAX_OUTBOX_ATTEMPTS; i++) {
      await flushSyncOutbox(db, fakeClient);
    }

    expect(rows[0]!.attempts).toBe(MAX_OUTBOX_ATTEMPTS);
    expect(rows[0]!.last_error).toBe('offline');
    expect(await getPendingOutbox(db)).toHaveLength(0);
  });
});
