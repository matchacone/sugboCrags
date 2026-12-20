import React, { useMemo, useRef, useState } from 'react';
import type { GymSession, GymSessionInput, Journal, LogEntry, TickEntry } from '../../src/data/schema';
import { validateGymSessionInput } from '../../src/lib/gym-sessions-db';
import { deriveRouteTicks } from '../../src/lib/journal';
import { countRecords } from '../../src/lib/journal-adapter';
import { toJournal } from '../../src/lib/journal-convert';
import { mergeJournals, upsert, without } from '../../src/lib/journal-merge';
import { AppStateContext, type AppState } from '../../src/state/AppState';
import { SocialProvider } from '../../src/state/SocialState';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { UndoToast } from '../../src/components/ui/Primitives';

export function makeTick(partial: Partial<TickEntry> & Pick<TickEntry, 'id' | 'routeId'>): TickEntry {
  return {
    style: 'redpoint',
    dateIso: '2026-12-01',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...partial,
  };
}

export interface StoreSpies {
  /** Called before a change is applied: make it throw to act as a failed write. */
  edit: jest.Mock;
  /** Called with the journal after every change. */
  journal: jest.Mock;
  readBackup: jest.Mock;
  importBackup: jest.Mock;
  reloadAll: jest.Mock;
}

export const makeSpies = (): StoreSpies => ({
  edit: jest.fn(),
  journal: jest.fn(),
  readBackup: jest.fn(),
  importBackup: jest.fn(),
  reloadAll: jest.fn(),
});

/**
 * AppState without SQLite, plus theme and the Undo toast. Changes are made by the app's own pure
 * commands; tests/unit/logbook-state.test.ts covers the real store and SQL.
 */
export function Harness({
  children,
  initialTicks = [],
  initialEntries = [],
  initialJournal,
  initialGymSessions = [],
  spies,
  ready = true,
  loadError = null,
}: {
  children: React.ReactNode;
  initialTicks?: TickEntry[];
  initialEntries?: LogEntry[];
  initialJournal?: Journal;
  initialGymSessions?: GymSession[];
  spies?: StoreSpies;
  ready?: boolean;
  loadError?: string | null;
}) {
  const [journal, setJournal] = useState<Journal>(
    () => initialJournal ?? toJournal({ ticks: initialTicks, entries: initialEntries }),
  );
  const [gymSessions, setGymSessions] = useState<GymSession[]>(initialGymSessions);
  // The fake "database": written at once, like SQLite, whatever has rendered.
  const stored = useRef(journal);
  const storedGyms = useRef(gymSessions);
  const value = useMemo<AppState>(() => {
    const write = (next: Journal) => {
      stored.current = next;
      spies?.journal(next);
      setJournal(next);
    };
    const routeTicks = deriveRouteTicks(journal);
    return {
      ready,
      loadError,
      reloadAll: async () => {
        spies?.reloadAll();
      },
      journal,
      routeTicks,
      sent: routeTicks.sent,
      projects: routeTicks.projects,
      gymSessions,
      addGymSession: async (rawInput: GymSessionInput) => {
        const input = validateGymSessionInput(rawInput);
        const now = new Date().toISOString();
        const created: GymSession = { id: `gym-${Date.now()}-${Math.random()}`, ...input, createdAt: now, updatedAt: now };
        const next = [created, ...storedGyms.current];
        storedGyms.current = next;
        setGymSessions(next);
        return created;
      },
      updateGymSession: async (id: string, rawInput: GymSessionInput) => {
        const input = validateGymSessionInput(rawInput);
        const now = new Date().toISOString();
        let updated: GymSession | undefined;
        const next = storedGyms.current.map((s) => {
          if (s.id !== id) return s;
          updated = { ...s, ...input, updatedAt: now };
          return updated;
        });
        if (!updated) throw new Error('That gym session no longer exists.');
        storedGyms.current = next;
        setGymSessions(next);
        return updated;
      },
      deleteGymSession: async (id: string) => {
        const target = storedGyms.current.find((s) => s.id === id);
        if (!target) return undefined;
        const next = storedGyms.current.filter((s) => s.id !== id);
        storedGyms.current = next;
        setGymSessions(next);
        return target;
      },
      restoreGymSession: async (session: GymSession) => {
        const next = [session, ...storedGyms.current.filter((s) => s.id !== session.id)];
        storedGyms.current = next;
        setGymSessions(next);
      },
      edit: async (command) => {
        spies?.edit();
        const change = command(stored.current);
        write(upsert(without(stored.current, change.remove), change.put));
        return change;
      },
      readBackup: async () => {
        spies?.readBackup();
        return stored.current;
      },
      readFullBackup: async () => {
        spies?.readBackup();
        return { journal: stored.current, gymSessions: storedGyms.current };
      },
      // tests/unit/backup-db.test.ts covers the real import.
      importBackup: async (incoming, incomingGyms = []) => {
        spies?.importBackup(incoming);
        const merge = mergeJournals(stored.current, incoming);
        write(upsert(stored.current, merge.add));
        const skipped = countRecords(merge.skipped, stored.current);
        let addedGymSessions = 0;
        let skippedGyms = 0;
        if (incomingGyms.length > 0) {
          const existingIds = new Set(storedGyms.current.map((s) => s.id));
          const fresh = incomingGyms.filter((s) => !existingIds.has(s.id));
          addedGymSessions = fresh.length;
          skippedGyms = incomingGyms.length - fresh.length;
          if (fresh.length > 0) {
            const nextGyms = [...fresh, ...storedGyms.current];
            storedGyms.current = nextGyms;
            setGymSessions(nextGyms);
          }
        }
        return {
          added: countRecords(merge.add, stored.current),
          addedGymSessions,
          skipped: skipped.ticks + skipped.entries + skipped.standaloneClimbs + skippedGyms,
          renamed: merge.renamed,
          kept: merge.kept,
        };
      },
    };
  }, [journal, gymSessions, ready, loadError, spies]);

  return (
    <ThemeProvider>
      <AppStateContext.Provider value={value}>
        <SocialProvider>
          {children}
          <UndoToast />
        </SocialProvider>
      </AppStateContext.Provider>
    </ThemeProvider>
  );
}
