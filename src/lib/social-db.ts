/**
 * Local SQLite persistence for the Social Logbook MVP:
 * - Attached photos in the `local_activity_photos` table (created in DB v4).
 * - Viewer profile edits, follows, blocks, reports, kudos overrides, and local comments
 *   in the `preferences` table under `social.mvp.state.v1` (no schema bump required).
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { queued } from './db-queue';
import type {
  ActivityComment,
  ActivityPhoto,
  ClimberProfile,
  FeedActivityKind,
  ReportReason,
  SamplePhotoKey,
} from './social-types';
import { getPreference, setPreference } from './tick-db';

export const SOCIAL_STATE_PREF_KEY = 'social.mvp.state.v1';
/** Where unreadable saved state is copied before the app starts again from the defaults. */
export const SOCIAL_STATE_DAMAGED_KEY = 'social.mvp.state.v1.damaged';

export interface StoredReport {
  targetType: 'activity' | 'comment' | 'profile';
  targetId: string;
  reason: ReportReason;
  createdAt: string;
}

export interface StoredSocialState {
  viewerBase?: ClimberProfile;
  followedIds?: string[];
  blockedIds?: string[];
  reports?: StoredReport[];
  kudoOverrides?: [string, boolean][];
  comments?: ActivityComment[];
}

export interface SocialPersistence {
  loadState: () => Promise<StoredSocialState | null>;
  saveState: (state: StoredSocialState) => Promise<void>;
  loadPhotos: () => Promise<Map<string, ActivityPhoto[]>>;
  savePhotos: (targetId: string, activityKind: FeedActivityKind | 'unknown', photos: ActivityPhoto[]) => Promise<void>;
}

const SAMPLE_KEYS = new Set<SamplePhotoKey>(['cantabaco', 'poog', 'mansorela', 'danao', 'hero-cebu']);

interface PhotoRow {
  id: string;
  activity_kind: string;
  target_id: string;
  local_uri: string;
  width: number;
  height: number;
  caption: string | null;
  sort_order: number;
}

function rowToPhoto(row: PhotoRow): ActivityPhoto {
  const isSample = row.local_uri.startsWith('sample:');
  const sampleKey = isSample ? row.local_uri.slice('sample:'.length) : '';
  return {
    id: row.id,
    ...(SAMPLE_KEYS.has(sampleKey as SamplePhotoKey)
      ? { photoKey: sampleKey as SamplePhotoKey }
      : { uri: row.local_uri }),
    width: row.width,
    height: row.height,
    ...(row.caption ? { caption: row.caption } : {}),
  };
}

/** Null means nothing usable is saved. Rejects if the database cannot be read. */
export async function loadStoredSocialState(db: SQLiteDatabase): Promise<StoredSocialState | null> {
  const raw = await getPreference(db, SOCIAL_STATE_PREF_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as StoredSocialState;
  } catch {
    // Not JSON: handled below, like any other value that is not an object.
  }
  // The next save replaces this value, so keep a copy first.
  await setPreference(db, SOCIAL_STATE_DAMAGED_KEY, raw);
  return null;
}

export function saveStoredSocialState(db: SQLiteDatabase, state: StoredSocialState): Promise<void> {
  return setPreference(db, SOCIAL_STATE_PREF_KEY, JSON.stringify(state));
}

export function loadAllActivityPhotos(db: SQLiteDatabase): Promise<Map<string, ActivityPhoto[]>> {
  return queued(async () => {
    const rows = await db.getAllAsync<PhotoRow>(
      'SELECT id, activity_kind, target_id, local_uri, width, height, caption, sort_order FROM local_activity_photos ORDER BY target_id, sort_order, created_at',
    );
    const map = new Map<string, ActivityPhoto[]>();
    for (const row of rows) {
      const list = map.get(row.target_id);
      const photo = rowToPhoto(row);
      if (list) list.push(photo);
      else map.set(row.target_id, [photo]);
    }
    return map;
  });
}

export function replaceActivityPhotos(
  db: SQLiteDatabase,
  targetId: string,
  activityKind: FeedActivityKind | 'unknown',
  photos: ActivityPhoto[],
  now = new Date(),
): Promise<void> {
  return queued(async () => {
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM local_activity_photos WHERE target_id = ?', targetId);
      const stamp = now.toISOString();
      for (let i = 0; i < Math.min(photos.length, 5); i++) {
        const photo = photos[i]!;
        const localUri = photo.photoKey ? `sample:${photo.photoKey}` : (photo.uri ?? '');
        if (!localUri) continue;
        // Scope static sample IDs by target so reusing a sample photo across activities never collides on PK.
        const rowId = photo.id.startsWith('sample-') ? `${targetId}:${photo.id}:${i}` : photo.id;
        await db.runAsync(
          `INSERT INTO local_activity_photos (
            id, activity_kind, target_id, local_uri, width, height, caption, sort_order, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          rowId,
          activityKind,
          targetId,
          localUri,
          photo.width,
          photo.height,
          photo.caption ?? null,
          i,
          stamp,
        );
      }
    });
  });
}

export function createSQLiteSocialPersistence(db: SQLiteDatabase): SocialPersistence {
  return {
    loadState: () => loadStoredSocialState(db),
    saveState: (state) => saveStoredSocialState(db, state),
    loadPhotos: () => loadAllActivityPhotos(db),
    savePhotos: (targetId, activityKind, photos) => replaceActivityPhotos(db, targetId, activityKind, photos),
  };
}
