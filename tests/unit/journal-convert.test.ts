import type { Journal, TickEntry } from '../../src/data/schema';
import { bundledRoute, routeClimbId, toJournal } from '../../src/lib/journal-convert';
import { R, legacy } from './legacyFixtures';

const journal = toJournal(legacy);
const climb = (id: string) => journal.climbs.find((c) => c.id === id)!;

/** Reads the original tick back out of the journal. */
function tickFrom(j: Journal, id: string): TickEntry {
  const log = j.logs.find((l) => l.id === id);
  const line = log ?? j.projectMarks.find((m) => m.id === id)!;
  const { pitchLabel, stars, perceivedGradeFr, notes, createdAt, updatedAt } = line;
  return {
    id,
    routeId: j.climbs.find((c) => c.id === line.climbId)!.routeId!,
    style: log ? log.sendStyle! : 'project',
    dateIso: line.dateIso!,
    ...(pitchLabel === undefined ? {} : { pitchLabel }),
    ...(stars === undefined ? {} : { stars }),
    ...(perceivedGradeFr === undefined ? {} : { perceivedGradeFr }),
    ...(notes === undefined ? {} : { betaNotes: notes }),
    createdAt,
    updatedAt,
  };
}

it('turns every tick into exactly one line or mark that still holds all of it', () => {
  for (const original of legacy.ticks) {
    const found = [...journal.logs, ...journal.projectMarks].filter((line) => line.id === original.id);
    expect(found).toHaveLength(1);
    expect(tickFrom(journal, original.id)).toStrictEqual(original);
  }
  expect(journal.projectMarks.map((m) => m.id).sort()).toEqual(['boyz-mark', 'mark']);
});

it('makes one climb per route, with a copy of its crag, name and grade', () => {
  expect(journal.climbs.filter((c) => c.routeId === R.kalipay)).toHaveLength(1);
  expect(climb(routeClimbId(R.kalipay))).toMatchObject({
    cragId: 'cantabaco',
    cragName: 'Cantabaco',
    region: 'Central Visayas',
    name: 'Kalipay',
    gradeText: bundledRoute(R.kalipay)!.gradeFr,
    createdAt: '2024-12-01T08:00:00.000Z',
    updatedAt: '2025-03-05T08:00:00.000Z',
  });
});

it('keeps a tick whose route is unknown, without inventing a crag or name', () => {
  expect(climb(routeClimbId(R.gone))).toEqual({
    id: routeClimbId(R.gone),
    routeId: R.gone,
    createdAt: '2024-05-05T08:00:00.000Z',
    updatedAt: '2024-05-05T08:00:00.000Z',
  });
});

it('records tries only where the style fixes them', () => {
  const tries = Object.fromEntries(journal.logs.map((l) => [l.id, l.tries]));
  expect(tries).toMatchObject({ onsight: 1, flash: 1 });
  for (const id of ['toprope', 'pitch', 'pink', 'lost', 'entry:sent', 'entry:tried', 'entry:unrecorded']) expect(tries[id]).toBeUndefined();
});

it('turns a visit into a session', () => {
  const [visit] = legacy.entries;
  const { kind, ...fields } = visit!;
  expect(journal.sessions).toEqual([fields]);
});

it('keeps each personal climb apart, even with the same name, and guesses no result or style', () => {
  expect(climb('sent')).toMatchObject({ name: 'Secret Line', gradeText: 'V3', discipline: 'bouldering', cragId: 'poog' });
  expect(climb('tried').name).toBe('Secret Line');
  expect(climb('sent').routeId).toBeUndefined();
  const log = (id: string) => journal.logs.find((l) => l.id === `entry:${id}`)!;
  expect(log('sent')).toMatchObject({ climbId: 'sent', outcome: 'sent', dateIso: '2025-05-01', notes: 'finally' });
  expect(log('sent').sendStyle).toBeUndefined();
  expect(log('tried').outcome).toBe('attempted');
  expect(log('unrecorded').outcome).toBeUndefined();
});

it('invents no sessions for climbs or ticks', () => {
  expect(journal.logs.every((l) => l.sessionId === undefined && l.dateIso !== undefined)).toBe(true);
});

it('gives the same journal every time, whatever order the records are in', () => {
  const sorted = (j: Journal) =>
    Object.fromEntries(Object.entries(j).map(([k, v]) => [k, [...v].sort((a, b) => a.id.localeCompare(b.id))]));
  const reversed = { ticks: [...legacy.ticks].reverse(), entries: [...legacy.entries].reverse() };
  expect(sorted(toJournal(reversed))).toEqual(sorted(journal));
  expect(toJournal(legacy)).toEqual(journal);
});

it('does not change the records it is given', () => {
  const before = JSON.stringify(legacy);
  toJournal(legacy);
  expect(JSON.stringify(legacy)).toBe(before);
});

it('keeps colliding generated route climb IDs distinct and deterministic', () => {
  const visit = { ...legacy.entries[0]!, id: 'route:foo' };
  const t1 = { ...legacy.ticks[0]!, id: 'tick-a', routeId: 'foo' };
  const t2 = { ...legacy.ticks[0]!, id: 'tick-b', routeId: 'foo~2' };
  const forward = toJournal({ ticks: [t1, t2], entries: [visit] });
  const reverse = toJournal({ ticks: [t2, t1], entries: [visit] });

  const byRoute = (j: Journal) =>
    Object.fromEntries(j.climbs.map((c) => [c.routeId, c.id]));
  expect(byRoute(forward)).toEqual({ foo: 'route:foo~2', 'foo~2': 'route:foo~2~2' });
  expect(byRoute(reverse)).toEqual(byRoute(forward));
  expect(new Set(forward.logs.map((l) => l.climbId)).size).toBe(2);
});
