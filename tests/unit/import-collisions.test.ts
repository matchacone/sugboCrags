/** Importing a backup made before sessions or climbs were edited (SPEC §5.8). Real SQL. */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Journal } from '../../src/data/schema';
import { importRecords } from '../../src/lib/backup-db';
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import { deriveRouteTicks } from '../../src/lib/journal';
import { mergeJournals } from '../../src/lib/journal-merge';
import { applyCommand, getJournal } from '../../src/lib/journal-db';
import { addLine, deleteLine, reviseLine, reviseVisit, type Command } from '../../src/lib/journal-edit';
import { logStats } from '../../src/lib/journal-stats';
import { migrateDbIfNeeded } from '../../src/lib/tick-db';
import { R } from './legacyFixtures';
import { failInsert, nodeDb } from './nodeDb';

const day = '2026-12-01';
const line = { dateIso: day, outcome: 'attempted' as const, tries: 3 };
const send = { dateIso: day, outcome: 'sent' as const, sendStyle: 'redpoint' as const, tries: 2 };
const slab = { kind: 'custom' as const, cragId: 'cantabaco', name: 'Slab' };
const session = { cragId: 'cantabaco', dateIso: day };

let tick = 0;
const run = (d: SQLiteDatabase, command: (now: Date) => Command) =>
  applyCommand(d, command(new Date(Date.UTC(2026, 11, 2, 0, 0, tick++))));
const backup = async (d: SQLiteDatabase) =>
  parseBackup(JSON.stringify(buildExport(await getJournal(d), 'FR')));

/** A session holding two lines of one custom climb, which is also a project. */
async function device() {
  const d = nodeDb();
  await migrateDbIfNeeded(d);
  await run(d, (now) => addLine({ ...line, climb: slab, newSession: true, project: true }, now));
  const { climbs, sessions } = await getJournal(d);
  const climbId = climbs[0]!.id;
  const sessionId = sessions[0]!.id;
  await run(d, (now) => addLine({ ...send, climb: { kind: 'climb', climbId }, sessionId }, now));
  const [first, second] = (await getJournal(d)).logs;
  return { d, climbId, sessionId, first: first!, second: second! };
}

const editNotes = (d: SQLiteDatabase, id: string) =>
  run(d, (now) => reviseVisit(id, { ...session, notes: 'windy' }, now));
const rename = (d: SQLiteDatabase, id: string) =>
  run(d, (now) => reviseLine(id, { ...line, custom: { cragId: 'cantabaco', name: 'Slab left' } }, now));

const summary = (j: Journal) => {
  const { climbs, sends, attempts, projectsCompleted, sessions } = logStats(j);
  return { climbs, sends, tries: attempts.known, projectsCompleted, sessions, marks: j.projectMarks.length };
};

describe('an edited parent whose lines are unchanged', () => {
  it.each(['session notes', 'climb name', 'both'])('adds nothing: %s', async (what) => {
    const { d, sessionId, first } = await device();
    const file = await backup(d);
    if (what !== 'climb name') await editNotes(d, sessionId);
    if (what !== 'session notes') await rename(d, first.id);
    const before = await getJournal(d);

    for (let i = 0; i < 2; i++) {
      expect(await importRecords(d, file)).toMatchObject({
        added: { ticks: 0, entries: 0 }, renamed: 0, kept: what === 'both' ? 2 : 1,
      });
      expect(await getJournal(d)).toEqual(before);
    }
    expect(summary(before)).toMatchObject({ climbs: 1, sends: 1, tries: 5, projectsCompleted: 1, marks: 1 });
  });

  it('leaves a route send counted once when its session notes were edited', async () => {
    const d = nodeDb();
    await migrateDbIfNeeded(d);
    await run(d, (now) => addLine({ ...send, climb: { kind: 'route', routeId: R.goldenSplit }, newSession: true }, now));
    const file = await backup(d);
    await editNotes(d, (await getJournal(d)).sessions[0]!.id);

    await importRecords(d, file);
    expect(deriveRouteTicks(await getJournal(d)).sends.map((s) => s.sendCount)).toEqual([1]);
  });
});

