/**
 * Offline-safe Supabase client factory using SQLite `preferences` for session storage.
 * When EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is unset,
 * returns `null` so the app stays 100% offline with zero network calls.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';
import { queued } from './db-queue';

const AUTH_PREFIX = 'supabase.auth:';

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
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}
