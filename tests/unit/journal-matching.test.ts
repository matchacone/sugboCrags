import type { Journal } from '../../src/data/schema';
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import { deriveRouteTicks } from '../../src/lib/journal';
import { applyCommand, getJournal, mergeIntoJournal } from '../../src/lib/journal-db';
import { addLine, matchClimb, reviseLine, unmatchClimb, type Command } from '../../src/lib/journal-edit';
import { logStats } from '../../src/lib/journal-stats';
import { migrateDbIfNeeded } from '../../src/lib/tick-db';
import { R } from './legacyFixtures';
import { nodeDb } from './nodeDb';

const day = '2026-12-12';
const matched = new Date('2026-12-13T13:00:00Z');
const unlinked = new Date('2026-12-14T13:00:00Z');
const route = { kind: 'route' as const, routeId: R.kalipay };
const custom = (cragId = 'cantabaco') => ({
  kind: 'custom' as const, cragId, name: 'My overhang', gradeText: 'about 6a', discipline: 'sport' as const,
});

async function database() {
  const db = nodeDb();
  await migrateDbIfNeeded(db);
  return { db, run: (command: Command) => applyCommand(db, command), read: () => getJournal(db) };
}

it('links one climb in SQLite, combines route history, and restores the original records on unmatch', async () => {
  const { run, read } = await database();
  const added = await run(addLine({
    climb: custom(), dateIso: day, outcome: 'sent', notes: 'roof', tries: 2, newSession: true, project: true,
  }));
  const original = added.put.climbs[0]!;
  const official = await run(addLine({ climb: route, dateIso: day, outcome: 'sent', pitchLabel: 'P1' }));
  const before = await read();
  await run(matchClimb(original.id, route.routeId, matched));
  const linked = await read();
  const updated = { ...original, routeId: route.routeId, matchedAt: matched.toISOString(), updatedAt: matched.toISOString() };
  expect(linked).toEqual({ ...before, climbs: before.climbs.map(c => c.id === original.id ? updated : c) });
  expect(deriveRouteTicks(linked)).toMatchObject({
    sends: [{ routeId: route.routeId, sendCount: 1, history: expect.arrayContaining([
      expect.objectContaining({ id: added.put.logs[0]!.id }), expect.objectContaining({ id: official.put.logs[0]!.id }),
    ]) }], partials: [],
  });
  expect(deriveRouteTicks(linked).sends[0]!.first.sendStyle).toBeUndefined();
  expect(logStats(linked)).toMatchObject({ climbs: 1, sends: 1, projectsCompleted: 1 });
  const restored = await database();
  await mergeIntoJournal(restored.db, parseBackup(JSON.stringify(buildExport(linked, 'FR'))));
  expect(await restored.read()).toEqual(linked);
  await restored.run(unmatchClimb(original.id, unlinked));
  const after = await restored.read();
  expect(after).toEqual({
    ...before, climbs: before.climbs.map(c => c.id === original.id ? { ...original, updatedAt: unlinked.toISOString() } : c),
  });
  expect(deriveRouteTicks(after)).toEqual(deriveRouteTicks(before));
});

it('keeps new official logs on their own row and can unlink one of two matched custom records', async () => {
  const { run, read } = await database();
  const ids: string[] = [];
  for (let i = 0; i < 2; i++) {
    const record = await run(addLine({ climb: custom(), dateIso: day, outcome: 'sent' }));
    const id = record.put.climbs[0]!.id;
    ids.push(id);
    await run(matchClimb(id, route.routeId));
  }
  const official = await run(addLine({ climb: route, dateIso: day, outcome: 'sent', sendStyle: 'flash' }));
  expect(ids).not.toContain(official.put.logs[0]!.climbId);
  const before = await read();
  expect(deriveRouteTicks(before).sends).toMatchObject([{ sendCount: 3 }]);
  await run(unmatchClimb(ids[0]!));
  const after = await read();
  expect(after.climbs.find(c => c.id === ids[1])).toEqual(before.climbs.find(c => c.id === ids[1]));
  expect(after.logs).toEqual(before.logs);
  expect(deriveRouteTicks(after).sends).toMatchObject([{ sendCount: 2, bestStyle: 'flash' }]);
});

it('rejects a missing route or climb, another crag, rematching, and unlinking a native record', async () => {
  const { run, read } = await database();
  const own = await run(addLine({ climb: custom('poog'), dateIso: day, outcome: 'sent' }));
  const native = await run(addLine({ climb: route, dateIso: day, outcome: 'attempted' }));
  const id = own.put.climbs[0]!.id;
  const officialId = native.put.climbs[0]!.id;
  const before = await read();
  await expect(run(matchClimb('missing', route.routeId))).rejects.toThrow('no longer exists');
  await expect(run(matchClimb(id, R.gone))).rejects.toThrow('not in this guidebook');
  await expect(run(matchClimb(id, route.routeId))).rejects.toThrow('same crag');
  await expect(run(matchClimb(officialId, R.goldenSplit))).rejects.toThrow('already has');
  await expect(run(unmatchClimb(officialId))).rejects.toThrow('Only a matched');
  expect(await read()).toEqual(before);
});

it('supports an optional style edit while linked and rejects a stale edit to the custom climb details', async () => {
  const { run, read } = await database();
  const added = await run(addLine({ climb: custom(), dateIso: day, outcome: 'sent' }));
  const id = added.put.climbs[0]!.id;
  const lineId = added.put.logs[0]!.id;
  await run(matchClimb(id, route.routeId, matched));
  const linked: Journal = await read();
  await run(matchClimb(id, route.routeId, unlinked));
  await expect(run(matchClimb(id, R.goldenSplit))).rejects.toThrow('already has');
  await expect(run(reviseLine(lineId, {
    dateIso: day, outcome: 'sent', custom: { cragId: 'poog', name: 'Elsewhere' },
  }))).rejects.toThrow('linked');
  expect(await read()).toEqual(linked);
  await run(reviseLine(lineId, { dateIso: day, outcome: 'sent', sendStyle: 'redpoint' }));
  await run(unmatchClimb(id));
  expect((await read()).logs[0]).toMatchObject({ id: lineId, climbId: id, sendStyle: 'redpoint' });
});
