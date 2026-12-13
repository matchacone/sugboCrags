import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TickEntry } from '../../src/data/schema';
import { projectRouteIds, sentRouteIds } from '../../src/lib/ticks';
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
  logTick: jest.Mock;
  removeTick: jest.Mock;
  importTicks: jest.Mock;
}

export const makeSpies = (): StoreSpies => ({ logTick: jest.fn(), removeTick: jest.fn(), importTicks: jest.fn() });

/** In-memory stand-in for AppStateProvider (no SQLite), plus theme and the Undo toast. */
export function Harness({
  children,
  initialTicks = [],
  spies,
}: {
  children: React.ReactNode;
  initialTicks?: TickEntry[];
  spies?: StoreSpies;
}) {
  const [ticks, setTicks] = useState(initialTicks);
  const latest = useRef(ticks);
  useEffect(() => {
    latest.current = ticks;
  }, [ticks]);
  const value = useMemo<AppState>(
    () => ({
      ready: true,
      ticks,
      sent: sentRouteIds(ticks),
      projects: projectRouteIds(ticks),
      logTick: async (input) => {
        spies?.logTick(input);
        const tick = makeTick({ ...input, id: `tick-${Math.random().toString(36).slice(2)}` });
        setTicks((prev) => [tick, ...prev]);
        return tick;
      },
      removeTick: async (id) => {
        spies?.removeTick(id);
        setTicks((prev) => prev.filter((t) => t.id !== id));
      },
      importTicks: async (incoming) => {
        spies?.importTicks(incoming);
        // Read the latest ticks, like the real store reads the DB: an Undo callback may hold an older closure.
        const have = new Set(latest.current.map((t) => t.id));
        const fresh = incoming.filter((t) => !have.has(t.id));
        setTicks((prev) => [...fresh, ...prev]);
        return fresh.length;
      },
      // No screen uses the log yet. tests/unit/log-db.test.ts covers the real store.
      logEntries: [],
      addLogEntry: async () => Promise.reject(new Error('Log entries are not faked here.')),
      updateLogEntry: async () => Promise.reject(new Error('Log entries are not faked here.')),
      removeLogEntry: async () => {},
    }),
    [ticks, spies],
  );

  return (
    <ThemeProvider>
      <AppStateContext.Provider value={value}>
        {children}
        <UndoToast />
      </AppStateContext.Provider>
    </ThemeProvider>
  );
}
