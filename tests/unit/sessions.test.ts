/** Session commands against the real SQL, and what they do to Route ticks and statistics. */
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import { deriveRouteTicks } from '../../src/lib/journal';
import { applyCommand, getJournal } from '../../src/lib/journal-db';
import {
  addLine,
  addVisit,
  deleteLine,
  deleteSession,
  detachLine,
  restore,
  restoreSession,
  revertLine,
  reviseLine,
  reviseVisit,
  type Command,
  type NewLine,
} from '../../src/lib/journal-edit';
import { logStats } from '../../src/lib/journal-stats';
import { migrateDbIfNeeded } from '../../src/lib/tick-db';
import { R } from './legacyFixtures';
import { nodeDb } from './nodeDb';

const day = '2026-12-09';
const route = (routeId: string) => ({ kind: 'route' as const, routeId });

async function database() {
  const d = nodeDb();
  await migrateDbIfNeeded(d);
  const run = (command: Command) => applyCommand(d, command);
  const session = async (cragId = 'cantabaco', dateIso = day) =>
    (await run(addVisit({ cragId, dateIso }))).put.sessions[0]!.id;
  const log = async (patch: Partial<NewLine> = {}) =>
    (await run(addLine({ climb: route(R.goldenSplit), dateIso: day, outcome: 'sent', ...patch }))).put.logs[0]!.id;
  return { d, run, session, log, read: () => getJournal(d) };
}
const stats = async (read: () => ReturnType<typeof getJournal>) => logStats(await read());

it('holds several climbs, attempts, sends, projects and pitches, without duplicating a climb', async () => {
  const { session, log, read } = await database();
  const sessionId = await session();
  await log({ sessionId, outcome: 'attempted', project: true, climb: route(R.kalipay), tries: 3 });
  await log({ sessionId, climb: route(R.kalipay), pitchLabel: 'P1' });
  await log({ sessionId });
  await log({ sessionId });
  const journal = await read();

  expect(journal.sessions).toHaveLength(1);
  expect(journal.climbs.map((c) => c.routeId).sort()).toEqual([R.goldenSplit, R.kalipay].sort());
  expect(journal.logs.every((l) => l.sessionId === sessionId && l.dateIso === undefined)).toBe(true);
  expect(logStats(journal)).toMatchObject({
    sessions: 1, climbs: 2, sends: 1, cragDays: 1, climbingDays: 1, projectsCompleted: 0, attempts: { known: 3, unknown: 3 },
  });
  expect(deriveRouteTicks(journal).sends.map((s) => s.routeId)).toEqual([R.goldenSplit]);
});

it('refuses a climb of another crag or day, and a failed write leaves nothing', async () => {
  const { d, run, session, log, read } = await database();
  const sessionId = await session('poog');
  const loose = await log();
  const before = await read();

  await expect(log({ sessionId })).rejects.toThrow('another crag or on another day');
  await expect(log({ sessionId, climb: { kind: 'custom', cragId: 'poog', name: 'x' }, dateIso: '2026-12-08' })).rejects.toThrow(
    'another crag or on another day',
  );
  await expect(run(reviseLine(loose, { dateIso: day, outcome: 'sent', sessionId }))).rejects.toThrow('another crag');
  expect(await read()).toEqual(before);

  // The session and climb are written before the line fails, so both roll back.
  await d.execAsync("CREATE TRIGGER full BEFORE INSERT ON climb_logs BEGIN SELECT RAISE(ABORT, 'disk full'); END");
  await expect(log({ newSession: true, climb: route(R.kalipay) })).rejects.toThrow('disk full');
  expect(await read()).toEqual(before);
});

it('starts a session with its line in one write, keeping same-day sessions apart', async () => {
  const { session, log, read } = await database();
  const first = await session();
  await log({ newSession: true });
  const { sessions, logs } = await read();
  expect(sessions).toHaveLength(2);
  expect(logs[0]!.sessionId).toBe(sessions.find((s) => s.id !== first)!.id);
  expect((await stats(read)).cragDays).toBe(1);
});

