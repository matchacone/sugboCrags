/**
 * Which logs are shared, and publishing copies of them to `activities`
 * (docs/social-schema.md §1.1). The logbook on the phone is never changed here.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';
import { ALL_ROUTES } from '../data';
import type { ActivityVisibility, ClimbLog, GymSession, Journal } from '../data/schema';
import { queued } from './db-queue';
import { gymSessionsToActivities, journalToActivities } from './social-repo';
import type { ClimberProfile, FeedActivity } from './social-types';
import { getPreference, setPreference } from './tick-db';

export const sharingKey = (userId: string) => `account.sharing.v1.${userId}`;

export interface SharingState {
  /** Set while sharing is on; logs created from then on are shared. */
  since?: string;
  includePast?: boolean;
  /** Set while the account that turned sharing on is signed out. */
  pausedAt?: string;
  /** Times it was signed out. What was logged then is never shared by itself. */
  gaps?: [string, string][];
  /** Every post on the server must be deleted before anything else is uploaded. */
  removeAll?: boolean;
  /** What this phone has published: source id to a fingerprint of the row. */
  published: Record<string, string>;
}

export const NOT_SHARING: SharingState = { published: {} };

export async function loadSharingState(db: SQLiteDatabase, userId: string): Promise<SharingState> {
  const raw = await getPreference(db, sharingKey(userId));
  if (!raw) return NOT_SHARING;
  try {
    const value = JSON.parse(raw) as SharingState;
    return { ...value, published: value.published ?? {} };
  } catch {
    // Unreadable: not sharing is the safe answer.
    return NOT_SHARING;
  }
}

export const saveSharingState = (db: SQLiteDatabase, userId: string, state: SharingState): Promise<void> =>
  setPreference(db, sharingKey(userId), JSON.stringify(state));

let writes: Promise<unknown> = Promise.resolve();

/** Reads, changes and saves in one step, so a setting change and a running upload cannot undo each other. */
export function updateSharingState(
  db: SQLiteDatabase,
  userId: string,
  update: (state: SharingState) => SharingState,
): Promise<SharingState> {
  const run = writes.then(async () => {
    const next = update(await loadSharingState(db, userId));
    await saveSharingState(db, userId, next);
    return next;
  });
  writes = run.catch(() => {});
  return run;
}

/** Pauses every account's sharing on this phone except `keep`'s: the logbook belongs to the phone. */
export async function pauseSharing(db: SQLiteDatabase, keep?: string): Promise<void> {
  const rows = await queued(() =>
    db.getAllAsync<{ key: string }>('SELECT key FROM preferences WHERE key LIKE ?', `${sharingKey('')}%`),
  );
  for (const { key } of rows) {
    const userId = key.slice(sharingKey('').length);
    if (userId === keep) continue;
    await updateSharingState(db, userId, (s) =>
      s.since && !s.pausedAt ? { ...s, pausedAt: new Date().toISOString() } : s,
    );
  }
}

/** The account is back: closes the time it was signed out. */
export const resumeSharing = (db: SQLiteDatabase, userId: string): Promise<SharingState> =>
  updateSharingState(db, userId, ({ pausedAt, ...s }) =>
    pausedAt ? { ...s, gaps: [...(s.gaps ?? []), [pausedAt, new Date().toISOString()]] } : s,
  );

export type ShareRow = ReturnType<typeof toRow>;

const routeById = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const NOBODY: ClimberProfile = {
  id: '', handle: '', displayName: '', followersCount: 0, followingCount: 0, isFollowedByViewer: false,
};
/** Higher is seen by more people. */
const REACH: Record<ActivityVisibility, number> = { private: 0, followers: 1, public: 2 };
const SENDS_LIMIT = 16000;

/** UTF-8 length: the server's limit counts bytes. */
const bytes = (value: unknown) => encodeURIComponent(JSON.stringify(value)).replace(/%../g, '.').length;
/** The server counts characters, and rejects half of an emoji. */
const clip = (text: string, length: number) => Array.from(text).slice(0, length).join('');
const time = (iso: string) => Date.parse(iso) || 0;

/** Whether something logged then may be shared: after opting in, and not while signed out. */
function allowed(createdAt: string, state: SharingState): boolean {
  const at = time(createdAt);
  if (!state.includePast && at < time(state.since!)) return false;
  return !state.gaps?.some(([from, to]) => at >= time(from) && at < time(to));
}

/**
 * The lines that may go into a post. A climb marked more private than its session is left out, as is
 * one with no result or one logged outside what may be shared.
 */
function shareableLines(journal: Journal, state: SharingState): ClimbLog[] {
  const sessions = new Map(journal.sessions.map((s) => [s.id, s.visibility ?? 'followers']));
  return journal.logs.filter((log) => {
    if (!log.outcome || !allowed(log.createdAt, state)) return false;
    const session = log.sessionId ? sessions.get(log.sessionId) : undefined;
    return !session || !log.visibility || REACH[log.visibility] >= REACH[session];
  });
}

