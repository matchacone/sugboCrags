import type { Journal } from '../../src/data/schema';
import { buildExport, parseBackup } from '../../src/lib/backup-format';
import { deriveRouteTicks } from '../../src/lib/journal';
import {
  addLine,
  addVisit,
  canMoveClimb,
  deleteClimb,
  deleteLine,
  deleteMark,
  markProject,
  restore,
  reviseLine,
  reviseVisit,
  undoAdd,
  unmarkProject,
  type Change,
  type Command,
  type LineRevision,
  type NewLine,
} from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import { R } from './legacyFixtures';

const now = new Date('2026-12-09T08:00:00.000Z');
const later = new Date('2026-12-10T08:00:00.000Z');

function run(journal: Journal, command: Command): { journal: Journal; change: Change } {
  const change = command(journal);
  const next = upsert(without(journal, change.remove), change.put);
  // Whatever a command writes, a backup of it must import again.
  expect(() => parseBackup(JSON.stringify(buildExport(next, 'FR')))).not.toThrow();
  return { journal: next, change };
}

const route = (routeId: string) => ({ kind: 'route' as const, routeId });
const custom = (name = 'Blue Arete', cragId = 'poog') => ({ kind: 'custom' as const, cragId, name });
const line = (patch: Partial<NewLine> = {}): NewLine => ({
  climb: route(R.goldenSplit), dateIso: '2026-12-09', outcome: 'sent', sendStyle: 'redpoint', ...patch,
});
const add = (journal: Journal, patch: Partial<NewLine> = {}) => run(journal, addLine(line(patch), now));

describe('logging', () => {
  it('logs a guidebook route under one climb, with its name and grade copied', () => {
    let { journal } = add(emptyJournal(), { sendStyle: 'flash', tries: 4 });
    journal = add(journal, { dateIso: '2026-12-08', outcome: 'attempted' }).journal;

    expect(journal.climbs).toHaveLength(1);
    expect(journal.climbs[0]).toMatchObject({
      id: `route:${R.goldenSplit}`, routeId: R.goldenSplit, cragId: 'cantabaco', name: 'Golden Split',
    });
    expect(journal.climbs[0]!.gradeText).toBeTruthy();
    // A flash is one try by definition; an attempt's style is not kept.
    expect(journal.logs.map((l) => [l.outcome, l.sendStyle, l.tries])).toEqual([
      ['sent', 'flash', 1],
      ['attempted', undefined, undefined],
    ]);
    expect(deriveRouteTicks(journal).sends).toHaveLength(1);
  });

  it('keeps unknown tries unknown and refuses zero', () => {
    const { journal } = add(emptyJournal());
    expect(journal.logs[0]).not.toHaveProperty('tries');
    for (const tries of [0, -1, 1.5, NaN]) expect(() => add(journal, { tries })).toThrow('Tries must be 1 or more');
  });

  it('needs an outcome, a real date, a known route and a name for a new climb', () => {
    const none = emptyJournal();
    expect(() => add(none, { outcome: undefined })).toThrow('Choose Sent or Attempted.');
    expect(() => add(none, { dateIso: '2026-02-30' })).toThrow('real date');
    expect(() => add(none, { climb: route('nope') })).toThrow('not in this guidebook');
    expect(() => add(none, { climb: custom('  ') })).toThrow('Name the climb.');
    expect(() => add(none, { climb: custom('x', 'nowhere') })).toThrow('Choose a crag.');
  });

  it('never matches a custom climb to a route, or to another climb, by name', () => {
    let { journal } = add(emptyJournal());
    journal = add(journal, { climb: custom('Golden Split', 'cantabaco') }).journal;
    journal = add(journal, { climb: custom('Golden Split', 'cantabaco') }).journal;

    expect(journal.climbs).toHaveLength(3);
    expect(journal.climbs.filter((c) => c.routeId)).toHaveLength(1);
    expect(deriveRouteTicks(journal).sends[0]!.sendCount).toBe(1);
  });

  it('joins an earlier custom climb when the user chooses it', () => {
    let { journal } = add(emptyJournal(), { climb: custom(), outcome: 'attempted' });
    journal = add(journal, { climb: { kind: 'climb', climbId: journal.climbs[0]!.id } }).journal;
    expect([journal.climbs.length, journal.logs.length]).toEqual([1, 2]);
  });

  it('marks a project apart from the outcome, once', () => {
    let { journal } = add(emptyJournal(), { outcome: 'attempted', project: true });
    journal = add(journal, { outcome: 'attempted', project: true }).journal;
    expect(journal.projectMarks).toHaveLength(1);
    expect(deriveRouteTicks(journal).projects.has(R.goldenSplit)).toBe(true);

    journal = add(journal).journal; // a send completes it and keeps the mark
    expect(journal.projectMarks).toHaveLength(1);
    expect(deriveRouteTicks(journal).projects.size).toBe(0);
  });

  it('marks a route as a project without logging anything', () => {
    let { journal } = run(emptyJournal(), markProject(route(R.kalipay), '2026-12-09', now));
    journal = run(journal, markProject(route(R.kalipay), '2026-12-09', now)).journal;
    expect([journal.climbs.length, journal.logs.length, journal.projectMarks.length]).toEqual([1, 0, 1]);
  });

  it('counts a pitch send as partial only', () => {
    const { journal } = add(emptyJournal(), { climb: route(R.kalipay), pitchLabel: 'P1' });
    const derived = deriveRouteTicks(journal);
    expect([derived.sends.length, derived.partials.map((p) => p.routeId)]).toEqual([0, [R.kalipay]]);
  });
});