it('counts a visit as a crag day only once it has climbing, and ranks crags by recorded visits', async () => {
  const { session, log, run, read } = await database();
  const sessionId = await session();
  await session('poog');
  await session('poog');
  await log({ climb: route(R.kalipay), dateIso: '2026-12-01' }); // no session
  expect(await stats(read)).toMatchObject({ sessions: 0, cragDays: 1, climbingDays: 1 });
  expect((await stats(read)).mostVisited.map((c) => [c.cragId, c.visits])).toEqual([['poog', 2], ['cantabaco', 1]]);

  const line = await log({ sessionId });
  expect(await stats(read)).toMatchObject({ sessions: 1, cragDays: 2, climbingDays: 2 });
  await run(deleteLine(line));
  expect(await stats(read)).toMatchObject({ sessions: 0, cragDays: 1 });
});

it('takes a line out of its session with nothing else changed, and reverts it exactly', async () => {
  const { session, log, run, read } = await database();
  const sessionId = await session();
  const line = await log({ sessionId, tries: 2, sendStyle: 'redpoint', stars: 4, notes: 'n' });
  const before = await read();

  const change = await run(detachLine(line));
  const after = await read();
  const { sessionId: _, updatedAt: __, ...rest } = before.logs[0]!;
  expect(after.logs[0]).toEqual({ ...rest, dateIso: day, updatedAt: expect.any(String) });
  expect([after.sessions, after.climbs]).toEqual([before.sessions, before.climbs]);
  expect(await stats(read)).toMatchObject({ sessions: 0, cragDays: 1, sends: 1 });

  await run(revertLine(before.logs[0]!, change));
  await run(revertLine(before.logs[0]!, change)); // a second Undo changes nothing
  expect(await read()).toEqual(before);
});

it('will not revert over a later edit, or delete-and-restore lose the session', async () => {
  const { session, log, run, read } = await database();
  const sessionId = await session();
  const line = await log({ sessionId });
  const stored = (await read()).logs[0]!;
  const change = await run(detachLine(line, new Date('2026-12-10T00:00:00.000Z')));
  await run(reviseLine(line, { dateIso: day, outcome: 'sent', notes: 'later' }));
  await expect(run(revertLine(stored, change))).rejects.toThrow('changed since');

  const gone = await run(deleteLine(line));
  await run(restore(gone));
  expect((await read()).logs[0]).toMatchObject({ notes: 'later' });
});

it('keeps Route ticks right as a session’s date and lines change', async () => {
  const { session, log, run, read } = await database();
  const sessionId = await session();
  await log({ sessionId, sendStyle: 'flash' });
  await log({ dateIso: '2026-12-05', sendStyle: 'toprope' });
  const first = async () => deriveRouteTicks(await read()).sends[0]!;
  expect((await first()).first).toMatchObject({ dateIso: '2026-12-05', sendStyle: 'toprope' });

  await run(reviseVisit(sessionId, { cragId: 'cantabaco', dateIso: '2026-12-01' }));
  expect(await first()).toMatchObject({ sendCount: 2, bestStyle: 'flash' });
  expect((await first()).first).toMatchObject({ dateIso: '2026-12-01', sendStyle: 'flash' });
  expect((await read()).logs.find((l) => l.sessionId === undefined)!.dateIso).toBe('2026-12-05');
});

it('completes a project only with a whole-route send', async () => {
  const { session, log, read } = await database();
  const sessionId = await session();
  await log({ sessionId, climb: route(R.kalipay), outcome: 'attempted', project: true });
  await log({ sessionId, climb: route(R.kalipay), pitchLabel: 'P1' });
  expect((await stats(read)).projectsCompleted).toBe(0);
  expect(deriveRouteTicks(await read()).projects.has(R.kalipay)).toBe(true);
  await log({ sessionId, climb: route(R.kalipay) });
  expect((await stats(read)).projectsCompleted).toBe(1);
});

it('writes sessions a backup accepts', async () => {
  const { session, log, run, read } = await database();
  const sessionId = await session();
  const line = await log({ sessionId });
  await log({ newSession: true });
  await run(detachLine(line));
  const journal = await read();
  expect(() => parseBackup(JSON.stringify(buildExport(journal, 'FR')))).not.toThrow();
});

