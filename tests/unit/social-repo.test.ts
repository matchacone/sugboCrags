import { ALL_ROUTES } from '../../src/data';
import { addLine, addVisit } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import {
  computeProfileStats,
  gymSessionsToActivities,
  journalToActivities,
} from '../../src/lib/social-repo';
import type { ClimberProfile, GymSession } from '../../src/lib/social-types';

const VIEWER: ClimberProfile = { id: 'viewer-self', handle: 'you', displayName: 'You', followersCount: 0, followingCount: 0, isFollowedByViewer: false, isViewer: true };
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

    const outdoorActs = journalToActivities(journal, VIEWER, routeById);
    expect(outdoorActs).toHaveLength(1);
    expect(outdoorActs[0]!.kind).toBe('outdoor_session');
    expect(outdoorActs[0]!.durationMinutes).toBe(180);
    expect(outdoorActs[0]!.sends).toHaveLength(1);

    const indoorActs = gymSessionsToActivities(gymSessions, VIEWER);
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
});
