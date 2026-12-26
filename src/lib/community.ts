/**
 * Reading other climbers' posts, reporting and blocking (docs/social-schema.md §1.1).
 * Everything in another climber's row is checked here before any screen sees it.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { GYM_DISCIPLINE_LABEL, GYM_FOCUS_LABEL } from './gym-sessions-db';
import { SENT_STYLES } from './ticks';
import type { ClimberProfile, FeedActivity, OutdoorSendSummary, ReportReason } from './social-types';

export const FEED_LIMIT = 50;

const PROFILE = 'id,handle,display_name,bio,home_region,home_gym_id,home_crag_id,is_private_account';
const COLUMNS =
  'id,author_id,kind,visibility,occurred_on,duration_minutes,place_id,place_name,region,title,summary_text,' +
  `sends,gym_focus,gym_disciplines,created_at,author:profiles!activities_author_id_fkey(${PROFILE})`;

export interface BlockedClimber {
  id: string;
  /** Absent when that climber has blocked the viewer too. */
  handle?: string;
  displayName: string;
}

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, limit: number): string | undefined =>
  typeof value === 'string' && value.trim() ? Array.from(value).slice(0, limit).join('') : undefined;
const known = <T extends string>(value: unknown, labels: Record<T, string>): T | undefined =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(labels, value) ? (value as T) : undefined;

export function toClimber(row: unknown): ClimberProfile | null {
  if (!isRow(row)) return null;
  const id = text(row.id, 64);
  const handle = text(row.handle, 30);
  if (!id || !handle) return null;
  return {
    id,
    handle,
    displayName: text(row.display_name, 60) ?? handle,
    bio: text(row.bio, 300),
    homeRegion: text(row.home_region, 60) as ClimberProfile['homeRegion'],
    homeGymId: text(row.home_gym_id, 80),
    homeCragId: text(row.home_crag_id, 80),
    followersCount: 0,
    followingCount: 0,
    isFollowedByViewer: false,
    isPrivate: row.is_private_account === true,
  };
}

function toSend(value: unknown): OutdoorSendSummary | null {
  if (!isRow(value)) return null;
  const name = text(value.name, 120);
  if (!name) return null;
  return {
    routeId: text(value.routeId, 120),
    name,
    gradeText: text(value.gradeText, 12),
    outcome: value.outcome === 'attempted' ? 'attempted' : 'sent',
    sendStyle: SENT_STYLES.find((style) => style === value.sendStyle),
    pitchLabel: text(value.pitchLabel, 20),
  };
}

export function toActivity(row: unknown): FeedActivity | null {
  if (!isRow(row)) return null;
  const author = toClimber(row.author);
  const id = text(row.id, 64);
  const occurredOn = typeof row.occurred_on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.occurred_on);
  const kind = row.kind;
  if (!author || !id || !occurredOn) return null;
  if (kind !== 'outdoor_session' && kind !== 'outdoor_send' && kind !== 'gym_session') return null;
  const minutes = row.duration_minutes;
  const disciplines = Array.isArray(row.gym_disciplines) ? row.gym_disciplines : [];
  // No sourceId: that marks a log of the viewer's own, which can be edited and deleted.
  return {
    id,
    kind,
    author,
    occurredOn: row.occurred_on as string,
    createdAt: text(row.created_at, 40) ?? '',
    visibility: row.visibility === 'public' ? 'public' : 'followers',
    placeId: text(row.place_id, 80),
    placeName: text(row.place_name, 120) ?? 'Unknown place',
    region: text(row.region, 60) as FeedActivity['region'],
    title: text(row.title, 80),
    durationMinutes: typeof minutes === 'number' && minutes > 0 && minutes <= 1440 ? Math.round(minutes) : undefined,
    notes: text(row.summary_text, 4000),
    sends: (Array.isArray(row.sends) ? row.sends.slice(0, 200) : [])
      .map(toSend)
      .filter((s): s is OutdoorSendSummary => !!s),
    gymFocus: known(row.gym_focus, GYM_FOCUS_LABEL),
    gymDisciplines: [...new Set(disciplines.flatMap((d) => known(d, GYM_DISCIPLINE_LABEL) ?? []))],
    photos: [],
    kudosCount: 0,
    viewerHasKudoed: false,
    commentsCount: 0,
  };
}

const toActivities = (rows: unknown): FeedActivity[] =>
  (Array.isArray(rows) ? rows : []).map(toActivity).filter((a): a is FeedActivity => !!a);

/**
 * The newest posts of others that row-level security lets the viewer read, from `authors` only when
 * given. Null when unreachable.
 */
export async function fetchFeed(
  client: SupabaseClient,
  userId: string,
  authors?: readonly string[],
): Promise<FeedActivity[] | null> {
  if (authors && !authors.length) return [];
  const all = client.from('activities').select(COLUMNS).neq('author_id', userId).is('deleted_at', null);
  const { data, error } = await (authors ? all.in('author_id', authors as string[]) : all)
    .order('created_at', { ascending: false })
    .limit(FEED_LIMIT);
  return error ? null : toActivities(data);
}

