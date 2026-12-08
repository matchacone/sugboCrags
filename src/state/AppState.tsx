import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { GradeSystem, TickEntry } from '../data/schema';
import * as db from '../lib/tick-db';
import { newTickId, projectRouteIds, sentRouteIds, ticksToImport } from '../lib/ticks';

export type ThemeName = 'canopy-dark' | 'overcast-chalk';

interface AppState {
  ready: boolean;
  ticks: TickEntry[];
  sent: Set<string>;
  projects: Set<string>;
  gradeSystem: GradeSystem;
  theme: ThemeName;
  setGradeSystem: (g: GradeSystem) => void;
  setTheme: (t: ThemeName) => void;
  /** Saves a tick and returns it (for the Undo toast). */
  logTick: (t: Omit<TickEntry, 'id' | 'createdAt' | 'updatedAt'>) => Promise<TickEntry>;
  removeTick: (id: string) => Promise<void>;
  /** Merges ticks from a backup; returns how many were new. */
  importTicks: (incoming: TickEntry[]) => Promise<number>;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [ticks, setTicks] = useState<TickEntry[]>([]);
  const [gradeSystem, setGradeSystemState] = useState<GradeSystem>('FR');
  const [theme, setThemeState] = useState<ThemeName>('canopy-dark');
  const ticksRef = useRef(ticks);
  ticksRef.current = ticks;

  const reload = useCallback(async () => setTicks(await db.getAllTicks(sqlite)), [sqlite]);

  useEffect(() => {
    (async () => {
      const [g, t] = await Promise.all([db.getPreference(sqlite, 'grade_system'), db.getPreference(sqlite, 'theme')]);
      if (g === 'FR' || g === 'YDS' || g === 'UIAA' || g === 'AUS') setGradeSystemState(g);
      if (t === 'canopy-dark' || t === 'overcast-chalk') setThemeState(t);
      await reload();
      setReady(true);
    })();
  }, [sqlite, reload]);

  const value = useMemo<AppState>(
    () => ({
      ready,
      ticks,
      sent: sentRouteIds(ticks),
      projects: projectRouteIds(ticks),
      gradeSystem,
      theme,
      setGradeSystem: (g) => {
        setGradeSystemState(g);
        void db.setPreference(sqlite, 'grade_system', g);
      },
      setTheme: (t) => {
        setThemeState(t);
        void db.setPreference(sqlite, 'theme', t);
      },
      logTick: async (input) => {
        const now = new Date().toISOString();
        const tick: TickEntry = { ...input, id: newTickId(), createdAt: now, updatedAt: now };
        await db.addTick(sqlite, tick);
        setTicks((prev) => [tick, ...prev]);
        return tick;
      },
      removeTick: async (id) => {
        await db.deleteTick(sqlite, id);
        setTicks((prev) => prev.filter((t) => t.id !== id));
      },
      importTicks: async (incoming) => {
        const fresh = ticksToImport(ticksRef.current, incoming);
        if (fresh.length) {
          await db.addTicks(sqlite, fresh);
          await reload();
        }
        return fresh.length;
      },
    }),
    [ready, ticks, gradeSystem, theme, sqlite, reload],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState must be used inside <AppStateProvider>');
  return v;
}
