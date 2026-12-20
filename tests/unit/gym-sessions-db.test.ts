import {
  addGymSession,
  deleteGymSession,
  formatDuration,
  getGymSessions,
  GymSessionError,
  restoreGymSession,
  updateGymSession,
} from '../../src/lib/gym-sessions-db';
import { deriveRouteTicks } from '../../src/lib/journal';
import { getJournal } from '../../src/lib/journal-db';
import { logStats } from '../../src/lib/journal-stats';
import { migrateDbIfNeeded } from '../../src/lib/tick-db';
import { nodeDb } from './nodeDb';

describe('gym_sessions SQLite v4 store', () => {
  it('formats durations cleanly', () => {
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(90)).toBe('1h 30m');
  });

  it('creates, updates, deletes, and restores indoor gym sessions without touching outdoor journal', async () => {
    const db = nodeDb();
    await migrateDbIfNeeded(db);

    const created = await addGymSession(
      db,
      {
        gymId: 'rock-on-boulder-gym',
        gymName: 'Rock On Boulder Gym',
        city: 'Cebu City',
        region: 'Central Visayas',
        dateIso: '2026-12-16',
        durationMinutes: 90,
        focus: 'projecting',
        disciplines: ['bouldering'],
        notes: 'Worked the 45 degree board.',
        visibility: 'followers',
      },
      new Date('2026-12-16T18:00:00Z'),
    );

    expect(await getGymSessions(db)).toEqual([created]);

    // Strictly isolated from outdoor Route ticks and My log stats.
    const journal = await getJournal(db);
    expect(deriveRouteTicks(journal).sent.size).toBe(0);
    expect(logStats(journal).sessions).toBe(0);
    expect(logStats(journal).climbingDays).toBe(0);

    const updated = await updateGymSession(
      db,
      created.id,
      {
        gymName: 'Rock On Boulder Gym',
        dateIso: '2026-12-16',
        durationMinutes: 120,
        focus: 'hard-climbing',
        disciplines: ['bouldering', 'lead'],
        notes: 'Updated notes',
        visibility: 'public',
      },
      new Date('2026-12-16T19:00:00Z'),
    );
    expect(updated.durationMinutes).toBe(120);
    expect(updated.focus).toBe('hard-climbing');
    expect(updated.visibility).toBe('public');

    const deleted = await deleteGymSession(db, created.id);
    expect(deleted?.id).toBe(created.id);
    expect(await getGymSessions(db)).toEqual([]);

    await restoreGymSession(db, deleted!);
    expect(await getGymSessions(db)).toHaveLength(1);

    await db.closeAsync();
  });

  it('rejects invalid inputs', async () => {
    const db = nodeDb();
    await migrateDbIfNeeded(db);
    await expect(
      addGymSession(db, {
        gymName: '   ',
        dateIso: '2026-12-16',
        durationMinutes: 60,
        focus: 'training',
        disciplines: [],
        visibility: 'followers',
      }),
    ).rejects.toThrow(GymSessionError);
    await expect(
      addGymSession(db, {
        gymName: 'Test Gym',
        dateIso: '2026-02-30',
        durationMinutes: 60,
        focus: 'training',
        disciplines: [],
        visibility: 'followers',
      }),
    ).rejects.toThrow(GymSessionError);
    await expect(
      addGymSession(db, {
        gymName: 'Test Gym',
        dateIso: '2026-12-16',
        durationMinutes: 0,
        focus: 'training',
        disciplines: [],
        visibility: 'followers',
      }),
    ).rejects.toThrow(GymSessionError);
    await db.closeAsync();
  });
});
