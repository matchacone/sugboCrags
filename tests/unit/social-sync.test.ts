import type { SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  countFailedOutbox,
  countPendingOutbox,
  enqueueOutbox,
  flushSyncOutbox,
  getPendingOutbox,
  MAX_OUTBOX_ATTEMPTS,
  retryFailedOutbox,
} from '../../src/lib/social-sync';
import { completeAuthFromUrl, isSupabaseConfigured } from '../../src/lib/supabase';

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
      } else if (sql.includes('SET attempts = 0')) {
        const minAttempts = args[0] as number;
        for (const r of rows) {
          if (r.attempts >= minAttempts) {
            r.attempts = 0;
            r.last_error = null;
          }
        }
      } else if (sql.includes('UPDATE sync_outbox')) {
        const target = rows.find((r) => r.id === args[1]);
        if (target) {
          target.attempts += 1;
          target.last_error = args[0] as string;
        }
      }
      return { changes: 1 };
    },
    getFirstAsync: async (sql: string, ...args: unknown[]) => {
      if (sql.includes('COUNT(*)') && sql.includes('attempts <')) {
        const max = args[0] as number;
        return { n: rows.filter((r) => r.attempts < max).length };
      }
      if (sql.includes('COUNT(*)') && sql.includes('attempts >=')) {
        const min = args[0] as number;
        return { n: rows.filter((r) => r.attempts >= min).length };
      }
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
    expect(result).toEqual({ synced: 2, failed: 0, remaining: 0, deadLetter: 0 });
    expect(rows).toHaveLength(0);
    expect(upsert).toHaveBeenCalledWith({ id: 'gym-1', gym_name: 'Rock On' });
    expect(eq1).toHaveBeenCalledWith('follower_id', 'viewer-1');
    expect(eq2).toHaveBeenCalledWith('following_id', 'user-2');
  });

  it('separates dead-letter rows from pending count, supports retry, and stops early when offline', async () => {
    const { db, rows } = makeFakeDb();
    await enqueueOutbox(db, 'gym_sessions', 'gym-2', 'upsert', { id: 'gym-2' });
    await enqueueOutbox(db, 'gym_sessions', 'gym-3', 'upsert', { id: 'gym-3' });

    const fakeClient = {
      auth: { getUser: async () => ({ data: { user: { id: 'viewer-1' } } }) },
      from: jest.fn(() => ({ upsert: async () => ({ error: { message: 'offline' } }) })),
    } as unknown as SupabaseClient;

    // First offline flush fails row 0 and aborts before burning attempts on row 1.
    const first = await flushSyncOutbox(db, fakeClient);
    expect(first).toEqual({ synced: 0, failed: 1, remaining: 2, deadLetter: 0 });
    expect(rows[0]!.attempts).toBe(1);
    expect(rows[1]!.attempts).toBe(0);

    for (let i = 1; i < MAX_OUTBOX_ATTEMPTS; i++) {
      await flushSyncOutbox(db, fakeClient);
    }

    expect(rows[0]!.attempts).toBe(MAX_OUTBOX_ATTEMPTS);
    expect(rows[0]!.last_error).toBe('offline');
    expect(await countPendingOutbox(db)).toBe(1);
    expect(await countFailedOutbox(db)).toBe(1);

    await retryFailedOutbox(db);
    expect(await countFailedOutbox(db)).toBe(0);
    expect(await countPendingOutbox(db)).toBe(2);
  });

  it('completes magic-link auth URLs for both PKCE codes and hash token pairs', async () => {
    const exchangeCodeForSession = jest.fn(async () => ({ error: null }));
    const setSession = jest.fn(async () => ({ error: null }));
    const fakeClient = {
      auth: { exchangeCodeForSession, setSession },
    } as unknown as SupabaseClient;

    expect(await completeAuthFromUrl(fakeClient, 'sugbocrags://account?code=pkce-123')).toBe(true);
    expect(exchangeCodeForSession).toHaveBeenCalledWith('pkce-123');

    expect(
      await completeAuthFromUrl(
        fakeClient,
        'sugbocrags://account#access_token=at-1&refresh_token=rt-2&type=magiclink',
      ),
    ).toBe(true);
    expect(setSession).toHaveBeenCalledWith({ access_token: 'at-1', refresh_token: 'rt-2' });

    expect(await completeAuthFromUrl(fakeClient, 'sugbocrags://account')).toBe(false);
  });
});