function toRow(a: FeedActivity & { sourceId: string }) {
  const sends = [...(a.sends ?? [])];
  while (bytes(sends) > SENDS_LIMIT) sends.pop();
  return {
    source_id: a.sourceId,
    kind: a.kind,
    visibility: a.visibility,
    occurred_on: a.occurredOn,
    duration_minutes: a.durationMinutes ?? null,
    place_id: a.placeId ?? null,
    place_name: clip(a.placeName.trim(), 120) || 'Outdoor crag',
    region: a.region ?? null,
    title: a.title ? clip(a.title, 80) : null,
    // A single climb's note is private: only session and gym notes are shared.
    summary_text: a.kind !== 'outdoor_send' && a.notes ? clip(a.notes, 4000) : null,
    sends,
    gym_focus: a.gymFocus ?? null,
    // An imported backup may repeat one, and the server limits the list.
    gym_disciplines: [...new Set(a.gymDisciplines ?? [])],
    created_at: a.createdAt,
  };
}

/** The posts that should exist for these logs. */
export function rowsToShare(journal: Journal, gymSessions: readonly GymSession[], state: SharingState): ShareRow[] {
  if (!state.since) return [];
  const activities = [
    ...journalToActivities({ ...journal, logs: shareableLines(journal, state) }, NOBODY, routeById),
    ...gymSessionsToActivities(gymSessions, NOBODY),
  ];
  // A standalone climb whose line was dropped above has no post.
  return activities
    .filter((a): a is FeedActivity & { sourceId: string } => !!a.sourceId)
    .filter((a) => a.visibility !== 'private' && allowed(a.createdAt, state))
    .map(toRow);
}

export function fingerprint(row: ShareRow): string {
  const text = JSON.stringify(row);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) + text.charCodeAt(i)) | 0;
  return `${text.length}:${(hash >>> 0).toString(36)}`;
}

export function planShare(rows: readonly ShareRow[], published: Record<string, string>) {
  const wanted = new Set(rows.map((r) => r.source_id));
  return {
    upserts: rows.filter((r) => published[r.source_id] !== fingerprint(r)),
    removals: Object.keys(published).filter((id) => !wanted.has(id)),
  };
}

export interface SyncResult {
  state: SharingState;
  /** Changes that could not be sent and will be tried again. */
  waiting: number;
}

/** After this many failures to reach the server in a row, the connection is taken to be down. */
const GIVE_UP = 3;

/**
 * Brings the server in line with the logs. `current` turns false when the climber signs out or
 * changes the setting, and nothing more is sent after that; what was already sent is still recorded.
 * With no logbook (it could not be read) only a pending removal of everything runs.
 */
export async function syncShares(
  db: SQLiteDatabase,
  client: SupabaseClient,
  userId: string,
  logbook: { journal: Journal; gymSessions: readonly GymSession[] } | null,
  current: () => boolean,
): Promise<SyncResult> {
  let state = await loadSharingState(db, userId);
  const update = async (change: (s: SharingState) => SharingState) => {
    state = await updateSharingState(db, userId, change);
  };

  if (state.removeAll) {
    if (!current()) return { state, waiting: 0 };
    const { error } = await client.from('activities').delete().eq('author_id', userId);
    if (error) return { state, waiting: 1 };
    await update((s) => ({ ...s, removeAll: false, published: {} }));
  }
  // Turning sharing off is handled above, never by comparison.
  if (!state.since || !logbook || !current()) return { state, waiting: 0 };
  // Normally closed at sign-in; never share while the signed-out time is still open.
  if (state.pausedAt) state = await resumeSharing(db, userId);

  const { upserts, removals } = planShare(rowsToShare(logbook.journal, logbook.gymSessions, state), state.published);
  let waiting = upserts.length + removals.length;
  let unreachable = 0;
  /** A refusal from the server has a code; a failed connection does not. */
  const failed = (error: { code?: string }) => {
    unreachable = error.code ? 0 : unreachable + 1;
  };

  // Removals first: something made private should disappear as soon as it can.
  for (const id of removals) {
    if (!current() || unreachable >= GIVE_UP) break;
    const { error } = await client.from('activities').delete().eq('author_id', userId).eq('source_id', id);
    if (error) {
      failed(error);
      continue;
    }
    unreachable = 0;
    waiting -= 1;
    await update((s) => {
      const published = { ...s.published };
      delete published[id];
      return { ...s, published };
    });
  }

  for (const row of upserts) {
    if (!current() || unreachable >= GIVE_UP) break;
    // Noted before sending: if the answer is lost, the post can still be removed later.
    await update((s) => ({ ...s, published: { ...s.published, [row.source_id]: '' } }));
    if (!current()) break;
    const { error } = await client
      .from('activities')
      .upsert(
        { ...row, author_id: userId, updated_at: new Date().toISOString() },
        { onConflict: 'author_id,source_id' },
      );
    if (error) {
      failed(error);
      continue;
    }
    unreachable = 0;
    waiting -= 1;
    await update((s) => ({ ...s, published: { ...s.published, [row.source_id]: fingerprint(row) } }));
  }

  return { state, waiting };
}
