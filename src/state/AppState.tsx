import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { Journal } from '../data/schema';
import { importRecords, readRecords, type ImportResult } from '../lib/backup-db';
import { deriveRouteTicks, type RouteTicks } from '../lib/journal';
import * as journalDb from '../lib/journal-db';
import type { Change, Command } from '../lib/journal-edit';
import { emptyJournal } from '../lib/journal-merge';

/**
 * The logbook journal and the ways to change it.
 * Theme and grade system live in ThemeProvider (single source of truth).
 */
export interface AppState {
  /** True once the journal has been read. */
  ready: boolean;
  /** Set when that read failed; reloadAll retries. */
  loadError: string | null;
  reloadAll: () => Promise<void>;
  journal: Journal;
  /** Route ticks, derived from the journal. */
  routeTicks: RouteTicks;
  sent: Set<string>;
  projects: Set<string>;
  /** Applies one change in one transaction; rejects without writing anything. */
  edit: (command: Command) => Promise<Change>;
  /** The journal read from the database now, for Export. */
  readBackup: () => Promise<Journal>;
  /** Adds a parsed backup in one transaction; records already here are kept. */
  importBackup: (journal: Journal) => Promise<ImportResult>;
}

/** Exported so tests can provide a fake store without SQLite. */
export const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loading = useRef<Promise<void> | null>(null);
  // After a write, its records go straight in: re-reading could fail and report a saved entry as lost.
  const [journal, setJournal] = useState<Journal>(emptyJournal);
  /** Reads the journal. Never rejects, and calls made while it runs share it. */
  const reloadAll = useCallback((): Promise<void> => {
    loading.current ??= (async () => {
      setLoadError(null);
      try {
        setJournal(await journalDb.getJournal(sqlite));
        setReady(true);
      } catch {
        setLoadError('Could not load your logbook.');
      } finally {
        loading.current = null;
      }
    })();
    return loading.current;
  }, [sqlite]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const routeTicks = useMemo(() => deriveRouteTicks(journal), [journal]);

  const value = useMemo<AppState>(
    () => ({
      ready,
      loadError,
      reloadAll,
      journal,
      routeTicks,
      sent: routeTicks.sent,
      projects: routeTicks.projects,
      edit: async (command) => {
        const { change, journal: next } = await journalDb.runCommand(sqlite, command);
        setJournal(next);
        setReady(true);
        setLoadError(null);
        return change;
      },
      readBackup: () => readRecords(sqlite),
      importBackup: async (incoming) => {
        const { stored, ...result } = await importRecords(sqlite, incoming);
        setJournal(stored);
        setReady(true);
        setLoadError(null);
        return result;
      },
    }),
    [ready, loadError, reloadAll, journal, routeTicks, sqlite],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(AppStateContext);
  if (!v) throw new Error('useAppState must be used inside <AppStateProvider>');
  return v;
}
