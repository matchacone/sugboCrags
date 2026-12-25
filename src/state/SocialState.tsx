import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ALL_ROUTES } from '../data';
import {
  INITIAL_VIEWER_PROFILE,
  MOCK_CLIMBERS,
  MOCK_COMMENTS,
  MOCK_FEED_ACTIVITIES,
} from '../data/mock-social';
import type { SocialPersistence, StoredReport, StoredSocialState } from '../lib/social-db';
import {
  computeProfileStats,
  gymSessionsToActivities,
  isActivityVisibleToViewer,
  journalToActivities,
  mergeAndFilterFeed,
  searchClimberProfiles,
  sortActivitiesNewestFirst,
} from '../lib/social-repo';
import type {
  ActivityComment,
  ActivityPhoto,
  ClimberProfile,
  FeedActivity,
  FeedActivityKind,
  FeedFilter,
  ProfileStats,
  ReportReason,
} from '../lib/social-types';
import { newTickId } from '../lib/ticks';
import { useAppState } from './AppState';

const routeById = new Map(ALL_ROUTES.map((r) => [r.id, r]));

export interface SocialContextValue {
  viewer: ClimberProfile;
  viewerStats: ProfileStats;
  updateViewerProfile: (patch: Partial<Pick<ClimberProfile, 'displayName' | 'handle' | 'bio' | 'homeRegion' | 'homeGymId' | 'homeCragId'>>) => void;
  climbers: ClimberProfile[];
  activities: FeedActivity[];
  getFeed: (filter: FeedFilter) => FeedActivity[];
  getActivity: (activityId: string) => FeedActivity | undefined;
  getComments: (activityId: string) => ActivityComment[];
  toggleKudo: (activityId: string) => void;
  addComment: (activityId: string, body: string) => ActivityComment | undefined;
  deleteComment: (commentId: string) => void;
  toggleFollow: (climberId: string) => void;
  isFollowing: (climberId: string) => boolean;
  getClimberByHandle: (handle: string) => ClimberProfile | undefined;
  getClimberActivities: (handle: string) => FeedActivity[];
  searchClimbers: (query: string) => ClimberProfile[];
  blockUser: (climberId: string) => void;
  reportContent: (targetType: 'activity' | 'comment' | 'profile', targetId: string, reason: ReportReason) => void;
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

