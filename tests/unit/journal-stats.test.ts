import type { Climb, ClimbLog, Journal, ProjectMark, Session } from '../../src/data/schema';
import { toJournal } from '../../src/lib/journal-convert';
import { formatTries, logStats, sumTries, triesBeforeSend } from '../../src/lib/journal-stats';
import { legacy } from './legacyFixtures';

const at = '2025-01-01T00:00:00.000Z';
const stamp = { createdAt: at, updatedAt: at };
const session = (id: string, dateIso: string): Session => ({
  id, dateIso, cragId: 'cantabaco', cragName: 'Cantabaco', region: 'Central Visayas', ...stamp,
});
const climb = (id: string, extra: Partial<Climb> = {}): Climb => ({ id, cragId: 'cantabaco', cragName: 'Cantabaco', ...stamp, ...extra });
const line = (id: string, climbId: string, extra: Partial<ClimbLog>): ClimbLog => ({ id, climbId, ...stamp, ...extra });
const mark = (climbId: string): ProjectMark => ({ id: `mark-${climbId}`, climbId, dateIso: '2025-12-01', ...stamp });

/** The approved example: a V6 project over three sessions, 12 tries, sent on the third. */
const project = (): Journal => ({
  sessions: [session('s1', '2025-12-07'), session('s2', '2025-12-10'), session('s3', '2025-12-13')],
  climbs: [climb('v6', { name: 'Project V6' })],
  logs: [
    line('a', 'v6', { sessionId: 's1', outcome: 'attempted', tries: 4 }),
    line('b', 'v6', { sessionId: 's2', outcome: 'attempted', tries: 5 }),
    line('c', 'v6', { sessionId: 's3', outcome: 'sent', tries: 3 }),
  ],
  projectMarks: [mark('v6')],
});

it('reads a project across three sessions as one climb and one send', () => {
  expect(logStats(project())).toMatchObject({
    climbingDays: 3, sessions: 3, cragDays: 3, climbs: 1, sends: 1, projectsCompleted: 1,
    attempts: { known: 12, unknown: 0 },
  });
  expect(triesBeforeSend(project(), 'custom:v6')).toBe(11);
});

it('uses session dates, counts visits without climbs and credits only the first full send', () => {
  const journal = project();
  journal.sessions[2]!.dateIso = '2026-01-01';
  journal.sessions.push(session('visit', '2026-12-31'));
  journal.logs.unshift(line('repeat', 'v6', { dateIso: '2027-01-01', outcome: 'sent' }));
  journal.logs.push(line('pitch', 'v6', { dateIso: '2025-12-31', outcome: 'sent', pitchLabel: 'P1', tries: 1 }));
  expect(logStats(journal, '2025')).toMatchObject({
    climbingDays: 3, sessions: 2, attempts: { known: 10, unknown: 0 }, sends: 0, projectsCompleted: 0,
  });
  expect(logStats(journal, '2026')).toMatchObject({
    climbingDays: 1, sessions: 1, cragDays: 1, climbs: 1, sends: 1, projectsCompleted: 1,
    attempts: { known: 3, unknown: 0 }, mostVisited: [{ visits: 2 }],
  });
  expect(logStats(journal, '2027')).toMatchObject({
    sends: 1, projectsCompleted: 0, attempts: { known: 0, unknown: 1 }, mostVisited: [],
  });
  expect(logStats(journal)).toMatchObject({ sends: 1, projectsCompleted: 1, sessions: 3 });
});

describe('unknown tries', () => {
  it('are never counted as zero', () => {
    const journal = project();
    delete journal.logs[1]!.tries;
    expect(formatTries(logStats(journal).attempts)).toBe('7+');
    expect(triesBeforeSend(journal, 'custom:v6')).toBeNull();
  });

  it('read as not recorded when nothing is known', () => {
    const journal = project();
    journal.logs.forEach((log) => delete log.tries);
    expect(formatTries(logStats(journal).attempts)).toBe('not recorded');
    expect(logStats(journal).climbs).toBe(1);
  });

  it('do not matter once after the send', () => {
    const journal = project();
    journal.logs.push(line('d', 'v6', { dateIso: '2026-01-01', outcome: 'sent' }));
    expect(triesBeforeSend(journal, 'custom:v6')).toBe(11);
    expect(logStats(journal).sends).toBe(1);
  });

  it('formats a complete count, including none', () => {
    expect(formatTries(sumTries([]))).toBe('0');
    expect(formatTries({ known: 12, unknown: 0 })).toBe('12');
  });
});

it('has no tries before a send that never happened', () => {
  const journal = project();
  journal.logs.pop();
  expect(triesBeforeSend(journal, 'custom:v6')).toBeUndefined();
  expect(logStats(journal)).toMatchObject({ sends: 0, projectsCompleted: 0 });
});

it('keeps pitch lines in attempts but out of sends, completion and tries before send', () => {
  const journal = project();
  journal.climbs = [climb('v6', { routeId: 'r' })];
  journal.logs.unshift(line('p', 'v6', { dateIso: '2025-11-01', outcome: 'sent', pitchLabel: 'P1', tries: 2 }));
  expect(logStats(journal).attempts.known).toBe(14);
  expect(triesBeforeSend(journal, 'route:r')).toBe(11);

  journal.logs = journal.logs.filter((l) => l.pitchLabel);
  expect(logStats(journal)).toMatchObject({ climbs: 1, sends: 0, projectsCompleted: 0 });
});

it('does not call a climb a project because it failed', () => {
  const journal = project();
  journal.projectMarks = [];
  expect(logStats(journal).projectsCompleted).toBe(0);
});

it('counts days and sessions as recorded, inferring no session', () => {
  const journal = project();
  journal.sessions.push(session('s4', '2025-12-13'), session('visit', '2025-12-20'));
  journal.logs.push(
    line('again', 'v6', { sessionId: 's4', outcome: 'sent' }), // a second outing on the 13th
    line('solo', 'v6', { dateIso: '2025-12-25', outcome: 'sent' }), // no session
  );
  expect(logStats(journal)).toMatchObject({
    sessions: 4, // the visit has no climbs, and the loose line makes none
    climbingDays: 4,
    cragDays: 4, // 7, 10, 13 and 25; the visit on the 20th has no climbing
  });
});

it('counts the same data from today once per climb, and ranks crags by recorded visits', () => {
  const stats = logStats(toJournal(legacy));
  expect(stats).toMatchObject({
    sessions: 0,
    climbs: 7, // kalipay, golden split, wild boyz, the lost route, and three personal climbs
    sends: 4, // kalipay, golden split, the lost route and the personal send
    projectsCompleted: 0,
  });
  expect(stats.attempts).toEqual({ known: 2, unknown: 9 });
  expect(stats.mostVisited.map((c) => c.cragId)).toEqual(toJournal(legacy).sessions.map((s) => s.cragId).sort());
  // Only recorded visits rank a crag; the days logged without one do not.
  expect(stats.mostVisited.reduce((n, c) => n + c.visits, 0)).toBe(toJournal(legacy).sessions.length);
});
