/**
 * Upgrades to database version 3, run on database files so that they can be closed and reopened.
 * Node's SQLite stands in for expo-sqlite; this is not a test of a phone.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SQLiteDatabase } from 'expo-sqlite';
import { ALL_ROUTES } from '../../src/data';
import type { BackupRecords, TickEntry } from '../../src/data/schema';
import { newestFirst } from '../../src/lib/dates';
import { deriveRouteTicks, derivedPyramid } from '../../src/lib/journal';
import { entriesFromJournal, ticksFromJournal } from '../../src/lib/journal-adapter';
import { importFullBackup, importRecords, mergeGymSessions, readFullBackup } from '../../src/lib/backup-db';
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import { addVisit, reviseMark } from '../../src/lib/journal-edit';
import { logStats } from '../../src/lib/journal-stats';
import { applyCommand, getJournal } from '../../src/lib/journal-db';
import { getAllTicks, getPreference, migrateDbIfNeeded, DATABASE_VERSION } from '../../src/lib/tick-db';
import { addGymSession, getGymSessions } from '../../src/lib/gym-sessions-db';
import { loadAllActivityPhotos, replaceActivityPhotos } from '../../src/lib/social-db';
import { SAMPLE_ACTIVITY_PHOTOS } from '../../src/data/mock-social';
import { computeGradePyramid, computeProgress, projectRouteIds, sentRouteIds } from '../../src/lib/ticks';
import { R, legacy, tick } from './legacyFixtures';
import { nodeDb } from './nodeDb';
import { dump, oldDatabase } from './oldSchemas';

const byId = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const dir = mkdtempSync(join(tmpdir(), 'sugbocrags-'));
let files = 0;
const newFile = () => join(dir, `${++files}.db`);
const open: SQLiteDatabase[] = [];
/** A database file that is closed before the folder is removed; Windows cannot delete an open one. */
function fileDb(path: string): SQLiteDatabase {
  const d = nodeDb(path);
  open.push(d);
  return d;
}
afterAll(async () => {
  for (const d of open) await d.closeAsync().catch(() => {}); // some are closed already
  rmSync(dir, { recursive: true, force: true });
});

