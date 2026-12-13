import React, { useMemo, useRef, useState } from 'react';
import type { Journal, LogEntry, TickEntry } from '../../src/data/schema';
import { deriveRouteTicks } from '../../src/lib/journal';
import { countRecords } from '../../src/lib/journal-adapter';
import { toJournal } from '../../src/lib/journal-convert';
import { mergeJournals, upsert, without } from '../../src/lib/journal-merge';
import { AppStateContext, type AppState } from '../../src/state/AppState';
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
  spies,
  ready = true,
  loadError = null,
}: {
  children: React.ReactNode;
  initialTicks?: TickEntry[];
  initialEntries?: LogEntry[];
  initialJournal?: Journal;
  spies?: StoreSpies;
  ready?: boolean;
  loadError?: string | null;
}) {
  const [journal, setJournal] = useState<Journal>(
    () => initialJournal ?? toJournal({ ticks: initialTicks, entries: initialEntries }),
  );
  // The fake "database": written at once, like SQLite, whatever has rendered.
  const stored = useRef(journal);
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
      // tests/unit/backup-db.test.ts covers the real import.
      importBackup: async (incoming) => {
        spies?.importBackup(incoming);
        const merge = mergeJournals(stored.current, incoming);
        write(upsert(stored.current, merge.add));
        const { climbs, logs } = stored.current;
        const withLines = new Set(logs.map((l) => l.sessionId));
        const skipped = countRecords(merge.skipped, climbs, withLines);
        return { added: countRecords(merge.add, climbs, withLines), skipped: skipped.ticks + skipped.entries, renamed: merge.renamed, kept: merge.kept };
      },
    };
  }, [journal, ready, loadError, spies]);

  return (
    <ThemeProvider>
      <AppStateContext.Provider value={value}>
        {children}
        <UndoToast />
      </AppStateContext.Provider>
    </ThemeProvider>
  );
}
