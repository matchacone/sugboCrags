import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ALL_ROUTES } from '../data';
import type { SocialPersistence, StoredSocialState } from '../lib/social-db';
import {
  computeProfileStats,
  gymSessionsToActivities,
  journalToActivities,
  sortActivitiesNewestFirst,
} from '../lib/social-repo';
import type { ActivityPhoto, ClimberProfile, FeedActivity, FeedActivityKind, ProfileStats } from '../lib/social-types';
import { useAccount } from './AccountState';
import { useAppState } from './AppState';

const routeById = new Map(ALL_ROUTES.map((r) => [r.id, r]));

/** The profile before the user has edited it. */
const INITIAL_VIEWER_PROFILE: ClimberProfile = {
  id: 'viewer-self',
  handle: 'you',
  displayName: 'You',
  followersCount: 0,
  followingCount: 0,
  isFollowedByViewer: false,
  isViewer: true,
};

/** Earlier builds saved an invented bio and home places as the user's own. */
function withoutSampleDefaults(profile: ClimberProfile): ClimberProfile {
  const untouched =
    profile.bio === 'Offline guidebook + climbing logbook across the Philippines.' &&
    profile.homeRegion === 'Central Visayas' &&
    profile.homeGymId === 'rock-on-cebu';
  const cleaned = { ...profile, followersCount: 0, followingCount: 0 };
  return untouched ? { ...cleaned, bio: undefined, homeRegion: undefined, homeGymId: undefined } : cleaned;
}

type ProfilePatch = Partial<
  Pick<ClimberProfile, 'displayName' | 'handle' | 'bio' | 'homeRegion' | 'homeGymId' | 'homeCragId'>
> & { isPrivate?: boolean };

export interface SocialContextValue {
  viewer: ClimberProfile;
  viewerStats: ProfileStats;
  /** Signed in, this saves to the server and resolves to a message on failure. */
  updateViewerProfile: (patch: ProfilePatch) => void | Promise<string | null>;
  /** The viewer's own logs, newest first. */
  activities: FeedActivity[];
  getActivity: (activityId: string) => FeedActivity | undefined;
  getActivityPhotos: (targetId: string) => ActivityPhoto[];
  setActivityPhotos: (targetId: string, photos: ActivityPhoto[], activityKind?: FeedActivityKind) => void;
}

export const SocialContext = createContext<SocialContextValue | null>(null);

export function SocialProvider({
  children,
  persistence,
}: {
  children: ReactNode;
  persistence?: SocialPersistence;
}) {
  const { journal, gymSessions } = useAppState();

  const { profile: accountProfile, saveProfile } = useAccount();
  // Once setup is finished, the server profile is the one shown and edited.
  const account = accountProfile?.acceptedTermsAt ? accountProfile : null;
  const [localViewer, setViewer] = useState<ClimberProfile>(INITIAL_VIEWER_PROFILE);
  const viewer = useMemo<ClimberProfile>(
    () =>
      account
        ? {
            ...localViewer,
            displayName: account.displayName,
            handle: account.handle,
            bio: account.bio,
            homeRegion: account.homeRegion,
            homeGymId: account.homeGymId,
            homeCragId: account.homeCragId,
          }
        : localViewer,
    [account, localViewer],
  );
  const [photosByTarget, setPhotosByTarget] = useState<Map<string, ActivityPhoto[]>>(() => new Map());
  const [hydrated, setHydrated] = useState(!persistence);
  // Saved fields this build does not use (follows, comments, ...) are written back unchanged.
  const stored = useRef<StoredSocialState>({});
  const profileEdited = useRef(false);
  const photosEdited = useRef(false);

  useEffect(() => {
    if (!persistence) return;
    let active = true;
    void (async () => {
      try {
        // One failed read of the photos must not cost the saved profile, or the other way round.
        const [saved, savedPhotos] = await Promise.all([
          persistence.loadState().catch(() => persistence.loadState()),
          persistence.loadPhotos().catch(() => new Map<string, ActivityPhoto[]>()),
        ]);
        if (!active) return;
        stored.current = saved ?? {};
        if (saved?.viewerBase && !profileEdited.current) setViewer(withoutSampleDefaults(saved.viewerBase));
        if (savedPhotos.size > 0 && !photosEdited.current) setPhotosByTarget(savedPhotos);
        setHydrated(true);
      } catch {
        // Saved state could not be read. Show the defaults, but stay unhydrated: saving them now
        // would overwrite what is stored. The next launch reads it again.
      }
    })();
    return () => {
      active = false;
    };
  }, [persistence]);

  useEffect(() => {
    if (!persistence || !hydrated || !profileEdited.current) return;
    void persistence.saveState({ ...stored.current, viewerBase: localViewer }).catch(() => {});
  }, [persistence, hydrated, localViewer]);

  const activities = useMemo<FeedActivity[]>(
    () =>
      sortActivitiesNewestFirst([
        ...journalToActivities(journal, viewer, routeById, photosByTarget),
        ...gymSessionsToActivities(gymSessions, viewer, photosByTarget),
      ]),
    [journal, gymSessions, viewer, photosByTarget],
  );

  const viewerStats = useMemo(
    () => computeProfileStats(journal, gymSessions, routeById),
    [journal, gymSessions],
  );

  const updateViewerProfile = useCallback(
    (patch: ProfilePatch) => {
      if (account) {
        return saveProfile({ ...account, ...patch, isPrivate: patch.isPrivate ?? account.isPrivate });
      }
      profileEdited.current = true;
      setViewer((prev) => ({
        ...prev,
        ...patch,
        displayName: patch.displayName !== undefined ? patch.displayName.trim() || prev.displayName : prev.displayName,
        handle: patch.handle !== undefined ? patch.handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || prev.handle : prev.handle,
      }));
    },
    [account, saveProfile],
  );

  const getActivity = useCallback(
    (activityId: string) => activities.find((a) => a.id === activityId),
    [activities],
  );

  const getActivityPhotos = useCallback(
    (targetId: string) => photosByTarget.get(targetId) ?? [],
    [photosByTarget],
  );

  const setActivityPhotos = useCallback(
    (targetId: string, photos: ActivityPhoto[], activityKind: FeedActivityKind | 'unknown' = 'unknown') => {
      photosEdited.current = true;
      const clipped = photos.slice(0, 5);
      setPhotosByTarget((prev) => {
        const next = new Map(prev);
        if (clipped.length === 0) next.delete(targetId);
        else next.set(targetId, clipped);
        return next;
      });
      if (persistence) {
        void persistence.savePhotos(targetId, activityKind, clipped).catch(() => {});
      }
    },
    [persistence],
  );

  const value = useMemo<SocialContextValue>(
    () => ({ viewer, viewerStats, updateViewerProfile, activities, getActivity, getActivityPhotos, setActivityPhotos }),
    [viewer, viewerStats, updateViewerProfile, activities, getActivity, getActivityPhotos, setActivityPhotos],
  );

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>;
}

export function useSocial(): SocialContextValue {
  const ctx = useContext(SocialContext);
  if (!ctx) throw new Error('useSocial must be used inside <SocialProvider>');
  return ctx;
}
