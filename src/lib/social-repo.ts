/**
 * Pure social repository helpers: convert local SQLite outdoor journal & indoor gym sessions
 * into FeedActivity envelopes, merge with mock/remote feed items, filter, and compute profile stats.
 * Zero React Native imports.
 */
import type { Climb, ClimbLog, Journal, Route } from '../data/schema';
import { deriveRouteTicks } from './journal';
import type {
  ActivityPhoto,
  ClimberProfile,
  FeedActivity,
  FeedFilter,
  GymSession,
  OutdoorSendSummary,
  ProfileStats,
} from './social-types';

const emptyPhotos: ActivityPhoto[] = [];

function climbSummary(log: ClimbLog, climb: Climb, routeById: Map<string, Route>): OutdoorSendSummary {
  const route = climb.routeId ? routeById.get(climb.routeId) : undefined;
  return {
    routeId: climb.routeId,
    name: route?.name ?? climb.name ?? 'Unnamed climb',
    gradeText: route?.gradeFr ?? climb.gradeText,
    outcome: log.outcome ?? 'sent',
    sendStyle: log.sendStyle,
    pitchLabel: log.pitchLabel,
  };
}

/** Converts the viewer's outdoor journal into chronological FeedActivity items. */
export function journalToActivities(
  journal: Journal,
  viewer: ClimberProfile,
  routeById: Map<string, Route>,
  photosByTarget: ReadonlyMap<string, ActivityPhoto[]> = new Map(),
): FeedActivity[] {
  const climbById = new Map(journal.climbs.map((c) => [c.id, c]));
  const logsBySession = new Map<string, ClimbLog[]>();
  const standaloneLogs: ClimbLog[] = [];

  for (const log of journal.logs) {
    if (log.sessionId) {
      const list = logsBySession.get(log.sessionId);
      if (list) list.push(log);
      else logsBySession.set(log.sessionId, [log]);
    } else {
      standaloneLogs.push(log);
    }
  }

  const out: FeedActivity[] = [];

  for (const session of journal.sessions) {
    const lines = logsBySession.get(session.id) ?? [];
    const sends = lines
      .map((line) => {
        const climb = climbById.get(line.climbId);
        return climb ? climbSummary(line, climb, routeById) : undefined;
      })
      .filter((s): s is OutdoorSendSummary => s !== undefined);

    out.push({
      id: `local-session:${session.id}`,
      kind: 'outdoor_session',
      sourceId: session.id,
      author: viewer,
      occurredOn: session.dateIso,
      createdAt: session.createdAt,
      visibility: session.visibility ?? 'followers',
      placeId: session.cragId,
      placeName: session.cragName,
      region: session.region,
      title: session.title,
      durationMinutes: session.durationMinutes,
      notes: session.notes,
      sends,
      photos: photosByTarget.get(session.id) ?? emptyPhotos,
      kudosCount: 0,
      viewerHasKudoed: false,
      commentsCount: 0,
    });
  }

  for (const log of standaloneLogs) {
    const climb = climbById.get(log.climbId);
    if (!climb || !log.dateIso) continue;
    out.push({
      id: `local-log:${log.id}`,
      kind: 'outdoor_send',
      sourceId: log.id,
      author: viewer,
      occurredOn: log.dateIso,
      createdAt: log.createdAt,
      visibility: log.visibility ?? 'followers',
      placeId: climb.cragId,
      placeName: climb.cragName ?? 'Outdoor crag',
      region: climb.region,
      notes: log.notes,
      sends: [climbSummary(log, climb, routeById)],
      photos: photosByTarget.get(log.id) ?? emptyPhotos,
      kudosCount: 0,
      viewerHasKudoed: false,
      commentsCount: 0,
    });
  }

  return out;
}