  const [viewerBase, setViewerBase] = useState<ClimberProfile>(INITIAL_VIEWER_PROFILE);
  const [followedIds, setFollowedIds] = useState<Set<string>>(
    () => new Set(MOCK_CLIMBERS.filter((c) => c.isFollowedByViewer).map((c) => c.id)),
  );
  const [blockedIds, setBlockedIds] = useState<Set<string>>(() => new Set());
  const [reports, setReports] = useState<StoredReport[]>([]);
  const [kudoOverrides, setKudoOverrides] = useState<Map<string, boolean>>(() => new Map());
  const [comments, setComments] = useState<ActivityComment[]>(() => [...MOCK_COMMENTS]);
  const [photosByTarget, setPhotosByTarget] = useState<Map<string, ActivityPhoto[]>>(() => new Map());
  const [hydrated, setHydrated] = useState(!persistence);
  const mutatedFields = useRef(new Set<keyof StoredSocialState | 'photos'>());
  const skipNextSave = useRef(false);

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
        const dirty = mutatedFields.current;
        if (saved) {
          if (saved.viewerBase && !dirty.has('viewerBase')) setViewerBase(saved.viewerBase);
          if (Array.isArray(saved.followedIds) && !dirty.has('followedIds')) setFollowedIds(new Set(saved.followedIds));
          if (Array.isArray(saved.blockedIds) && !dirty.has('blockedIds')) setBlockedIds(new Set(saved.blockedIds));
          if (Array.isArray(saved.reports) && !dirty.has('reports')) setReports(saved.reports);
          if (Array.isArray(saved.kudoOverrides) && !dirty.has('kudoOverrides')) {
            setKudoOverrides(new Map(saved.kudoOverrides));
          }
          if (Array.isArray(saved.comments) && !dirty.has('comments')) setComments(saved.comments);
          if (dirty.size === 0) skipNextSave.current = true;
        }
        if (savedPhotos.size > 0 && !dirty.has('photos')) setPhotosByTarget(savedPhotos);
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
    if (!persistence || !hydrated) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    const payload: StoredSocialState = {
      viewerBase,
      followedIds: [...followedIds],
      blockedIds: [...blockedIds],
      reports,
      kudoOverrides: [...kudoOverrides.entries()],
      comments,
    };
    void persistence.saveState(payload).catch(() => {});
  }, [persistence, hydrated, viewerBase, followedIds, blockedIds, reports, kudoOverrides, comments]);

  const viewer = useMemo<ClimberProfile>(
    () => ({ ...viewerBase, followingCount: followedIds.size }),
    [viewerBase, followedIds.size],
  );

  const climbers = useMemo<ClimberProfile[]>(
    () =>
      MOCK_CLIMBERS.filter((c) => !blockedIds.has(c.id)).map((c) => {
        const wasFollowed = c.isFollowedByViewer;
        const nowFollowed = followedIds.has(c.id);
        const delta = (nowFollowed ? 1 : 0) - (wasFollowed ? 1 : 0);
        return {
          ...c,
          isFollowedByViewer: nowFollowed,
          followersCount: Math.max(0, c.followersCount + delta),
        };
      }),
    [followedIds, blockedIds],
  );

  const climberById = useMemo(() => new Map(climbers.map((c) => [c.id, c])), [climbers]);

  const commentsByActivity = useMemo(() => {
    const map = new Map<string, ActivityComment[]>();
    for (const c of comments) {
      if (blockedIds.has(c.author.id)) continue;
      const list = map.get(c.activityId);
      if (list) list.push(c);
      else map.set(c.activityId, [c]);
    }
    return map;
  }, [comments, blockedIds]);

  const activities = useMemo<FeedActivity[]>(() => {
    const localOutdoor = journalToActivities(journal, viewer, routeById, photosByTarget);
    const localIndoor = gymSessionsToActivities(gymSessions, viewer, photosByTarget);

    const applySocialState = (a: FeedActivity): FeedActivity => {
      const override = kudoOverrides.get(a.id);
      const hasKudoed = override ?? a.viewerHasKudoed;
      const kudoDelta = (hasKudoed ? 1 : 0) - (a.viewerHasKudoed ? 1 : 0);
      const commentList = commentsByActivity.get(a.id) ?? [];
      const baseMockComments = MOCK_COMMENTS.filter((mc) => mc.activityId === a.id).length;
      const commentsCount = a.sourceId
        ? commentList.length
        : Math.max(0, a.commentsCount + (commentList.length - baseMockComments));
      const author = a.author.id === viewer.id ? viewer : (climberById.get(a.author.id) ?? a.author);
      return {
        ...a,
        author,
        viewerHasKudoed: hasKudoed,
        kudosCount: Math.max(0, a.kudosCount + kudoDelta),
        commentsCount,
      };
    };

    const all = [...localOutdoor, ...localIndoor, ...MOCK_FEED_ACTIVITIES]
      .filter((a) => !blockedIds.has(a.author.id))
      .map(applySocialState);
    return sortActivitiesNewestFirst(all);
  }, [journal, gymSessions, viewer, photosByTarget, kudoOverrides, commentsByActivity, climberById, blockedIds]);

  const viewerStats = useMemo(
    () => computeProfileStats(journal, gymSessions, routeById),
    [journal, gymSessions],
  );

  const updateViewerProfile = useCallback(
    (patch: Partial<Pick<ClimberProfile, 'displayName' | 'handle' | 'bio' | 'homeRegion' | 'homeGymId' | 'homeCragId'>>) => {
      mutatedFields.current.add('viewerBase');
      setViewerBase((prev) => ({
        ...prev,
        ...patch,
        displayName: patch.displayName !== undefined ? patch.displayName.trim() || prev.displayName : prev.displayName,
        handle: patch.handle !== undefined ? patch.handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || prev.handle : prev.handle,
      }));
    },
    [],
  );

  const getFeed = useCallback(
    (filter: FeedFilter) => mergeAndFilterFeed(activities, filter, followedIds, blockedIds, viewer.id),
    [activities, followedIds, blockedIds, viewer.id],
  );

  const getActivity = useCallback(
    (activityId: string) => activities.find((a) => a.id === activityId),
    [activities],
  );

  const getComments = useCallback(
    (activityId: string) => commentsByActivity.get(activityId) ?? [],
    [commentsByActivity],
  );

  const toggleKudo = useCallback(
    (activityId: string) => {
      const target = activities.find((a) => a.id === activityId);
      if (!target) return;
      mutatedFields.current.add('kudoOverrides');
      setKudoOverrides((prev) => {
        const next = new Map(prev);
        next.set(activityId, !target.viewerHasKudoed);
        return next;
      });
    },
    [activities],
  );

  const addComment = useCallback(
    (activityId: string, body: string): ActivityComment | undefined => {
      const trimmed = body.trim();
      if (!trimmed) return undefined;
      mutatedFields.current.add('comments');
      const comment: ActivityComment = {
        id: newTickId(),
        activityId,
        author: viewer,
        body: trimmed,
        createdAt: new Date().toISOString(),
      };
      setComments((prev) => [...prev, comment]);
      return comment;
    },
    [viewer],
  );

  const deleteComment = useCallback((commentId: string) => {
    mutatedFields.current.add('comments');
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  }, []);

  const toggleFollow = useCallback((climberId: string) => {
    if (climberId === INITIAL_VIEWER_PROFILE.id) return;
    mutatedFields.current.add('followedIds');
    setFollowedIds((prev) => {
      const next = new Set(prev);
      if (next.has(climberId)) next.delete(climberId);
      else next.add(climberId);
      return next;
    });
  }, []);

  const isFollowing = useCallback((climberId: string) => followedIds.has(climberId), [followedIds]);

  const getClimberByHandle = useCallback(
    (handle: string) => {
      const normalized = handle.trim().toLowerCase();
      if (normalized === viewer.handle.toLowerCase()) return viewer;
      return climbers.find((c) => c.handle.toLowerCase() === normalized);
    },
    [climbers, viewer],
  );

  const getClimberActivities = useCallback(
    (handle: string) => {
      const target = getClimberByHandle(handle);
      if (!target) return [];
      return activities.filter(
        (a) => a.author.id === target.id && isActivityVisibleToViewer(a, followedIds, blockedIds, viewer.id),
      );
    },
    [activities, blockedIds, followedIds, getClimberByHandle, viewer.id],
  );

  const searchClimbers = useCallback(
    (query: string) => searchClimberProfiles(climbers, query, blockedIds),
    [climbers, blockedIds],
  );

  const blockUser = useCallback((climberId: string) => {
    mutatedFields.current.add('blockedIds');
    mutatedFields.current.add('followedIds');
    setBlockedIds((prev) => new Set(prev).add(climberId));
    setFollowedIds((prev) => {
      if (!prev.has(climberId)) return prev;
      const next = new Set(prev);
      next.delete(climberId);
      return next;
    });
  }, []);

  const reportContent = useCallback(
    (targetType: 'activity' | 'comment' | 'profile', targetId: string, reason: ReportReason) => {
      mutatedFields.current.add('reports');
      setReports((prev) => [...prev, { targetType, targetId, reason, createdAt: new Date().toISOString() }]);
    },
    [],
  );

  const getActivityPhotos = useCallback(
    (targetId: string) => photosByTarget.get(targetId) ?? [],
    [photosByTarget],
  );

  const setActivityPhotos = useCallback(
    (targetId: string, photos: ActivityPhoto[], activityKind: FeedActivityKind | 'unknown' = 'unknown') => {
      mutatedFields.current.add('photos');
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
    () => ({
      viewer,
      viewerStats,
      updateViewerProfile,
      climbers,
      activities,
      getFeed,
      getActivity,
      getComments,
      toggleKudo,
      addComment,
      deleteComment,
      toggleFollow,
      isFollowing,
      getClimberByHandle,
      getClimberActivities,
      searchClimbers,
      blockUser,
      reportContent,
      getActivityPhotos,
      setActivityPhotos,
    }),
    [
      viewer,
      viewerStats,
      updateViewerProfile,
      climbers,
      activities,
      getFeed,
      getActivity,
      getComments,
      toggleKudo,
      addComment,
      deleteComment,
      toggleFollow,
      isFollowing,
      getClimberByHandle,
      getClimberActivities,
      searchClimbers,
      blockUser,
      reportContent,
      getActivityPhotos,
      setActivityPhotos,
    ],
  );

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>;
}

export function useSocial(): SocialContextValue {
  const ctx = useContext(SocialContext);
  if (!ctx) throw new Error('useSocial must be used inside <SocialProvider>');
  return ctx;
}