describe('visits', () => {
  const visited = () => run(emptyJournal(), addVisit({ cragId: 'cantabaco', dateIso: '2026-12-09', notes: ' dry ' }, now));

  it('stores a visit with no climbs', () => {
    expect(visited().journal.sessions).toMatchObject([{ cragName: 'Cantabaco', notes: 'dry' }]);
  });

  it('attaches a line only when asked, and only at the same crag and date', () => {
    const { journal, change } = visited();
    const sessionId = change.put.sessions[0]!.id;
    expect(add(journal).journal.logs[0]).not.toHaveProperty('sessionId');

    const attached = add(journal, { sessionId }).journal.logs[0]!;
    expect(attached).toMatchObject({ sessionId });
    expect(attached).not.toHaveProperty('dateIso');
    expect(() => add(journal, { sessionId, dateIso: '2026-12-08' })).toThrow('another crag or on another day');
    expect(() => add(journal, { sessionId, climb: custom('x', 'poog') })).toThrow('another crag or on another day');
  });

  it('cannot change crag once it has climbs; its date moves them', () => {
    const start = visited();
    const sessionId = start.change.put.sessions[0]!.id;
    let { journal } = add(start.journal, { sessionId });
    expect(() => run(journal, reviseVisit(sessionId, { cragId: 'poog', dateIso: '2026-12-09' }))).toThrow('cannot change crag');

    journal = run(journal, reviseVisit(sessionId, { cragId: 'cantabaco', dateIso: '2026-12-07', notes: 'dry' }, later)).journal;
    expect(deriveRouteTicks(journal).sends[0]!.first.dateIso).toBe('2026-12-07');
  });

  it('writes nothing when nothing changed', () => {
    const { journal, change } = visited();
    const { id } = change.put.sessions[0]!;
    expect(reviseVisit(id, { cragId: 'cantabaco', dateIso: '2026-12-09', notes: 'dry' }, later)(journal).put.sessions).toEqual([]);
  });
});

describe('editing a line', () => {
  const edit = (journal: Journal, patch: Partial<LineRevision> = {}) => {
    const stored = journal.logs[0]!;
    return run(journal, reviseLine(stored.id, { ...stored, dateIso: stored.dateIso!, ...patch }, later));
  };

  it('keeps everything it was not asked to change, and writes nothing when nothing changed', () => {
    const { journal } = add(emptyJournal(), {
      tries: 3, stars: 4, perceivedGradeFr: '6a', pitchLabel: 'P9', notes: 'n', climb: route(R.kalipay),
    });
    expect(edit(journal).journal).toEqual(journal);

    const changed = edit(journal, { notes: 'new' }).journal.logs[0]!;
    expect(changed).toEqual({ ...journal.logs[0], notes: 'new', updatedAt: later.toISOString() });
  });

  it('lets a converted entry keep having no result, but not lose one', () => {
    const { journal } = add(emptyJournal(), { outcome: 'attempted' });
    expect(() => edit(journal, { outcome: undefined })).toThrow('Choose Sent or Attempted.');

    const { outcome: _, ...rest } = journal.logs[0]!;
    const next = edit({ ...journal, logs: [rest] }, { notes: 'x' }).journal.logs[0]!;
    expect(next).not.toHaveProperty('outcome');
    expect(next.notes).toBe('x');
  });

  it('changes a custom climb’s details, and its crag only while it has one line in no visit', () => {
    let { journal } = add(emptyJournal(), { climb: custom() });
    const climbId = journal.climbs[0]!.id;
    const details = { cragId: 'danao', name: 'Red Arete', gradeText: '6b' };
    expect(canMoveClimb(journal, climbId)).toBe(true);
    journal = edit(journal, { custom: details }).journal;
    expect(journal.climbs[0]).toMatchObject({ cragId: 'danao', cragName: 'Danao Crag', name: 'Red Arete', gradeText: '6b' });

    journal = edit(journal, { custom: { ...details, gradeText: '' } }).journal;
    expect(journal.climbs[0]).not.toHaveProperty('gradeText');

    journal = add(journal, { climb: { kind: 'climb', climbId } }).journal;
    expect(() => edit(journal, { custom: { ...details, cragId: 'poog' } })).toThrow('can no longer change');
  });

  it('never edits a guidebook climb', () => {
    const { journal } = add(emptyJournal());
    expect(edit(journal, { custom: { cragId: 'poog', name: 'mine' } }).journal.climbs).toEqual(journal.climbs);
  });
});

