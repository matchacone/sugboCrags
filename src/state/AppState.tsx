import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { LogEntry, LogEntryInput, TickEntry } from '../data/schema';
import * as db from '../lib/tick-db';
import * as logDb from '../lib/log-db';
import { createLogEntry, newestFirst, reviseLogEntry } from '../lib/log-entries';
import { newTickId, projectRouteIds, sentRouteIds, ticksToImport } from '../lib/ticks';

/**
 * Ticks and log entries. Theme and grade system live in ThemeProvider (single source of truth).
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
  /** Visits and personal climbs, newest date first. */
  logEntries: LogEntry[];
  addLogEntry: (input: LogEntryInput) => Promise<LogEntry>;
  /** Replaces the editable fields of an entry; rejects if it no longer exists. */
  updateLogEntry: (id: string, input: LogEntryInput) => Promise<LogEntry>;
  removeLogEntry: (id: string) => Promise<void>;
}

/** Exported so tests can provide a fake store without SQLite. */
export const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [ticks, setTicks] = useState<TickEntry[]>([]);
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);

  const reload = useCallback(async () => setTicks(await db.getAllTicks(sqlite)), [sqlite]);
  const reloadLog = useCallback(async () => setLogEntries(await logDb.getAllLogEntries(sqlite)), [sqlite]);

  // After a successful write, take the entry itself: re-reading could fail and report a saved entry as lost.
  const keepInState = useCallback(
    (entry: LogEntry) => setLogEntries((prev) => [entry, ...prev.filter((e) => e.id !== entry.id)].sort(newestFirst)),
    [],
  );

  useEffect(() => {
    void (async () => {
      await reload();
      await reloadLog();
      setReady(true);
    })();
  }, [reload, reloadLog]);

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
      logEntries,
      addLogEntry: async (input) => {
        const entry = createLogEntry(input);
        await logDb.addLogEntry(sqlite, entry);
        keepInState(entry);
        return entry;
      },
      updateLogEntry: async (id, input) => {
        const current = await logDb.getLogEntry(sqlite, id);
        if (!current) throw new Error('That log entry no longer exists.');
        const entry = reviseLogEntry(current, input);
        await logDb.updateLogEntry(sqlite, entry);
        keepInState(entry);
        return entry;
      },
      removeLogEntry: async (id) => {
        await logDb.deleteLogEntry(sqlite, id);
        setLogEntries((prev) => prev.filter((e) => e.id !== id));
      },
    }),
    [ready, ticks, logEntries, sqlite, reload, keepInState],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(AppStateContext);
  if (!v) throw new Error('useAppState must be used inside <AppStateProvider>');
  return v;
}