describe('an edited parent with something new or changed in the backup', () => {
  it('puts a line deleted since back into the renamed climb and edited session', async () => {
    const { d, climbId, sessionId, first, second } = await device();
    const file = await backup(d);
    await rename(d, first.id);
    await editNotes(d, sessionId);
    await run(d, () => deleteLine(second.id));

    expect(await importRecords(d, file)).toMatchObject({ added: { ticks: 0, entries: 1 }, renamed: 0, kept: 2 });
    const after = await getJournal(d);
    expect(after.climbs.map((c) => [c.id, c.name])).toEqual([[climbId, 'Slab left']]);
    expect(after.sessions.map((s) => [s.id, s.notes])).toEqual([[sessionId, 'windy']]);
    expect(after.logs).toContainEqual(second);
    expect(summary(after)).toMatchObject({ climbs: 1, sends: 1, tries: 5 });

    expect(await importRecords(d, file)).toMatchObject({ added: { entries: 0 }, renamed: 0 });
    expect(await getJournal(d)).toEqual(after);
  });

  it('copies only the line that changed, into the same climb and session', async () => {
    const { d, climbId, sessionId, first, second } = await device();
    const file = await backup(d);
    await rename(d, first.id);
    await run(d, (now) => reviseLine(second.id, { ...send, notes: 'edited here' }, now));
    const before = await getJournal(d);

    expect(await importRecords(d, file)).toMatchObject({ added: { entries: 1 }, renamed: 1, kept: 1 });
    const after = await getJournal(d);
    for (const record of before.logs) expect(after.logs).toContainEqual(record);
    expect(after.logs).toContainEqual({ ...second, id: `${second.id}~2`, climbId, sessionId });
    expect(after.logs).toHaveLength(3);
    expect(after.climbs).toEqual(before.climbs);

    expect(await importRecords(d, file)).toMatchObject({ added: { entries: 0 }, renamed: 0 });
    expect(await getJournal(d)).toEqual(after);
  });

  it('adds the older session only for the line that needs its day', async () => {
    const { d, sessionId, second } = await device();
    const file = await backup(d);
    await run(d, () => deleteLine(second.id));
    await run(d, (now) => reviseVisit(sessionId, { ...session, dateIso: '2026-12-03' }, now));
    const before = await getJournal(d);

    expect(await importRecords(d, file)).toMatchObject({ added: { entries: 1 }, renamed: 1, kept: 0 });
    const after = await getJournal(d);
    expect(after.sessions.map((s) => [s.id, s.dateIso]).sort()).toEqual([
      [sessionId, '2026-12-03'],
      [`${sessionId}~2`, day],
    ]);
    // Only the restored line is in the copy; the unchanged one stays where it was.
    expect(after.logs.map((l) => [l.id, l.sessionId]).sort()).toEqual(
      [[before.logs[0]!.id, sessionId], [second.id, `${sessionId}~2`]].sort(),
    );

    expect(await importRecords(d, file)).toMatchObject({ added: { entries: 0 }, renamed: 0 });
    expect(await getJournal(d)).toEqual(after);
  });

  it('keeps a copied line found after the session moved again', async () => {
    const { d, sessionId, second } = await device();
    const file = await backup(d);
    await run(d, (now) => reviseLine(second.id, { ...send, notes: 'edited here' }, now));
    await importRecords(d, file);
    await run(d, (now) => reviseVisit(sessionId, { ...session, dateIso: '2026-12-03' }, now));
    const before = await getJournal(d);

    expect(await importRecords(d, file)).toMatchObject({ added: { entries: 0 }, renamed: 0 });
    expect(await getJournal(d)).toEqual(before);
  });
});

describe('project marks and device records', () => {
  it('restores a removed project mark onto the renamed climb', async () => {
    const { d, climbId, first } = await device();
    const file = await backup(d);
    await rename(d, first.id);
    const mark = (await getJournal(d)).projectMarks[0]!;
    await d.runAsync('DELETE FROM project_marks WHERE id = ?', mark.id);

    expect(await importRecords(d, file)).toMatchObject({ added: { entries: 1 }, renamed: 0 });
    const after = await getJournal(d);
    expect(after.projectMarks).toEqual([mark]);
    expect(after.climbs.map((c) => c.id)).toEqual([climbId]);
    expect(summary(after)).toMatchObject({ climbs: 1, projectsCompleted: 1 });
  });

  it('leaves a record its own ID when a version of another is dropped', async () => {
    const { d, sessionId } = await device();
    const stored = await getJournal(d);
    const session = stored.sessions[0]!;
    const own = { ...session, id: `${sessionId}~2`, notes: 'second' };
    const merge = mergeJournals(stored, { ...stored, sessions: [{ ...session, notes: 'first' }, own] });
    expect(merge.add.sessions).toEqual([own]);
    expect(merge).toMatchObject({ kept: 1 });
  });

  it('never overwrites what the device holds under an ID', async () => {
    const { d, first, sessionId } = await device();
    const file = await backup(d);
    await editNotes(d, sessionId);
    await rename(d, first.id);
    await run(d, (now) => reviseLine(first.id, { ...line, tries: 9 }, now));
    const before = await getJournal(d);

    await importRecords(d, file);
    const after = await getJournal(d);
    for (const table of Object.keys(before) as (keyof Journal)[]) {
      for (const record of before[table]) expect(after[table]).toContainEqual(record);
    }
  });

  it('does not count an unchanged non-empty session as skipped when its line is imported as a copy', async () => {
    const d = nodeDb();
    await migrateDbIfNeeded(d);
    await run(d, (now) => addLine({ ...line, climb: slab, newSession: true }, now));
    const onlyLine = (await getJournal(d)).logs[0]!;
    const file = await backup(d);
    await run(d, (now) => reviseLine(onlyLine.id, { ...line, notes: 'edited on phone' }, now));

    const res = await importRecords(d, file);
    expect(res).toMatchObject({ added: { entries: 1 }, renamed: 1, skipped: 0 });
  });

  it('writes nothing when the import fails part way', async () => {
    const { d, sessionId, second } = await device();
    const file = await backup(d);
    await run(d, () => deleteLine(second.id));
    await run(d, (now) => reviseVisit(sessionId, { ...session, dateIso: '2026-12-03' }, now));
    const before = await getJournal(d);
    // The older session goes in first, then this line fails.
    await failInsert(d, 'climb_logs', second.id);

    await expect(importRecords(d, file)).rejects.toThrow('disk full');
    expect(await getJournal(d)).toEqual(before);
  });
});