const sorted = <T extends { id: string; dateIso: string; createdAt: string }>(list: T[]) => [...list].sort(newestFirst);
const version = async (d: SQLiteDatabase) =>
  (await d.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!.user_version;

/** What the current screens read, against what was stored before. */
async function expectSameRecords(d: SQLiteDatabase, records: BackupRecords) {
  const journal = await getJournal(d);
  expect(ticksFromJournal(journal)).toEqual(sorted(records.ticks));
  expect(entriesFromJournal(journal)).toEqual(sorted(records.entries));
}

async function upgraded(from: 1 | 2, records: BackupRecords = legacy) {
  const path = newFile();
  const d = fileDb(path);
  await oldDatabase(d, from, records);
  await migrateDbIfNeeded(d);
  return { d, path };
}

it.each([1, 2] as const)('restores the documented v%i seed after upgrade, restart and export', async (from) => {
  const text = readFileSync(join(__dirname, '../../docs/upgrade-test/seed-v' + from + '.json'), 'utf8');
  const { ticks: seedTicks, entries = [] } = JSON.parse(text) as BackupRecords;
  const seed = { ticks: seedTicks, entries };
  const { d, path } = await upgraded(from, seed);
  await d.closeAsync();
  const reopened = fileDb(path);
  await migrateDbIfNeeded(reopened);
  await expectSameRecords(reopened, seed);
  const journal = await getJournal(reopened);
  const ticks = deriveRouteTicks(journal);
  expect(ticks.sent.size).toBe(2);
  expect(ticks.projects.size).toBe(1);
  expect(ticks.partials).toHaveLength(1);
  expect(logStats(journal)).toMatchObject(from === 1
    ? { climbs: 3, sends: 2, cragDays: 3 }
    : { climbs: 5, sends: 3, cragDays: 5 });
  const clean = fileDb(newFile());
  await migrateDbIfNeeded(clean);
  const backup = parseBackup(JSON.stringify(buildExport(journal, 'FR')));
  const restored = await importRecords(clean, backup);
  expect(restored.added).toMatchObject({ ticks: 4, entries: seed.entries.length });
  await expectSameRecords(clean, seed);
  for (const copy of [backup, parseBackup(text)]) {
    expect(await importRecords(clean, copy)).toMatchObject({
      added: { ticks: 0, entries: 0, standaloneClimbs: 0 }, skipped: 4 + seed.entries.length, renamed: 0,
    });
  }
  await applyCommand(reopened, reviseMark('seed-project', '2026-10-09', 'Updated'));
  await reopened.closeAsync();
  const finalDb = fileDb(path);
  await migrateDbIfNeeded(finalDb);
  const final = await getJournal(finalDb);
  expect(final.projectMarks).toEqual([{
    ...journal.projectMarks[0], dateIso: '2026-10-09', notes: 'Updated', updatedAt: expect.any(String),
  }]);
  expect(final.logs).toEqual(journal.logs);
  await applyCommand(finalDb, reviseMark('seed-project', '2026-10-09', ''));
  expect((await getJournal(finalDb)).projectMarks[0]?.notes).toBeUndefined();
});

it('creates an empty version 3 database on a fresh install, once', async () => {
  const d = fileDb(newFile());
  await migrateDbIfNeeded(d);
  const first = await dump(d);
  await migrateDbIfNeeded(d);
  expect(await dump(d)).toEqual(first);
  expect(await version(d)).toBe(DATABASE_VERSION);
  expect(await getJournal(d)).toEqual({ sessions: [], climbs: [], logs: [], projectMarks: [] });
  expect(await d.getFirstAsync('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
});

it('upgrades version 2 keeping every tick, visit and personal climb, and the old tables', async () => {
  const { d, path } = await upgraded(2);
  expect(await version(d)).toBe(DATABASE_VERSION);
  await expectSameRecords(d, legacy);
  expect(await getAllTicks(d)).toHaveLength(legacy.ticks.length);

  await d.closeAsync();
  const reopened = fileDb(path);
  await migrateDbIfNeeded(reopened);
  await expectSameRecords(reopened, legacy);
  expect(await reopened.getFirstAsync('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
});

it('upgrades version 1 through version 2 in one step', async () => {
  const records = { ticks: legacy.ticks, entries: [] };
  const { d } = await upgraded(1, records);
  expect(await version(d)).toBe(DATABASE_VERSION);
  await expectSameRecords(d, records);
  expect(await d.getAllAsync('SELECT * FROM log_entries')).toEqual([]);
});

it('keeps preferences', async () => {
  const d = fileDb(newFile());
  await oldDatabase(d, 2, legacy);
  await d.runAsync("INSERT INTO preferences VALUES ('grade_system', 'YDS')");
  await migrateDbIfNeeded(d);
  expect(await getPreference(d, 'grade_system')).toBe('YDS');
});

it('keeps projects and the pyramid, and changes sent routes only where just pitches were sent', async () => {
  const { d } = await upgraded(2);
  const derived = deriveRouteTicks(await getJournal(d));

  const lost = [...sentRouteIds(legacy.ticks)].filter((id) => !derived.sent.has(id));
  expect(lost).toEqual([R.wildBoyz]);
  expect(derived.sent).toEqual(sentRouteIds(legacy.ticks.filter((t) => !t.pitchLabel)));
  expect(derivedPyramid(derived.sends, byId)).toEqual(computeGradePyramid(legacy.ticks, byId));
  expect(computeProgress(ALL_ROUTES, derived.sent).sent).toBe(computeProgress(ALL_ROUTES, sentRouteIds(legacy.ticks)).sent - 1);
  // The mark behind the pitch sends was hidden by them before; it was never removed.
  expect([...derived.projects].sort()).toEqual([...projectRouteIds(legacy.ticks), R.wildBoyz].sort());
  expect(derived.partials.map((p) => p.routeId)).toEqual([R.wildBoyz]);
});

it('creates project marks only from project ticks', async () => {
  const { d } = await upgraded(2);
  expect((await getJournal(d)).projectMarks.map((m) => m.id).sort()).toEqual(['boyz-mark', 'mark']);
});

describe('IDs that collide', () => {
  const clash = (ticks: TickEntry[], entryIds: string[], visitId?: string): BackupRecords => {
    const [visit, climb] = legacy.entries;
    return {
      ticks,
      entries: [...entryIds.map((id) => ({ ...climb!, id })), ...(visitId ? [{ ...visit!, id: visitId }] : [])],
    };
  };

  it.each<[string, BackupRecords]>([
    ['a tick and a personal climb', clash([tick('same', R.goldenSplit, 'redpoint', '2025-01-01')], ['same'])],
    ['a tick named like a converted line', clash([tick('entry:x', R.goldenSplit, 'redpoint', '2025-01-01')], ['x'])],
    ['a climb named like a route climb', clash([tick('t', R.goldenSplit, 'redpoint', '2025-01-01')], [`route:${R.goldenSplit}`])],
    ['a visit named like a route climb', clash([tick('t', R.goldenSplit, 'redpoint', '2025-01-01')], ['x'], `route:${R.goldenSplit}`)],
    ['lines that would collide after a suffix', clash([tick('entry:x', R.goldenSplit, 'redpoint', '2025-01-01')], ['x', 'x~2'])],
  ])('keeps both: %s', async (_, records) => {
    const { d } = await upgraded(2, records);
    expect(await version(d)).toBe(DATABASE_VERSION);
    await expectSameRecords(d, records);
  });
});

/**
 * Every database call the upgrade makes is interrupted in turn: once as an error, and once as the
 * app being killed, with the file closed under the open transaction.
 */
describe.each([
  ['an error', false],
  ['the app closing', true],
])('interrupted by %s', (_, kill) => {
  function interrupting(d: SQLiteDatabase, failAt: number): SQLiteDatabase {
    let calls = 0;
    const guard =
      <T extends (...args: never[]) => Promise<unknown>>(method: T) =>
      async (...args: Parameters<T>) => {
        if (++calls === failAt) {
          if (kill) await d.closeAsync();
          throw new Error('interrupted');
        }
        return method(...args);
      };
    return {
      ...d,
      execAsync: guard(d.execAsync),
      runAsync: guard(d.runAsync as never),
      getAllAsync: guard(d.getAllAsync as never),
      getFirstAsync: guard(d.getFirstAsync as never),
    } as SQLiteDatabase;
  }

  const small: BackupRecords = {
    ticks: [legacy.ticks[0]!, legacy.ticks[5]!],
    entries: legacy.entries.slice(0, 2),
  };

  it.each([0, 1, 2, 3] as const)('leaves a version %i database as it was, at every step', async (from) => {
    let failures = 0;
    for (let failAt = 1; ; failAt++) {
      const path = newFile();
      const seeded = fileDb(path);
      if (from) await oldDatabase(seeded, from, small);
      const before = await dump(seeded);

      try {
        await migrateDbIfNeeded(interrupting(seeded, failAt));
        break; // past the last call
      } catch (e) {
        expect((e as Error).message).toBe('interrupted');
      }
      failures++;
      if (!kill) await seeded.closeAsync();

      const reopened = fileDb(path);
      expect(await dump(reopened)).toEqual(before);
      await migrateDbIfNeeded(reopened);
      expect(await version(reopened)).toBe(DATABASE_VERSION);
      if (from === 2 || from === 3) await expectSameRecords(reopened, small);
      await reopened.closeAsync();
    }
    expect(failures).toBeGreaterThanOrEqual(from === 3 ? 2 : 5);
  });
});

it('leaves a database from a newer app version alone', async () => {
  const d = fileDb(newFile());
  await d.execAsync(`PRAGMA user_version = ${DATABASE_VERSION + 1}`);
  await migrateDbIfNeeded(d);
  expect(await dump(d)).toMatchObject({ version: { user_version: DATABASE_VERSION + 1 }, schema: [] });
});

it('upgrades a real version 3 database via VERSION_4_ALTER without losing records', async () => {
  const path = newFile();
  const d = fileDb(path);
  await oldDatabase(d, 3, legacy);
  expect(await version(d)).toBe(3);

  await migrateDbIfNeeded(d);
  expect(await version(d)).toBe(DATABASE_VERSION);
  await expectSameRecords(d, legacy);

  // Verify ALTER-added columns on sessions accept v4 fields on an upgraded v3 DB.
  await applyCommand(
    d,
    addVisit({
      cragId: 'cantabaco',
      dateIso: '2026-12-19',
      durationMinutes: 150,
      title: 'Upgraded v3 session',
      notes: 'Clean upgrade',
      visibility: 'public',
    }),
  );
  const journal = await getJournal(d);
  expect(journal.sessions.some((s) => s.title === 'Upgraded v3 session' && s.durationMinutes === 150 && s.visibility === 'public')).toBe(true);

  const created = await addGymSession(d, {
    gymId: 'rock-on-boulder-gym',
    gymName: 'Rock On Boulder Gym',
    city: 'Cebu City',
    region: 'Central Visayas',
    dateIso: '2026-12-16',
    durationMinutes: 90,
    focus: 'training',
    disciplines: ['bouldering'],
    notes: '4x4s',
    visibility: 'followers',
  });
  expect(await getGymSessions(d)).toEqual([created]);
});

it('imports Backup V4 gym sessions atomically without deadlocking and skips existing/soft-deleted IDs', async () => {
  const d = fileDb(newFile());
  await migrateDbIfNeeded(d);
  const gymA = {
    id: 'gym-a',
    gymId: 'rock-on-boulder-gym',
    gymName: 'Rock On Boulder Gym',
    city: 'Cebu City',
    region: 'Central Visayas' as const,
    dateIso: '2026-12-18',
    durationMinutes: 90,
    focus: 'projecting' as const,
    disciplines: ['bouldering' as const],
    notes: 'Board climbs',
    visibility: 'followers' as const,
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
  };
  const gymDeleted = { ...gymA, id: 'gym-deleted', gymName: 'Deleted Gym' };

  // Seed a soft-deleted row to ensure mergeGymSessions skips it instead of failing UNIQUE(id).
  await d.runAsync(
    `INSERT INTO gym_sessions (id, gym_name, date_iso, duration_minutes, focus, disciplines_json, visibility, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, '[]', 'followers', ?, ?, ?)`,
    gymDeleted.id,
    gymDeleted.gymName,
    gymDeleted.dateIso,
    gymDeleted.durationMinutes,
    gymDeleted.focus,
    gymDeleted.createdAt,
    gymDeleted.updatedAt,
    '2026-12-19T00:00:00.000Z',
  );

  const merged = await mergeGymSessions(d, [gymA, gymDeleted]);
  expect(merged.added).toBe(1);
  expect(merged.skipped).toBe(1);
  expect(merged.stored).toEqual([gymA]);

  // Verify full V4 read + single-transaction import into a fresh DB.
  const snapshot = await readFullBackup(d);
  expect(snapshot.gymSessions).toEqual([gymA]);

  const clean = fileDb(newFile());
  await migrateDbIfNeeded(clean);
  const res = await importFullBackup(clean, snapshot.journal, snapshot.gymSessions);
  expect(res.addedGymSessions).toBe(1);
  expect(res.storedGymSessions).toEqual([gymA]);
  const resRepeat = await importFullBackup(clean, snapshot.journal, snapshot.gymSessions);
  expect(resRepeat.addedGymSessions).toBe(0);
  expect(resRepeat.skipped).toBe(1);
});

it('persists the same sample photo across multiple activities without PRIMARY KEY collisions', async () => {
  const d = fileDb(newFile());
  await migrateDbIfNeeded(d);
  const sample = SAMPLE_ACTIVITY_PHOTOS[0]!.photo;

  await replaceActivityPhotos(d, 'session-1', 'outdoor_session', [sample]);
  await replaceActivityPhotos(d, 'session-2', 'gym_session', [sample]);

  const loaded = await loadAllActivityPhotos(d);
  expect(loaded.get('session-1')).toHaveLength(1);
  expect(loaded.get('session-2')).toHaveLength(1);
  expect(loaded.get('session-1')?.[0]?.photoKey).toBe('cantabaco');
  expect(loaded.get('session-2')?.[0]?.photoKey).toBe('cantabaco');
});

describe('the new tables refuse', () => {
  const stamp = "'2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z'";
  const session = (id: string, crag: string) =>
    `INSERT INTO sessions (id, crag_id, crag_name, region, date_iso, notes, created_at, updated_at) VALUES ('${id}', '${crag}', 'n', 'r', '2025-01-01', NULL, ${stamp})`;
  const climb = (id: string, crag: string) =>
    `INSERT INTO climbs (id, crag_id, crag_name, region, created_at, updated_at) VALUES ('${id}', '${crag}', 'n', 'r', ${stamp})`;
  const line = (id: string, values: string, columns = 'climb_id, date_iso, outcome') =>
    `INSERT INTO climb_logs (id, ${columns}, created_at, updated_at) VALUES ('${id}', ${values}, ${stamp})`;

  it.each([
    ['both a session and a date', line('l', "'c', 's', '2025-01-01'", 'climb_id, session_id, date_iso'), 'CHECK'],
    ['neither a session nor a date', line('l', "'c'", 'climb_id'), 'CHECK'],
    ['a climb that does not exist', line('l', "'nope', '2025-01-01', 'sent'"), 'FOREIGN KEY'],
    ['a session that does not exist', line('l', "'c', 'nope'", 'climb_id, session_id'), 'different crags'],
    ['a session at another crag', line('l', "'c', 'other'", 'climb_id, session_id'), 'different crags'],
    ['a style without a send', line('l', "'c', '2025-01-01', NULL, 'redpoint'", 'climb_id, date_iso, outcome, send_style'), 'CHECK'],
    ['zero tries', line('l', "'c', '2025-01-01', 0", 'climb_id, date_iso, tries'), 'CHECK'],
    ['a flash in three tries', line('l', "'c', '2025-01-01', 'sent', 'flash', 3", 'climb_id, date_iso, outcome, send_style, tries'), 'CHECK'],
    ['a session ID used by a climb', session('c', 'poog'), 'already used'],
    ['a climb ID used by a session', climb('s', 'poog'), 'already used'],
    ['moving a session that has climbs', "UPDATE sessions SET crag_id = 'danao' WHERE id = 's'", 'cannot change crag'],
    ['moving a climb that is in a session', "UPDATE climbs SET crag_id = 'danao' WHERE id = 'c'", 'cannot change crag'],
    ['deleting a climb that has lines', "DELETE FROM climbs WHERE id = 'c'", 'FOREIGN KEY'],
  ])('%s', async (_, sql, reason) => {
    const d = nodeDb();
    await migrateDbIfNeeded(d);
    for (const setup of [session('s', 'poog'), session('other', 'danao'), climb('c', 'poog'),
      line('in-session', "'c', 's'", 'climb_id, session_id')]) {
      await d.execAsync(setup);
    }
    await expect(d.execAsync(sql)).rejects.toThrow(reason);
  });
});
