/**
 * Offline-safe Supabase client factory using SQLite `preferences` for session storage.
 * When EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is unset,
 * returns `null` so the app stays 100% offline with zero network calls.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';
import { queued } from './db-queue';

const AUTH_PREFIX = 'supabase.auth:';
export const MAGIC_LINK_REDIRECT_URL = 'sugbocrags://account';

const clientCache = new WeakMap<SQLiteDatabase, { key: string; client: SupabaseClient }>();

export function getSupabaseConfig(): { url: string; publishableKey: string } | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function createSQLiteAuthStorage(db: SQLiteDatabase) {
  return {
    getItem: (key: string): Promise<string | null> =>
      queued(async () => {
        const row = await db.getFirstAsync<{ value: string }>(
          'SELECT value FROM preferences WHERE key = ?',
          `${AUTH_PREFIX}${key}`,
        );
        return row?.value ?? null;
      }),
    setItem: (key: string, value: string): Promise<void> =>
      queued(async () => {
        await db.runAsync(
          'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          `${AUTH_PREFIX}${key}`,
          value,
        );
      }),
    removeItem: (key: string): Promise<void> =>
      queued(async () => {
        await db.runAsync('DELETE FROM preferences WHERE key = ?', `${AUTH_PREFIX}${key}`);
      }),
  };
}

export function createSupabaseClient(db: SQLiteDatabase): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) return null;
  return createClient(config.url, config.publishableKey, {
    auth: {
      storage: createSQLiteAuthStorage(db),
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Returns a cached Supabase client for the given SQLite connection and env config,
 * preventing duplicate GoTrueClient instances and leaked refresh timers across sheet opens.
 */
export function getSupabaseClient(db: SQLiteDatabase): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) return null;
  const key = `${config.url}|${config.publishableKey}`;
  const cached = clientCache.get(db);
  if (cached && cached.key === key) return cached.client;
  const client = createSupabaseClient(db);
  if (client) clientCache.set(db, { key, client });
  return client;
}

/**
 * Completes a Supabase Email Magic Link / PKCE callback URL (`sugbocrags://account?code=...`
 * or `#access_token=...&refresh_token=...`). Returns true if auth params were found and processed.
 */
export async function completeAuthFromUrl(client: SupabaseClient, url: string): Promise<boolean> {
  const queryStart = url.indexOf('?');
  const hashStart = url.indexOf('#');
  const queryStr =
    queryStart >= 0
      ? url.slice(queryStart + 1, hashStart >= 0 && hashStart > queryStart ? hashStart : undefined)
      : '';
  const hashStr = hashStart >= 0 ? url.slice(hashStart + 1) : '';

  const queryParams = new URLSearchParams(queryStr);
  const code = queryParams.get('code');
  if (code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw new Error(error.message);
    return true;
  }

  const hashParams = new URLSearchParams(hashStr);
  const accessToken = hashParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw new Error(error.message);
    return true;
  }

  return false;
}
