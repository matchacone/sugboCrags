/**
 * The signed-in climber's server profile (`profiles`) and its on-device copy
 * (docs/social-schema.md §1.1). Pure mapping and validation plus three preference helpers.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { PhRegion } from '../data/schema';
import { queued } from './db-queue';
import { getPreference, setPreference } from './tick-db';

export const ACCOUNT_PROFILE_PREF_KEY = 'account.profile.v1';

export const PROFILE_COLUMNS =
  'id, handle, display_name, bio, home_region, home_gym_id, home_crag_id, is_private_account, accepted_terms_at';

export interface ProfileInput {
  displayName: string;
  handle: string;
  bio?: string;
  homeRegion?: PhRegion;
  homeGymId?: string;
  homeCragId?: string;
  isPrivate: boolean;
}

export interface AccountProfile extends ProfileInput {
  userId: string;
  /** Unset until first-time setup is finished. */
  acceptedTermsAt?: string;
}

export interface ProfileRow {
  id: string;
  handle: string;
  display_name: string;
  bio: string | null;
  home_region: string | null;
  home_gym_id: string | null;
  home_crag_id: string | null;
  is_private_account: boolean;
  accepted_terms_at: string | null;
}

export function profileFromRow(row: ProfileRow): AccountProfile {
  return {
    userId: row.id,
    handle: row.handle,
    displayName: row.display_name,
    bio: row.bio ?? undefined,
    homeRegion: (row.home_region as PhRegion | null) ?? undefined,
    homeGymId: row.home_gym_id ?? undefined,
    homeCragId: row.home_crag_id ?? undefined,
    isPrivate: row.is_private_account,
    acceptedTermsAt: row.accepted_terms_at ?? undefined,
  };
}

/** The columns a climber may change. An emptied field is written as null. */
export function profileToColumns(input: ProfileInput) {
  return {
    handle: input.handle.trim().toLowerCase(),
    display_name: input.displayName.trim(),
    bio: input.bio?.trim() || null,
    home_region: input.homeRegion ?? null,
    home_gym_id: input.homeGymId ?? null,
    home_crag_id: input.homeCragId ?? null,
    is_private_account: input.isPrivate,
  };
}

/** The same limits as the `profiles` table, so the message is readable. Null means valid. */
export function profileError(input: ProfileInput): string | null {
  const name = input.displayName.trim();
  if (!name || name.length > 50) return 'Enter a display name of up to 50 characters.';
  if (!/^[a-z0-9_]{3,24}$/.test(input.handle.trim().toLowerCase())) {
    return 'Handle: 3 to 24 letters, numbers or underscores.';
  }
  if ((input.bio?.trim().length ?? 0) > 240) return 'Keep the bio to 240 characters.';
  return null;
}

export async function loadCachedProfile(db: SQLiteDatabase): Promise<AccountProfile | null> {
  const raw = await getPreference(db, ACCOUNT_PROFILE_PREF_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<AccountProfile>;
    return value?.userId && value.handle && value.displayName ? (value as AccountProfile) : null;
  } catch {
    return null;
  }
}

export function saveCachedProfile(db: SQLiteDatabase, profile: AccountProfile): Promise<void> {
  return setPreference(db, ACCOUNT_PROFILE_PREF_KEY, JSON.stringify(profile));
}

export function clearCachedProfile(db: SQLiteDatabase): Promise<void> {
  return queued(async () => {
    await db.runAsync('DELETE FROM preferences WHERE key = ?', ACCOUNT_PROFILE_PREF_KEY);
  });
}
