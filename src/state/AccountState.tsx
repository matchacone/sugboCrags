/**
 * The app-wide account session and server profile (docs/social-schema.md §1.1).
 * Without the Supabase environment variables, or without a provider, this is inert.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import {
  clearCachedProfile,
  loadCachedProfile,
  PROFILE_COLUMNS,
  profileError,
  profileFromRow,
  profileToColumns,
  saveCachedProfile,
  type AccountProfile,
  type ProfileInput,
  type ProfileRow,
} from '../lib/profile';
import { getSupabaseClient } from '../lib/supabase';

export interface AccountContextValue {
  /** The signed-in user, once the stored or a new session is read. */
  userId: string | null;
  /** The server profile, or its copy on the phone. Cleared by sign-out. */
  profile: AccountProfile | null;
  /** Signed in, but the profile could not be read from the server or the phone. */
  loadFailed: boolean;
  reload: () => void;
  /** Signed in, and the server says first-time setup is not finished. */
  needsSetup: boolean;
  /** Saves to the server. Returns a message for the climber on failure, null on success. */
  saveProfile: (input: ProfileInput, acceptTerms?: boolean) => Promise<string | null>;
}

const OFF: AccountContextValue = {
  userId: null,
  profile: null,
  needsSetup: false,
  loadFailed: false,
  reload: () => {},
  saveProfile: async () => 'Sign in first.',
};

export const AccountContext = createContext<AccountContextValue>(OFF);

export function AccountProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const client = useMemo(() => getSupabaseClient(sqlite), [sqlite]);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  /** Counts up to ask the server again. */
  const [refresh, setRefresh] = useState(0);
  /** The user whose profile the server has answered for. */
  const [fetchedFor, setFetchedFor] = useState<string | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  // Read by slow requests, which must not apply an answer for someone who has since signed out.
  const currentUser = useRef<string | null>(null);
  /** Counts saves, so a read that started before one cannot undo it. */
  const saves = useRef(0);

  useEffect(() => {
    if (!client) return;
    let active = true;
    let signedOut = false;

    void loadCachedProfile(sqlite)
      .then((cached) => {
        if (!active || signedOut || !cached) return;
        if (currentUser.current && currentUser.current !== cached.userId) return;
        setProfile((current) => current ?? cached);
      })
      .catch(() => {});

    // Calling Supabase from inside this callback can deadlock it, so it only sets state.
    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        signedOut = true;
        currentUser.current = null;
        setUserId(null);
        setFetchedFor(null);
        setProfile(null);
        void clearCachedProfile(sqlite).catch(() => {});
        return;
      }
      // No session with no sign-out means an expired one that could not be renewed offline.
      if (!session) return;
      signedOut = false;
      const changed = currentUser.current !== session.user.id;
      currentUser.current = session.user.id;
      setUserId(session.user.id);
      if (changed) {
        // Someone else's copy must not stay on the phone.
        void loadCachedProfile(sqlite)
          .then((cached) => {
            if (cached && cached.userId !== currentUser.current) return clearCachedProfile(sqlite);
          })
          .catch(() => {});
      }
      setProfile((current) => (current && current.userId !== session.user.id ? null : current));
    });

    if (RNAppState.currentState === 'active') void client.auth.startAutoRefresh();
    const appState = RNAppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void client.auth.startAutoRefresh();
        setRefresh((n) => n + 1);
      } else {
        void client.auth.stopAutoRefresh();
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      appState.remove();
      void client.auth.stopAutoRefresh();
    };
  }, [client, sqlite]);

  useEffect(() => {
    if (!client || !userId) return;
    let active = true;
    const savesAtStart = saves.current;
    const stale = () => !active || currentUser.current !== userId || saves.current !== savesAtStart;
    void (async () => {
      try {
        const { data, error } = await client.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).single();
        if (stale()) return;
        if (error || !data) {
          setFailedFor(userId);
          return;
        }
        const next = profileFromRow(data as ProfileRow);
        setProfile(next);
        setFetchedFor(userId);
        setFailedFor(null);
        await saveCachedProfile(sqlite, next);
      } catch {
        // Offline: keep the copy on the phone.
        if (!stale()) setFailedFor(userId);
      }
    })();
    return () => {
      active = false;
    };
  }, [client, sqlite, userId, refresh]);

  const saveProfile = useCallback(
    async (input: ProfileInput, acceptTerms = false) => {
      if (!client || !userId) return 'Connect to the internet, or sign in again.';
      const invalid = profileError(input);
      if (invalid) return invalid;
      try {
        const { data, error } = await client
          .from('profiles')
          .update({
            ...profileToColumns(input),
            ...(acceptTerms ? { accepted_terms_at: new Date().toISOString() } : {}),
          })
          .eq('id', userId)
          .select(PROFILE_COLUMNS)
          .single();
        if (error?.code === '23505') return 'That handle is taken.';
        if (error || !data) return 'Could not save. Check your connection and try again.';
        if (currentUser.current !== userId) return 'You are signed out.';
        saves.current += 1;
        const next = profileFromRow(data as ProfileRow);
        setProfile(next);
        setFetchedFor(userId);
        await saveCachedProfile(sqlite, next).catch(() => {});
        return null;
      } catch {
        return 'Could not save. Check your connection and try again.';
      }
    },
    [client, sqlite, userId],
  );

  const shown = profile && (!userId || profile.userId === userId) ? profile : null;
  const needsSetup = !!userId && fetchedFor === userId && !!shown && !shown.acceptedTermsAt;
  const loadFailed = !!userId && !shown && failedFor === userId;
  const reload = useCallback(() => {
    setFailedFor(null);
    setRefresh((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({ userId, profile: shown, needsSetup, loadFailed, reload, saveProfile }),
    [userId, shown, needsSetup, loadFailed, reload, saveProfile],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  return useContext(AccountContext);
}