/** A climber and their posts. `climber` is null when there is none to see. Null when unreachable. */
export async function fetchClimber(
  client: SupabaseClient,
  climberId: string,
): Promise<{ climber: ClimberProfile | null; posts: FeedActivity[] } | null> {
  const [profile, posts] = await Promise.all([
    client.from('profiles').select(PROFILE).eq('id', climberId).maybeSingle(),
    client
      .from('activities')
      .select(COLUMNS)
      .eq('author_id', climberId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(FEED_LIMIT),
  ]);
  if (profile.error || posts.error) return null;
  return { climber: toClimber(profile.data), posts: toActivities(posts.data) };
}

export async function sendReport(
  client: SupabaseClient,
  userId: string,
  target: { type: 'activity' | 'profile'; id: string },
  reason: ReportReason,
  details: string,
): Promise<boolean> {
  const { error } = await client.from('content_reports').insert({
    reporter_id: userId,
    target_type: target.type,
    target_id: target.id,
    reason,
    details: text(details.trim(), 500) ?? null,
  });
  return !error;
}

export async function blockClimber(client: SupabaseClient, userId: string, climberId: string): Promise<boolean> {
  const { error } = await client.from('user_blocks').insert({ blocker_id: userId, blocked_id: climberId });
  // Already blocked, from another phone perhaps.
  return !error || error.code === '23505';
}

export async function unblockClimber(client: SupabaseClient, userId: string, climberId: string): Promise<boolean> {
  const { error } = await client.from('user_blocks').delete().eq('blocker_id', userId).eq('blocked_id', climberId);
  return !error;
}

export async function fetchBlocked(client: SupabaseClient): Promise<BlockedClimber[] | null> {
  const { data, error } = await client.rpc('blocked_climbers');
  if (error) return null;
  return ((data ?? []) as Row[]).flatMap((row) => {
    const id = text(row.id, 64);
    if (!id) return [];
    const handle = text(row.handle, 30);
    return [{ id, handle, displayName: text(row.display_name, 60) ?? handle ?? 'Blocked climber' }];
  });
}

export type FollowStatus = 'accepted' | 'pending';

export interface Follows {
  following: { climber: ClimberProfile; status: FollowStatus }[];
  followers: ClimberProfile[];
  /** Waiting for the viewer's answer. */
  requests: ClimberProfile[];
}

export const NO_FOLLOWS: Follows = { following: [], followers: [], requests: [] };

/** Who the viewer follows and who follows them. Null when unreachable. */
export async function fetchFollows(client: SupabaseClient, userId: string): Promise<Follows | null> {
  const { data, error } = await client
    .from('follows')
    .select(
      `follower_id,following_id,status,follower:profiles!follows_follower_id_fkey(${PROFILE}),` +
        `following:profiles!follows_following_id_fkey(${PROFILE})`,
    )
    .or(`follower_id.eq.${userId},following_id.eq.${userId}`)
    .order('created_at', { ascending: false });
  if (error) return null;
  const follows: Follows = { following: [], followers: [], requests: [] };
  for (const row of (data ?? []) as unknown as Row[]) {
    const status: FollowStatus = row.status === 'accepted' ? 'accepted' : 'pending';
    const mine = row.follower_id === userId;
    // A blocked climber's profile is hidden, which leaves nothing to show.
    const climber = toClimber(mine ? row.following : row.follower);
    if (!climber) continue;
    if (mine) follows.following.push({ climber, status });
    else if (status === 'accepted') follows.followers.push(climber);
    else follows.requests.push(climber);
  }
  return follows;
}

/** Climbers who finished setup, by name or handle. Null when unreachable. */
export async function searchClimbers(
  client: SupabaseClient,
  userId: string,
  query: string,
): Promise<ClimberProfile[] | null> {
  // These have a meaning inside the filter.
  const term = query.replace(/[%,()*\\"':.]/g, '_').trim().slice(0, 40);
  if (term.length < 2) return [];
  const { data, error } = await client
    .from('profiles')
    .select(PROFILE)
    .or(`handle.ilike.%${term}%,display_name.ilike.%${term}%`)
    .not('accepted_terms_at', 'is', null)
    .neq('id', userId)
    .order('handle')
    .limit(20);
  if (error) return null;
  return ((data ?? []) as unknown[]).map(toClimber).filter((c): c is ClimberProfile => !!c);
}

/** How many follow this climber, and how many they follow. Null when unreachable or not to be known. */
export async function fetchFollowCounts(
  client: SupabaseClient,
  climberId: string,
): Promise<{ followers: number; following: number } | null> {
  const { data, error } = await client.rpc('follow_counts', { climber: climberId });
  const row = (data as { followers: number; following: number }[] | null)?.[0];
  return error || !row ? null : { followers: Number(row.followers), following: Number(row.following) };
}

/** The server makes this a request when the account is private. */
export async function followClimber(client: SupabaseClient, userId: string, climberId: string): Promise<boolean> {
  const { error } = await client.from('follows').insert({ follower_id: userId, following_id: climberId });
  return !error || error.code === '23505';
}

/** Ends a follow or a request, from either side. */
export async function deleteFollow(client: SupabaseClient, followerId: string, followingId: string): Promise<boolean> {
  const { error } = await client.from('follows').delete().eq('follower_id', followerId).eq('following_id', followingId);
  return !error;
}

export async function approveFollow(client: SupabaseClient, userId: string, followerId: string): Promise<boolean> {
  const { error } = await client
    .from('follows')
    .update({ status: 'accepted' })
    .eq('follower_id', followerId)
    .eq('following_id', userId);
  return !error;
}
