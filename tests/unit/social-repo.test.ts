import { ALL_ROUTES } from '../../src/data';
import { INITIAL_VIEWER_PROFILE, MOCK_CLIMBERS, MOCK_FEED_ACTIVITIES } from '../../src/data/mock-social';
import { addLine, addVisit } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import {
  computeProfileStats,
  gymSessionsToActivities,
  journalToActivities,
  mergeAndFilterFeed,
  searchClimberProfiles,
} from '../../src/lib/social-repo';
import type { GymSession } from '../../src/lib/social-types';

const routeById = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const r1 = ALL_ROUTES.find((r) => r.cragId === 'cantabaco' && !r.isMultiPitch && r.gradeSortIndex != null)!;

describe('social-repo pure helpers', () => {
  it('converts outdoor journal and indoor gym sessions separately and computes stats', () => {
    let journal = emptyJournal();
    const c1 = addVisit(
      { cragId: 'cantabaco', dateIso: '2026-12-16', durationMinutes: 180, title: 'Morning crag', visibility: 'public' },
      new Date('2026-12-16T08:00:00Z'),
    )(journal);
    journal = upsert(without(journal, c1.remove), c1.put);
    const sessionId = journal.sessions[0]!.id;

    const c2 = addLine(
      {
        climb: { kind: 'route', routeId: r1.id },
        sessionId,
        dateIso: '2026-12-16',
        outcome: 'sent',
        sendStyle: 'redpoint',
      },
      new Date('2026-12-16T10:00:00Z'),
    )(journal);
    journal = upsert(without(journal, c2.remove), c2.put);

    const gymSessions: GymSession[] = [
      {
        id: 'gym-1',
        gymId: 'rock-on-boulder-gym',
        gymName: 'Rock On Boulder Gym',
        city: 'Cebu City',
        region: 'Central Visayas',
        dateIso: '2026-12-15',
        durationMinutes: 75,
        focus: 'training',
        disciplines: ['bouldering'],
        visibility: 'private',
        createdAt: '2026-12-15T19:00:00Z',
        updatedAt: '2026-12-15T19:00:00Z',
      },
    ];

    const outdoorActs = journalToActivities(journal, INITIAL_VIEWER_PROFILE, routeById);
    expect(outdoorActs).toHaveLength(1);
    expect(outdoorActs[0]!.kind).toBe('outdoor_session');
    expect(outdoorActs[0]!.durationMinutes).toBe(180);
    expect(outdoorActs[0]!.sends).toHaveLength(1);

    const indoorActs = gymSessionsToActivities(gymSessions, INITIAL_VIEWER_PROFILE);
    expect(indoorActs).toHaveLength(1);
    expect(indoorActs[0]!.kind).toBe('gym_session');
    expect(indoorActs[0]!.gymFocus).toBe('training');

    const stats = computeProfileStats(journal, gymSessions, routeById);
    expect(stats).toEqual({
      outdoorSends: 1,
      indoorSessions: 1,
      climbingDays: 2,
      hardestGradeFr: r1.gradeFr,
    });
  });

  it('filters feed by following, outdoor, indoor, privacy, and blocked users', () => {
    const followed = new Set(['climber-mika', 'climber-renzo']);
    const blocked = new Set(['climber-renzo']);

    const following = mergeAndFilterFeed(MOCK_FEED_ACTIVITIES, 'following', followed, blocked, INITIAL_VIEWER_PROFILE.id);
    expect(following.map((a) => a.author.id)).toEqual(['climber-mika']);

    const indoor = mergeAndFilterFeed(MOCK_FEED_ACTIVITIES, 'indoor', followed, new Set(), INITIAL_VIEWER_PROFILE.id);
    expect(indoor.every((a) => a.kind === 'gym_session')).toBe(true);
    expect(indoor).toHaveLength(2);

    const outdoor = mergeAndFilterFeed(MOCK_FEED_ACTIVITIES, 'outdoor', followed, new Set(), INITIAL_VIEWER_PROFILE.id);
    expect(outdoor.every((a) => a.kind !== 'gym_session')).toBe(true);
  });

  it('searches climbers by handle, display name, or region while excluding blocked users', () => {
    const results = searchClimberProfiles(MOCK_CLIMBERS, 'cebu', new Set(['climber-jules']));
    expect(results.map((c) => c.handle)).toEqual(['mika_cebu']);
  });
});
