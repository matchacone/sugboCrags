/**
 * Opt-in sharing of logs: holds the choice and decides when to publish (src/lib/share.ts).
 * Inert without a signed-in, set-up account, or without a provider.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { UNDO_MS } from '../components/ticks/undo';
import {
  loadSharingState,
  NOT_SHARING,
  pauseSharing,
  resumeSharing,
  syncShares,
  updateSharingState,
  type SharingState,
} from '../lib/share';
import { getSupabaseClient } from '../lib/supabase';
import { useAccount } from './AccountState';
import { useAppState } from './AppState';

export interface SharingContextValue {
  /** Signed in and set up. */
  available: boolean;
  sharing: boolean;
  includesPast: boolean;
  /** Shared posts are still to be deleted. */
  removing: boolean;
  /** Posts this phone has published. */
  sharedCount: number;
  /** Changes not sent yet. */
  waiting: number;
  start: () => Promise<void>;
  sharePast: () => Promise<void>;
  /** Stops uploading and deletes the posts, now or when next online. */
  stop: () => Promise<void>;
}

const OFF: SharingContextValue = {
  available: false,
  sharing: false,
  includesPast: false,
  removing: false,
  sharedCount: 0,
  waiting: 0,
  start: async () => {},
  sharePast: async () => {},
  stop: async () => {},
};

export const SharingContext = createContext<SharingContextValue>(OFF);

/** Long enough that a deleted log brought back with Undo is never removed from the server. */
export const SHARE_DELAY_MS = UNDO_MS + 1000;

export function SharingProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const client = useMemo(() => getSupabaseClient(sqlite), [sqlite]);
  const { userId, profile } = useAccount();
  const [resumed, setResumed] = useState(0);
  const { ready, loadError, journal, gymSessions } = useAppState();
  const account = client && profile?.acceptedTermsAt && userId ? userId : null;

  const [loaded, setLoaded] = useState<{ userId: string; state: SharingState; waiting: number } | null>(null);
  // Read when a run starts, so a queued run publishes the latest logs.
  const latest = useRef({ journal, gymSessions, usable: false, account });
  useEffect(() => {
    latest.current = { journal, gymSessions, usable: ready && !loadError, account };
  }, [journal, gymSessions, ready, loadError, account]);

  /** Runs happen one at a time. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  /** Counts setting changes, so a run queued or going before one stops sending. */
  const generation = useRef(0);

  const sync = useCallback((): Promise<void> => {
    const at = generation.current;
    const run = queue.current.then(async () => {
      const { account: user, usable } = latest.current;
      if (!client || !user) return;
      const current = () => generation.current === at && latest.current.account === user;
      // An unread logbook looks empty, and would delete every post.
      const logbook = usable
        ? { journal: latest.current.journal, gymSessions: latest.current.gymSessions }
        : null;
      const result = await syncShares(sqlite, client, user, logbook, current);
      if (current()) setLoaded({ userId: user, ...result });
    });
    queue.current = run.catch(() => {});
    return queue.current as Promise<void>;
  }, [client, sqlite]);

  // Signing out pauses sharing, and so does another account signing in.
  const signedIn = useRef(false);
  useEffect(() => {
    if (userId) {
      signedIn.current = true;
      void pauseSharing(sqlite, userId)
        .then(() => resumeSharing(sqlite, userId))
        .catch(() => {});
    } else if (signedIn.current && !profile) {
      signedIn.current = false;
      generation.current += 1;
      void pauseSharing(sqlite).catch(() => {});
      setLoaded(null);
    }
  }, [sqlite, userId, profile]);

  useEffect(() => {
    if (!account) return;
    let active = true;
    void loadSharingState(sqlite, account)
      .then((state) => {
        if (active) setLoaded((now) => (now?.userId === account ? now : { userId: account, state, waiting: 0 }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [sqlite, account]);

  // Waits out Undo, after a change and after coming back to the app.
  useEffect(() => {
    if (!account) return;
    const timer = setTimeout(() => void sync(), SHARE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [account, ready, loadError, journal, gymSessions, resumed, sync]);

  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (next) => {
      if (next === 'active') setResumed((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  const change = useCallback(
    async (update: (state: SharingState) => SharingState) => {
      const user = latest.current.account;
      if (!user) return;
      generation.current += 1;
      // Saved at once, not behind an upload that may hang.
      const next = await updateSharingState(sqlite, user, update);
      setLoaded({ userId: user, state: next, waiting: 0 });
      await sync();
    },
    [sqlite, sync],
  );

  const start = useCallback(
    () => change((s) => ({ published: s.published, removeAll: s.removeAll, since: new Date().toISOString() })),
    [change],
  );
  // Asked for outright, so it covers times signed out too.
  const sharePast = useCallback(
    () => change((s) => (s.since ? { ...s, includePast: true, gaps: [] } : s)),
    [change],
  );
  const stop = useCallback(() => change(() => ({ ...NOT_SHARING, removeAll: true })), [change]);

  const state = loaded && loaded.userId === account ? loaded.state : NOT_SHARING;
  const waiting = loaded && loaded.userId === account ? loaded.waiting : 0;

  const value = useMemo<SharingContextValue>(
    () => ({
      available: !!account,
      sharing: !!state.since,
      includesPast: !!state.includePast && !state.gaps?.length,
      removing: !!state.removeAll,
      sharedCount: Object.values(state.published).filter(Boolean).length,
      waiting,
      start,
      sharePast,
      stop,
    }),
    [account, state, waiting, start, sharePast, stop],
  );

  return <SharingContext.Provider value={value}>{children}</SharingContext.Provider>;
}

export function useSharing(): SharingContextValue {
  return useContext(SharingContext);
}
