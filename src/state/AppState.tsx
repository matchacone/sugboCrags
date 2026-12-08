import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { TickEntry } from '../data/schema';
import * as db from '../lib/tick-db';
import { newTickId, projectRouteIds, sentRouteIds, ticksToImport } from '../lib/ticks';

/**
 * Ticks only. Theme and grade system live in ThemeProvider (single source of truth).
 */
export interface AppState {
  ready: boolean;
  ticks: TickEntry[];
  sent: Set<string>;
  projects: Set<string>;
  /** Saves a tick and returns it (for the Undo toast). */
  logTick: (t: Omit<TickEntry, 'id' | 'createdAt' | 'updatedAt'>) => Promise<TickEntry>;
  removeTick: (id: string) => Promise<void>;
  /** Merges ticks by id (backup import, or undoing a delete); returns how many were new. */
  importTicks: (incoming: TickEntry[]) => Promise<number>;
}

/** Exported so tests can provide a fake store without SQLite. */
export const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [ticks, setTicks] = useState<TickEntry[]>([]);

  const reload = useCallback(async () => setTicks(await db.getAllTicks(sqlite)), [sqlite]);

  useEffect(() => {
    void (async () => {
      await reload();
      setReady(true);
    })();
  }, [reload]);

  const value = useMemo<AppState>(
    () => ({
      ready,
      ticks,
      sent: sentRouteIds(ticks),
      projects: projectRouteIds(ticks),
      logTick: async (input) => {
        const now = new Date().toISOString();
        const tick: TickEntry = { ...input, id: newTickId(), createdAt: now, updatedAt: now };
        await db.addTick(sqlite, tick);
        await reload();
        return tick;
      },
      removeTick: async (id) => {
        await db.deleteTick(sqlite, id);
        setTicks((prev) => prev.filter((t) => t.id !== id));
      },
      importTicks: async (incoming) => {
        const current = await db.getAllTicks(sqlite);
        const fresh = ticksToImport(current, incoming);
        if (fresh.length) await db.addTicks(sqlite, fresh);
        await reload();
        return fresh.length;
      },
    }),
    [ready, ticks, sqlite, reload],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(AppStateContext);
  if (!v) throw new Error('useAppState must be used inside <AppStateProvider>');
  return v;
}
