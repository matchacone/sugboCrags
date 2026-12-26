/**
 * Other climbers' posts, kept in memory only, with report and block (docs/social-schema.md §1.1).
 * Off until signed in with setup finished.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import {
  approveFollow,
  blockClimber,
  deleteFollow,
  fetchBlocked,
  fetchClimber,
  fetchFeed,
  fetchFollowCounts,
  fetchFollows,
  followClimber,
  NO_FOLLOWS,
  searchClimbers,
  sendReport,
  unblockClimber,
  type BlockedClimber,
  type Follows,
  type FollowStatus,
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
  follows: Follows;
  /** The lists have been read at least once; until then empty does not mean none. */
  followsLoaded: boolean;
  /** Posts of the climbers the viewer follows. */
  followingPosts: FeedActivity[];
  followStatus: (climberId: string) => FollowStatus | undefined;
  follow: (climber: ClimberProfile) => Promise<boolean>;
  /** Also withdraws a request. */
  unfollow: (climberId: string) => Promise<boolean>;
  approve: (climberId: string) => Promise<boolean>;
  /** Also declines a request. */
  removeFollower: (climberId: string) => Promise<boolean>;
  search: (query: string) => Promise<ClimberProfile[] | null>;
  loadFollowCounts: (climberId: string) => Promise<{ followers: number; following: number } | null>;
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
  follows: NO_FOLLOWS,
  followsLoaded: false,
  followingPosts: [],
  followStatus: () => undefined,
  follow: async () => false,
  unfollow: async () => false,
  approve: async () => false,
  removeFollower: async () => false,
  search: async () => null,
  loadFollowCounts: async () => null,
};

export const CommunityContext = createContext<CommunityValue>(OFF);

interface Store {
  userId: string;
  feed: FeedActivity[];
  /** Posts read on a climber's page, so they can be opened. */
  opened: FeedActivity[];
  blocked: string[];
  follows: Follows;
  followsLoaded: boolean;
  followingFeed: FeedActivity[];
  failed: boolean;
  /** Which refresh this answers. */
  answered: number;
}

const EMPTY: Omit<Store, 'userId'> = {
  feed: [],
  opened: [],
  blocked: [],
  follows: NO_FOLLOWS,
  followsLoaded: false,
  followingFeed: [],
  failed: false,
  answered: -1,
};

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
      change(s?.userId === user ? s : { ...EMPTY, userId: user }),
    );
  }, []);

  useEffect(() => {
    if (!client || !account) return;
    let active = true;
    void (async () => {
      const [feed, follows] = await Promise.all([
        fetchFeed(client, account).catch(() => null),
        fetchFollows(client, account).catch(() => null),
      ]);
      const followed = follows?.following.filter((f) => f.status === 'accepted').map((f) => f.climber.id);
      const theirs = followed ? await fetchFeed(client, account, followed).catch(() => null) : null;
      if (!active) return;
      // A failed read keeps what was there.
      keep(account, (s) => ({
        ...s,
        feed: feed ?? s.feed,
        follows: follows ?? s.follows,
        followsLoaded: s.followsLoaded || !!follows,
        followingFeed: theirs ?? s.followingFeed,
        failed: !feed || !follows || !theirs,
        answered: asked,
      }));
    })();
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
        ? [...mine.feed, ...mine.followingFeed, ...mine.opened].find((p) => p.id === id && !mine.blocked.includes(p.author.id))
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

  const follows = useMemo<Follows>(() => {
    if (!mine) return NO_FOLLOWS;
    const shown = (c: ClimberProfile) => !mine.blocked.includes(c.id);
    return {
      following: mine.follows.following.filter((f) => shown(f.climber)),
      followers: mine.follows.followers.filter(shown),
      requests: mine.follows.requests.filter(shown),
    };
  }, [mine]);
  const followingPosts = useMemo(() => {
    const followed = new Set(follows.following.filter((f) => f.status === 'accepted').map((f) => f.climber.id));
    return mine ? mine.followingFeed.filter((p) => followed.has(p.author.id)) : [];
  }, [mine, follows]);
  const followStatus = useCallback(
    (id: string) => follows.following.find((f) => f.climber.id === id)?.status,
    [follows],
  );

  /** Runs one follow change, shows it at once, then reads the lists and feeds again. */
  const change = useCallback(
    async (
      action: (c: NonNullable<typeof client>, user: string) => Promise<boolean>,
      apply: (follows: Follows) => Follows,
    ) => {
      if (!client || !account) return false;
      const done = await action(client, account).catch(() => false);
      if (done) {
        keep(account, (s) => ({ ...s, follows: apply(s.follows) }));
        refresh();
      }
      return done;
    },
    [client, account, keep, refresh],
  );
  const follow = useCallback(
    (climber: ClimberProfile) =>
      change(
        (c, user) => followClimber(c, user, climber.id),
        (f) => ({
          ...f,
          following: [
            { climber, status: climber.isPrivate ? 'pending' : 'accepted' },
            ...f.following.filter((x) => x.climber.id !== climber.id),
          ],
        }),
      ),
    [change],
  );
  const unfollow = useCallback(
    (id: string) =>
      change(
        (c, user) => deleteFollow(c, user, id),
        (f) => ({ ...f, following: f.following.filter((x) => x.climber.id !== id) }),
      ),
    [change],
  );
  const approve = useCallback(
    (id: string) =>
      change(
        (c, user) => approveFollow(c, user, id),
        (f) => ({
          ...f,
          requests: f.requests.filter((x) => x.id !== id),
          followers: [...f.requests.filter((x) => x.id === id), ...f.followers],
        }),
      ),
    [change],
  );
  const removeFollower = useCallback(
    (id: string) =>
      change(
        (c, user) => deleteFollow(c, id, user),
        (f) => ({ ...f, requests: f.requests.filter((x) => x.id !== id), followers: f.followers.filter((x) => x.id !== id) }),
      ),
    [change],
  );
  const search = useCallback(
    async (query: string) => (client && account ? searchClimbers(client, account, query).catch(() => null) : null),
    [client, account],
  );
  const loadFollowCounts = useCallback(
    async (id: string) => (client && account ? fetchFollowCounts(client, id).catch(() => null) : null),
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
      follows,
      followsLoaded: !!mine?.followsLoaded,
      followingPosts,
      followStatus,
      follow,
      unfollow,
      approve,
      removeFollower,
      search,
      loadFollowCounts,
    }),
    [account, posts, mine, asked, refresh, getPost, isBlocked, loadClimber, report, block, unblock, loadBlocked,
      follows, followingPosts, followStatus, follow, unfollow, approve, removeFollower, search, loadFollowCounts],
  );

  return <CommunityContext.Provider value={value}>{children}</CommunityContext.Provider>;
}

export function useCommunity(): CommunityValue {
  return useContext(CommunityContext);
}