describe('deleting a session', () => {
  /** A session with three lines on two climbs, a project, a loose line and a second session. */
  async function full() {
    const db = await database();
    const sessionId = (await db.run(addVisit({ cragId: 'cantabaco', dateIso: day, notes: 'windy' }))).put.sessions[0]!.id;
    await db.log({ sessionId, outcome: 'attempted', tries: 3, climb: route(R.kalipay), project: true, notes: 'crux' });
    await db.log({ sessionId, climb: route(R.kalipay), pitchLabel: 'P1', sendStyle: 'redpoint', stars: 4 });
    await db.log({ sessionId, sendStyle: 'flash', perceivedGradeFr: '6a' });
    await db.log({ dateIso: '2026-12-01' });
    await db.session();
    return { ...db, sessionId };
  }

  it('keeps every line on its date with all else unchanged, and every climb and mark', async () => {
    const { run, read, sessionId } = await full();
    const before = await read();
    const ticks = deriveRouteTicks(before);
    const was = logStats(before);
    await run(deleteSession(sessionId));
    const after = await read();

    expect(after.sessions).toEqual(before.sessions.filter((s) => s.id !== sessionId));
    expect([after.climbs, after.projectMarks]).toEqual([before.climbs, before.projectMarks]);
    expect(after.logs).toEqual(
      before.logs.map(({ sessionId: was, updatedAt, ...line }) =>
        was === sessionId
          ? { ...line, dateIso: day, updatedAt: expect.any(String) }
          : { ...line, updatedAt },
      ),
    );
    expect(after.logs.every((l) => (l.sessionId === undefined) !== (l.dateIso === undefined))).toBe(true);
    const now = deriveRouteTicks(after);
    expect(now.sends.map((s) => [s.routeId, s.first.dateIso, s.bestStyle, s.sendCount])).toEqual(
      ticks.sends.map((s) => [s.routeId, s.first.dateIso, s.bestStyle, s.sendCount]),
    );
    expect([now.partials.length, now.projects]).toEqual([ticks.partials.length, ticks.projects]);
    expect(logStats(after)).toMatchObject({
      sessions: 0, climbingDays: was.climbingDays, cragDays: was.cragDays, climbs: was.climbs,
      attempts: was.attempts, sends: was.sends,
    });
    expect(() => parseBackup(JSON.stringify(buildExport(after, 'FR')))).not.toThrow();
  });

  it('is undone exactly, once', async () => {
    const { run, read, sessionId } = await full();
    const before = await read();
    const change = await run(deleteSession(sessionId));
    await run(restoreSession(change));
    expect(await read()).toEqual(before);
    await run(restoreSession(change));
    expect(await read()).toEqual(before);
  });

  it.each([
    ['freeing an entry', 'UPDATE ON climb_logs'],
    ['removing the session', 'DELETE ON sessions'],
  ])('writes nothing when %s fails', async (_, when) => {
    const { d, run, read, sessionId } = await full();
    const before = await read();
    await d.execAsync(`CREATE TRIGGER full BEFORE ${when} BEGIN SELECT RAISE(ABORT, 'disk full'); END`);
    await expect(run(deleteSession(sessionId))).rejects.toThrow('disk full');
    expect(await read()).toEqual(before);
  });

  it('writes nothing when Undo fails, or an entry has changed since', async () => {
    const { d, run, read, sessionId } = await full();
    const change = await run(deleteSession(sessionId));
    const deleted = await read();
    await d.execAsync("CREATE TRIGGER full BEFORE UPDATE ON climb_logs BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    // The session is inserted first, so this also shows it is rolled back.
    await expect(run(restoreSession(change))).rejects.toThrow('disk full');
    expect(await read()).toEqual(deleted);
    await d.execAsync('DROP TRIGGER full');

    await run(reviseLine(change.put.logs[1]!.id, { dateIso: day, outcome: 'sent', notes: 'later' }));
    const edited = await read();
    await expect(run(restoreSession(change))).rejects.toThrow('changed since');
    expect(await read()).toEqual(edited);
  });
});
