/**
 * On-device SQLite CRUD and pure helpers for indoor gym sessions (database version 4).
 * Indoor gym sessions are strictly separate from outdoor sessions, climbs, and Route ticks.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { isPhRegion } from '../data/regions';
import type { PhRegion } from '../data/schema';
import { isRealDate } from './dates';
import { queued } from './db-queue';
import type { ActivityVisibility, GymDiscipline, GymSession, GymSessionFocus, GymSessionInput } from './social-types';
import { newTickId } from './ticks';

export const GYM_FOCUS_OPTIONS: readonly { value: GymSessionFocus; label: string }[] = [
  { value: 'training', label: 'Training' },
  { value: 'hard-climbing', label: 'Hard climbing' },
  { value: 'projecting', label: 'Projecting' },
];

export const GYM_FOCUS_LABEL: Record<GymSessionFocus, string> = {
  training: 'Training',
  'hard-climbing': 'Hard climbing',
  projecting: 'Projecting',
};

export const GYM_DISCIPLINE_OPTIONS: readonly { value: GymDiscipline; label: string }[] = [
  { value: 'bouldering', label: 'Bouldering' },
  { value: 'top-rope', label: 'Top rope' },
  { value: 'lead', label: 'Lead' },
];

export const GYM_DISCIPLINE_LABEL: Record<GymDiscipline, string> = {
  bouldering: 'Bouldering',
  'top-rope': 'Top rope',
  lead: 'Lead',
};

const VALID_FOCUS = new Set<GymSessionFocus>(['training', 'hard-climbing', 'projecting']);
const VALID_DISCIPLINE = new Set<GymDiscipline>(['bouldering', 'top-rope', 'lead']);
const VALID_VISIBILITY = new Set<ActivityVisibility>(['public', 'followers', 'private']);

export class GymSessionError extends Error {}

export function formatDuration(minutes: number): string {
  const mins = Math.max(1, Math.round(minutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function validateGymSessionInput(input: GymSessionInput): GymSessionInput {
  const gymName = input.gymName.trim();
  if (!gymName) throw new GymSessionError('Choose or enter a gym.');
  if (!isRealDate(input.dateIso)) throw new GymSessionError('Enter a real date as YYYY-MM-DD.');
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 1 || input.durationMinutes > 1440) {
    throw new GymSessionError('Duration must be between 1 and 1440 minutes.');
  }
  if (!VALID_FOCUS.has(input.focus)) throw new GymSessionError('Choose a session focus.');
  if (!VALID_VISIBILITY.has(input.visibility)) throw new GymSessionError('Choose a visibility setting.');
  const disciplines = [...new Set(input.disciplines.filter((d) => VALID_DISCIPLINE.has(d)))];
  const city = input.city?.trim() || undefined;
  const region = input.region && isPhRegion(input.region) ? input.region : undefined;
  const notes = input.notes?.trim() || undefined;
  const gymId = input.gymId?.trim() || undefined;

  return {
    gymId,
    gymName,
    city,
    region,
    dateIso: input.dateIso,
    durationMinutes: input.durationMinutes,
    focus: input.focus,
    disciplines,
    notes,
    visibility: input.visibility,
  };
}

interface GymSessionRow {
  id: string;
  gym_id: string | null;
  gym_name: string;
  city: string | null;
  region: string | null;
  date_iso: string;
  duration_minutes: number;
  focus: string;
  disciplines_json: string;
  notes: string | null;
  visibility: string;
  created_at: string;
  updated_at: string;
}

function parseDisciplines(raw: string): GymDiscipline[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((d): d is GymDiscipline => typeof d === 'string' && VALID_DISCIPLINE.has(d as GymDiscipline));
  } catch {
    return [];
  }
}

function fromRow(row: GymSessionRow): GymSession {
  return {
    id: row.id,
    gymId: row.gym_id ?? undefined,
    gymName: row.gym_name,
    city: row.city ?? undefined,
    region: (row.region ?? undefined) as PhRegion | undefined,
    dateIso: row.date_iso,
    durationMinutes: row.duration_minutes,
    focus: row.focus as GymSessionFocus,
    disciplines: parseDisciplines(row.disciplines_json),
    notes: row.notes ?? undefined,
    visibility: row.visibility as ActivityVisibility,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Unqueued: only for use inside a transaction or queued block. Everything else calls getGymSessions. */
