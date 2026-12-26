import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { GymSession, GymSessionInput, Journal } from '../data/schema';
import { importFullBackup, readFullBackup, readRecords, type ImportResult } from '../lib/backup-db';
import * as gymSessionsDb from '../lib/gym-sessions-db';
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
  /** Indoor gym sessions, kept strictly separate from outdoor ticks and climbs. */
  gymSessions: GymSession[];
  addGymSession: (input: GymSessionInput) => Promise<GymSession>;
  updateGymSession: (id: string, input: GymSessionInput) => Promise<GymSession>;
  deleteGymSession: (id: string) => Promise<GymSession | undefined>;
  restoreGymSession: (session: GymSession) => Promise<void>;
  /** Applies one change in one transaction; rejects without writing anything. */
  edit: (command: Command) => Promise<Change>;
  /** The journal read from the database now, for Export. */
  readBackup: () => Promise<Journal>;
  /** Both outdoor journal and indoor gym sessions read from SQLite together, for Backup V4 Export. */
  readFullBackup?: () => Promise<{ journal: Journal; gymSessions: GymSession[] }>;
  /** Adds a parsed backup in one transaction; records already here are kept. */
  importBackup: (journal: Journal, incomingGymSessions?: GymSession[]) => Promise<ImportResult>;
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
  const [gymSessions, setGymSessions] = useState<GymSession[]>([]);
  /** Reads the journal. Never rejects, and calls made while it runs share it. */
  const reloadAll = useCallback((): Promise<void> => {
    loading.current ??= (async () => {
      setLoadError(null);
      try {
        const [nextJournal, nextGymSessions] = await Promise.all([
          journalDb.getJournal(sqlite),
          gymSessionsDb.getGymSessions(sqlite),
        ]);
        setJournal(nextJournal);
        setGymSessions(nextGymSessions);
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
      gymSessions,
      addGymSession: async (input) => {
        const created = await gymSessionsDb.addGymSession(sqlite, input);
        setGymSessions((prev) => [created, ...prev]);
        return created;
      },
      updateGymSession: async (id, input) => {
        const updated = await gymSessionsDb.updateGymSession(sqlite, id, input);
        setGymSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
        return updated;
      },
      deleteGymSession: async (id) => {
        const deleted = await gymSessionsDb.deleteGymSession(sqlite, id);
        if (deleted) setGymSessions((prev) => prev.filter((s) => s.id !== id));
        return deleted;
      },
      restoreGymSession: async (session) => {
        await gymSessionsDb.restoreGymSession(sqlite, session);
        setGymSessions((prev) => {
          const rest = prev.filter((s) => s.id !== session.id);
          return [session, ...rest].sort(
            (a, b) => b.dateIso.localeCompare(a.dateIso) || b.createdAt.localeCompare(a.createdAt),
          );
        });
      },
      edit: async (command) => {
        const { change, journal: next } = await journalDb.runCommand(sqlite, command);
        setJournal(next);
        // Ready means everything was read: after a failed load, read the rest rather than assume it.
        if (ready) setLoadError(null);
        else await reloadAll();
        return change;
      },
      readBackup: () => readRecords(sqlite),
      readFullBackup: () => readFullBackup(sqlite),
      importBackup: async (incoming, incomingGymSessions = []) => {
        const { stored, storedGymSessions, ...result } = await importFullBackup(sqlite, incoming, incomingGymSessions);
        setJournal(stored);
        if (storedGymSessions !== undefined) setGymSessions(storedGymSessions);
        if (ready) setLoadError(null);
        else await reloadAll();
        return result;
      },
    }),
    [ready, loadError, reloadAll, journal, routeTicks, gymSessions, sqlite],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(AppStateContext);
  if (!v) throw new Error('useAppState must be used inside <AppStateProvider>');
  return v;
}