/** Converts the viewer's indoor gym sessions into FeedActivity items. */
export function gymSessionsToActivities(
  gymSessions: readonly GymSession[],
  viewer: ClimberProfile,
  photosByTarget: ReadonlyMap<string, ActivityPhoto[]> = new Map(),
): FeedActivity[] {
  return gymSessions.map((session) => ({
    id: `local-gym:${session.id}`,
    kind: 'gym_session',
    sourceId: session.id,
    author: viewer,
    occurredOn: session.dateIso,
    createdAt: session.createdAt,
    visibility: session.visibility,
    placeId: session.gymId,
    placeName: session.gymName,
    region: session.region,
    durationMinutes: session.durationMinutes,
    notes: session.notes,
    gymFocus: session.focus,
    gymDisciplines: session.disciplines,
    photos: photosByTarget.get(session.id) ?? emptyPhotos,
    kudosCount: 0,
    viewerHasKudoed: false,
    commentsCount: 0,
  }));
}

export function sortActivitiesNewestFirst(activities: readonly FeedActivity[]): FeedActivity[] {
  return [...activities].sort(
    (a, b) =>
      b.occurredOn.localeCompare(a.occurredOn) ||
      b.createdAt.localeCompare(a.createdAt) ||
      a.id.localeCompare(b.id),
  );
}

export function isActivityVisibleToViewer(
  activity: FeedActivity,
  followedIds: ReadonlySet<string>,
  blockedIds: ReadonlySet<string>,
  viewerId: string,
): boolean {
  if (blockedIds.has(activity.author.id)) return false;
  if (activity.author.id === viewerId) return true;
  if (activity.visibility === 'private') return false;
  if (activity.visibility === 'followers') return followedIds.has(activity.author.id);
  return true;
}

export function mergeAndFilterFeed(
  activities: readonly FeedActivity[],
  filter: FeedFilter,
  followedIds: ReadonlySet<string>,
  blockedIds: ReadonlySet<string>,
  viewerId: string,
): FeedActivity[] {
  const visible = activities.filter((a) => isActivityVisibleToViewer(a, followedIds, blockedIds, viewerId));
  const filtered = visible.filter((a) => {
    if (filter === 'following') return a.author.id === viewerId || followedIds.has(a.author.id);
    if (filter === 'outdoor') return a.kind === 'outdoor_session' || a.kind === 'outdoor_send';
    if (filter === 'indoor') return a.kind === 'gym_session';
    return true;
  });
  return sortActivitiesNewestFirst(filtered);
}

/** Computes profile summary stats while keeping outdoor sends and indoor sessions strictly separate. */
export function computeProfileStats(
  journal: Journal,
  gymSessions: readonly GymSession[],
  routeById: Map<string, Route>,
): ProfileStats {
  const ticks = deriveRouteTicks(journal);
  const days = new Set<string>();
  const sessionDateById = new Map(journal.sessions.map((s) => [s.id, s.dateIso]));

  for (const session of journal.sessions) days.add(session.dateIso);
  for (const log of journal.logs) {
    const d = log.sessionId ? sessionDateById.get(log.sessionId) : log.dateIso;
    if (d) days.add(d);
  }
  for (const gym of gymSessions) days.add(gym.dateIso);

  let hardestRoute: Route | undefined;
  for (const routeId of ticks.sent) {
    const route = routeById.get(routeId);
    if (route?.gradeSortIndex != null) {
      if (!hardestRoute || (hardestRoute.gradeSortIndex ?? -1) < route.gradeSortIndex) {
        hardestRoute = route;
      }
    }
  }

  return {
    outdoorSends: ticks.sent.size,
    indoorSessions: gymSessions.length,
    climbingDays: days.size,
    hardestGradeFr: hardestRoute?.gradeFr,
  };
}

export function searchClimberProfiles(
  profiles: readonly ClimberProfile[],
  query: string,
  blockedIds: ReadonlySet<string>,
): ClimberProfile[] {
  const q = query.trim().toLowerCase();
  return profiles.filter((p) => {
    if (blockedIds.has(p.id)) return false;
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      p.handle.toLowerCase().includes(q) ||
      (p.homeRegion?.toLowerCase().includes(q) ?? false)
    );
  });
}