describe('deleting and Undo', () => {
  /** A project with an attempt and two sends, one of them on a visit. */
  function history() {
    const start = run(emptyJournal(), addVisit({ cragId: 'cantabaco', dateIso: '2026-12-09' }, now));
    const sessionId = start.change.put.sessions[0]!.id;
    let { journal } = add(start.journal, { outcome: 'attempted', project: true, dateIso: '2026-12-01' });
    journal = add(journal, { sessionId, notes: 'first' }).journal;
    journal = add(journal, { dateIso: '2026-12-08', sendStyle: 'toprope' }).journal;
    return journal;
  }

  it('deletes only that send; the climb, project, visit and other lines stay', () => {
    const journal = history();
    const send = journal.logs.find((l) => l.notes === 'first')!;
    const deleted = run(journal, deleteLine(send.id));

    expect(deleted.journal).toEqual({ ...journal, logs: journal.logs.filter((l) => l.id !== send.id) });
    const back = run(deleted.journal, restore(deleted.change)).journal;
    expect(back.logs).toContainEqual(send);
    expect(back.logs).toHaveLength(3);
  });

  it('keeps a climb and its project when the last line goes', () => {
    let { journal } = add(emptyJournal(), { project: true });
    journal = run(journal, deleteLine(journal.logs[0]!.id)).journal;
    expect([journal.climbs.length, journal.projectMarks.length, journal.logs.length]).toEqual([1, 1, 0]);
    expect(() => run(journal, deleteClimb(journal.climbs[0]!.id))).toThrow('still has history');

    journal = run(journal, deleteMark(journal.projectMarks[0]!.id)).journal;
    expect(run(journal, deleteClimb(journal.climbs[0]!.id)).journal.climbs).toEqual([]);
  });

  it('restores a line whose climb was removed since', () => {
    const { journal: before } = add(emptyJournal(), { climb: custom() });
    const deleted = run(before, deleteLine(before.logs[0]!.id));
    const gone = run(deleted.journal, deleteClimb(before.climbs[0]!.id)).journal;
    expect(run(gone, restore(deleted.change)).journal).toEqual(before);
  });

  it('restores nothing twice, and never over a different record', () => {
    const journal = history();
    const deleted = run(journal, deleteLine(journal.logs[0]!.id));
    const back = run(deleted.journal, restore(deleted.change)).journal;
    expect(restore(deleted.change)(back).put.logs).toEqual([]);

    const taken = { ...back, logs: back.logs.map((l) => (l.id === journal.logs[0]!.id ? { ...l, notes: 'other' } : l)) };
    expect(() => restore(deleted.change)(taken)).toThrow('A different record now has this ID.');
  });

  it('removes every mark of a climb at once, and puts them all back', () => {
    const journal = history();
    const gone = run(journal, unmarkProject(`route:${R.goldenSplit}`));
    expect(gone.journal.projectMarks).toEqual([]);
    expect(gone.journal.logs).toEqual(journal.logs);
    expect(run(gone.journal, restore(gone.change)).journal).toEqual(journal);
  });

  it('undoes an add without touching what was there before', () => {
    const before = history();
    const added = add(before, { climb: custom(), project: true });
    expect(run(added.journal, undoAdd(added.change)).journal).toEqual(before);

    const again = add(before, { notes: 'again' });
    expect(run(again.journal, undoAdd(again.change)).journal).toEqual(before);
  });

  it('keeps a climb an Undo would remove once something else was logged on it', () => {
    const added = add(emptyJournal(), { climb: custom() });
    const more = add(added.journal, { climb: { kind: 'climb', climbId: added.journal.climbs[0]!.id } }).journal;
    const after = run(more, undoAdd(added.change)).journal;
    expect([after.climbs.length, after.logs.length]).toEqual([1, 1]);
  });

  it('uses the session date when revising a session line to mark as project and rejects unsafe tries', () => {
    const start = run(emptyJournal(), addVisit({ cragId: 'cantabaco', dateIso: '2026-12-09' }, now));
    const sessionId = start.change.put.sessions[0]!.id;
    const { journal } = add(start.journal, { sessionId, dateIso: '2026-12-09' });
    const logId = journal.logs[0]!.id;

    const revised = run(journal, reviseLine(logId, { dateIso: '', outcome: 'sent', project: true }, now));
    expect(revised.journal.projectMarks[0]?.dateIso).toBe('2026-12-09');

    expect(() =>
      add(emptyJournal(), { outcome: 'attempted', tries: Number.MAX_SAFE_INTEGER + 1 }),
    ).toThrow('Tries must be 1 or more');
  });

  it('rejects cross-table ID collisions when restoring deleted records', () => {
    const { journal } = add(emptyJournal(), { project: true });
    const mark = journal.projectMarks[0]!;
    const deleted = run(journal, deleteMark(mark.id));
    // A converted log without outcome has the exact same shape as a project mark.
    const sameShapeLog = { ...mark };
    const collision = { ...deleted.journal, logs: [...deleted.journal.logs, sameShapeLog] };
    expect(() => restore(deleted.change)(collision)).toThrow('A different record now has this ID.');
  });
});
