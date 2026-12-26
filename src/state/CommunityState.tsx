/**
 * Other climbers' posts, kept in memory only, with report and block (docs/social-schema.md §1.1).
 * Off until signed in with setup finished.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import {
  blockClimber,
  fetchBlocked,
  fetchClimber,
  fetchFeed,
  sendReport,
  unblockClimber,
  type BlockedClimber,
} from '../lib/community';
import type { ClimberProfile, FeedActivity, ReportReason } from '../lib/social-types';
import { getSupabaseClient } from '../lib/supabase';
import { useAccount } from './AccountState';

export interface CommunityValue {
  available: boolean;
  posts: FeedActivity[];
  loading: boolean;
  /** The last read of the feed did not reach the server. */
  failed: boolean;
  refresh: () => void;
  getPost: (id: string) => FeedActivity | undefined;
  isBlocked: (climberId: string) => boolean;
  loadClimber: (id: string) => Promise<{ climber: ClimberProfile | null; posts: FeedActivity[] } | null>;
  report: (
    target: { type: 'activity' | 'profile'; id: string },
    reason: ReportReason,
    details: string,
  ) => Promise<boolean>;
  block: (climberId: string) => Promise<boolean>;
  unblock: (climberId: string) => Promise<boolean>;
  loadBlocked: () => Promise<BlockedClimber[] | null>;
}

const OFF: CommunityValue = {
  available: false,
  posts: [],
  loading: false,
  failed: false,
  refresh: () => {},
  getPost: () => undefined,
  isBlocked: () => false,
  loadClimber: async () => null,
  report: async () => false,
  block: async () => false,
  unblock: async () => false,
  loadBlocked: async () => null,
};

export const CommunityContext = createContext<CommunityValue>(OFF);

interface Store {
  userId: string;
  feed: FeedActivity[];
  /** Posts read on a climber's page, so they can be opened. */
  opened: FeedActivity[];
  blocked: string[];
  failed: boolean;
  /** Which refresh this answers. */
  answered: number;
}

export function CommunityProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const client = useMemo(() => getSupabaseClient(sqlite), [sqlite]);
  const { userId, profile } = useAccount();
  const account = client && profile?.acceptedTermsAt && userId ? userId : null;

  const [store, setStore] = useState<Store | null>(null);
  const [asked, setAsked] = useState(0);
  const current = useRef(account);
  useEffect(() => {
    current.current = account;
  }, [account]);

  /** Changes what is held for the signed-in climber; an answer for anyone else is dropped. */
  const keep = useCallback((user: string, change: (s: Store) => Store) => {
    if (current.current !== user) return;
    setStore((s) =>
      change(s?.userId === user ? s : { userId: user, feed: [], opened: [], blocked: [], failed: false, answered: -1 }),
    );
  }, []);

  useEffect(() => {
    if (!client || !account) return;
    let active = true;
    void fetchFeed(client, account)
      .catch(() => null)
      .then((feed) => {
        if (!active) return;
        // A failed read keeps what was there.
        keep(account, (s) => ({ ...s, feed: feed ?? s.feed, failed: !feed, answered: asked }));
      });
    return () => {
      active = false;
    };
  }, [client, account, asked, keep]);

  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (next) => {
      if (next === 'active') setAsked((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  const mine = store && store.userId === account ? store : null;

  const posts = useMemo(
    () => (mine ? mine.feed.filter((p) => !mine.blocked.includes(p.author.id)) : []),
    [mine],
  );
  const getPost = useCallback(
    (id: string) =>
      mine
        ? [...mine.feed, ...mine.opened].find((p) => p.id === id && !mine.blocked.includes(p.author.id))
        : undefined,
    [mine],
  );
  const isBlocked = useCallback((id: string) => !!mine?.blocked.includes(id), [mine]);
  const refresh = useCallback(() => setAsked((n) => n + 1), []);

  const loadClimber = useCallback(
    async (id: string) => {
      if (!client || !account) return null;
      const found = await fetchClimber(client, id).catch(() => null);
      if (found) {
        keep(account, (s) => ({ ...s, opened: [...found.posts, ...s.opened.filter((p) => p.author.id !== id)] }));
      }
      return found;
    },
    [client, account, keep],
  );

  const report = useCallback<CommunityValue['report']>(
    async (target, reason, details) =>
      !!client && !!account && sendReport(client, account, target, reason, details).catch(() => false),
    [client, account],
  );

  const block = useCallback(
    async (climberId: string) => {
      if (!client || !account) return false;
      const done = await blockClimber(client, account, climberId).catch(() => false);
      if (done) keep(account, (s) => ({ ...s, blocked: [...s.blocked, climberId] }));
      return done;
    },
    [client, account, keep],
  );

  const unblock = useCallback(
    async (climberId: string) => {
      if (!client || !account) return false;
      const done = await unblockClimber(client, account, climberId).catch(() => false);
      if (done) {
        keep(account, (s) => ({ ...s, blocked: s.blocked.filter((id) => id !== climberId) }));
        refresh();
      }
      return done;
    },
    [client, account, keep, refresh],
  );

  const loadBlocked = useCallback(
    async () => (client && account ? fetchBlocked(client).catch(() => null) : null),
    [client, account],
  );

  const value = useMemo<CommunityValue>(
    () => ({
      available: !!account,
      posts,
      loading: !!account && mine?.answered !== asked,
      failed: !!mine?.failed,
      refresh,
      getPost,
      isBlocked,
      loadClimber,
      report,
      block,
      unblock,
      loadBlocked,
    }),
    [account, posts, mine, asked, refresh, getPost, isBlocked, loadClimber, report, block, unblock, loadBlocked],
  );

  return <CommunityContext.Provider value={value}>{children}</CommunityContext.Provider>;
}

export function useCommunity(): CommunityValue {
  return useContext(CommunityContext);
}