export async function selectGymSessions(db: SQLiteDatabase): Promise<GymSession[]> {
  const rows = await db.getAllAsync<GymSessionRow>(
    'SELECT * FROM gym_sessions WHERE deleted_at IS NULL ORDER BY date_iso DESC, created_at DESC, id DESC',
  );
  return rows.map(fromRow);
}

export const getGymSessions = (db: SQLiteDatabase): Promise<GymSession[]> =>
  queued(() => selectGymSessions(db));

export const addGymSession = (db: SQLiteDatabase, rawInput: GymSessionInput, now = new Date()): Promise<GymSession> =>
  queued(async () => {
    const input = validateGymSessionInput(rawInput);
    const stamp = now.toISOString();
    const session: GymSession = {
      id: newTickId(),
      ...input,
      createdAt: stamp,
      updatedAt: stamp,
    };
    await db.runAsync(
      `INSERT INTO gym_sessions (
        id, gym_id, gym_name, city, region, date_iso, duration_minutes, focus, disciplines_json, notes, visibility, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      session.id,
      session.gymId ?? null,
      session.gymName,
      session.city ?? null,
      session.region ?? null,
      session.dateIso,
      session.durationMinutes,
      session.focus,
      JSON.stringify(session.disciplines),
      session.notes ?? null,
      session.visibility,
      session.createdAt,
      session.updatedAt,
    );
    return session;
  });

export const updateGymSession = (
  db: SQLiteDatabase,
  id: string,
  rawInput: GymSessionInput,
  now = new Date(),
): Promise<GymSession> =>
  queued(async () => {
    const existing = await db.getFirstAsync<GymSessionRow>(
      'SELECT * FROM gym_sessions WHERE id = ? AND deleted_at IS NULL',
      id,
    );
    if (!existing) throw new GymSessionError('That gym session no longer exists.');
    const input = validateGymSessionInput(rawInput);
    const updatedAt = now.toISOString();
    await db.runAsync(
      `UPDATE gym_sessions
       SET gym_id = ?, gym_name = ?, city = ?, region = ?, date_iso = ?, duration_minutes = ?, focus = ?, disciplines_json = ?, notes = ?, visibility = ?, updated_at = ?
       WHERE id = ?`,
      input.gymId ?? null,
      input.gymName,
      input.city ?? null,
      input.region ?? null,
      input.dateIso,
      input.durationMinutes,
      input.focus,
      JSON.stringify(input.disciplines),
      input.notes ?? null,
      input.visibility,
      updatedAt,
      id,
    );
    return {
      id,
      ...input,
      createdAt: existing.created_at,
      updatedAt,
    };
  });

export const deleteGymSession = (db: SQLiteDatabase, id: string): Promise<GymSession | undefined> =>
  queued(async () => {
    const existing = await db.getFirstAsync<GymSessionRow>(
      'SELECT * FROM gym_sessions WHERE id = ? AND deleted_at IS NULL',
      id,
    );
    if (!existing) return undefined;
    await db.runAsync('DELETE FROM gym_sessions WHERE id = ?', id);
    return fromRow(existing);
  });

export const restoreGymSession = (db: SQLiteDatabase, session: GymSession): Promise<void> =>
  queued(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO gym_sessions (
        id, gym_id, gym_name, city, region, date_iso, duration_minutes, focus, disciplines_json, notes, visibility, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      session.id,
      session.gymId ?? null,
      session.gymName,
      session.city ?? null,
      session.region ?? null,
      session.dateIso,
      session.durationMinutes,
      session.focus,
      JSON.stringify(session.disciplines),
      session.notes ?? null,
      session.visibility,
      session.createdAt,
      session.updatedAt,
    );
  });
