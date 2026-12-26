/**
 * Every change the screens make to the journal (SPEC §5.8), as pure commands: a command reads the
 * journal and returns the rows to write and delete. journal-db.ts applies one in a transaction.
 * Nothing here matches climbs by name, guesses a value or removes more than it was asked to.
 */
import { CRAG_DIRECTORY } from '../data';
import type {
  ActivityVisibility,
  Climb,
  ClimbingDiscipline,
  ClimbLog,
  Journal,
  LogResult,
  ProjectMark,
  SendStyle,
  Session,
} from '../data/schema';
import { isRealDate } from './dates';
import { climbKey } from './journal';
import { bundledRoute, routeClimbId } from './journal-convert';
import { emptyJournal } from './journal-merge';
import { newTickId, SENT_STYLES } from './ticks';

export class EditError extends Error {}

export interface Change {
  /** Rows to insert or update. */
  put: Journal;
  /** Rows to delete, as they were. */
  remove: Journal;
  /** For Undo: what deleted rows referred to, and rows as they were before an update. */
  parents: Journal;
}

export type Command = (journal: Journal) => Change;

/** An official route, an earlier climb, or a new custom climb. */
export type ClimbChoice =
  | { kind: 'route'; routeId: string }
  | { kind: 'climb'; climbId: string }
  | { kind: 'custom'; cragId: string; name: string; gradeText?: string; discipline?: ClimbingDiscipline };

export interface LineFields {
  /** Ignored for a line in a session, which takes the session's date. */
  dateIso: string;
  /** Required for a new line; only a converted climb without a result has none. */
  outcome?: LogResult;
  /** Undefined is unknown, never zero. */
  tries?: number;
  sendStyle?: SendStyle;
  pitchLabel?: string;
  stars?: 1 | 2 | 3 | 4 | 5;
  perceivedGradeFr?: string;
  notes?: string;
  visibility?: ActivityVisibility;
}

export interface NewLine extends LineFields {
  climb: ClimbChoice;
  sessionId?: string;
  /** Start a session at the climb's crag on this date and put the line in it. */
  newSession?: boolean;
  /** Also track the climb as a project. */
  project?: boolean;
}

export interface LineRevision extends LineFields {
  /** Undefined leaves the line where it is, null takes it out of its session, an ID moves it in. */
  sessionId?: string | null;
  /** A custom climb's own details; they apply to every line of that climb. */
  custom?: { cragId: string; name?: string; gradeText?: string; discipline?: ClimbingDiscipline };
  project?: boolean;
}

export interface VisitFields {
  cragId: string;
  dateIso: string;
  durationMinutes?: number;
  title?: string;
  notes?: string;
  visibility?: ActivityVisibility;
}

const change = (patch: Partial<Change>): Change => ({
  put: emptyJournal(),
  remove: emptyJournal(),
  parents: emptyJournal(),
  ...patch,
});
const rows = (patch: Partial<Journal>): Journal => ({ ...emptyJournal(), ...patch });

/** Absent fields are left out, as records read from the database are. */
const compact = <T extends object>(record: T): T =>
  Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined)) as T;

const clean = (value: string | undefined): string | undefined => value?.trim() || undefined;
/** Text the user did not touch is kept exactly as stored; new text is trimmed. */
const keep = (next: string | undefined, stored: string | undefined) => (next === stored ? stored : clean(next));

function find<T extends { id: string }>(list: T[], id: string, what: string): T {
  const found = list.find((record) => record.id === id);
  if (!found) throw new EditError(`That ${what} no longer exists.`);
  return found;
}

/** A new ID no session or climb has (`space` = records), or no line or mark (`space` = lines). */
function freeId(wanted: string, space: { id: string }[]): string {
  const taken = new Set(space.map((record) => record.id));
  let id = wanted;
  for (let n = 2; taken.has(id); n++) id = `${wanted}~${n}`;
  return id;
}

function crag(cragId: string) {
  const found = CRAG_DIRECTORY.find((c) => c.id === cragId);
  if (!found) throw new EditError('Choose a crag.');
  return { cragId: found.id, cragName: found.name, region: found.region };
}

/** The climb a choice means, and whether it has yet to be stored. */
function resolveClimb(journal: Journal, choice: ClimbChoice, stamp: string): { climb: Climb; isNew: boolean } {
  if (choice.kind === 'climb') return { climb: find(journal.climbs, choice.climbId, 'climb'), isNew: false };
  const space = [...journal.sessions, ...journal.climbs];
  if (choice.kind === 'route') {
    const id = routeClimbId(choice.routeId);
    // Logging an official route must stay with that route if a custom record is later unlinked.
    const same = journal.climbs.filter((c) => c.routeId === choice.routeId && c.matchedAt === undefined);
    const existing = same.find((c) => c.id === id) ?? same[0];
    if (existing) return { climb: existing, isNew: false };
    const facts = bundledRoute(choice.routeId);
    if (!facts) throw new EditError('That route is not in this guidebook.');
    const { cragId, cragName, region, name, gradeFr } = facts;
    const climb: Climb = {
      id: freeId(id, space), routeId: choice.routeId, cragId, cragName, region, name, gradeText: gradeFr,
      createdAt: stamp, updatedAt: stamp,
    };
    return { climb, isNew: true };
  }
  const name = clean(choice.name);
  if (!name) throw new EditError('Name the climb.');
  const climb = compact<Climb>({
    id: freeId(newTickId(), space), ...crag(choice.cragId), name, gradeText: clean(choice.gradeText),
    discipline: choice.discipline, createdAt: stamp, updatedAt: stamp,
  });
  return { climb, isNew: true };
}

/** Link the selected custom record without moving its lines or replacing its logged details. */
export const matchClimb =
  (climbId: string, routeId: string, now = new Date()): Command =>
  (journal) => {
    const climb = find(journal.climbs, climbId, 'climb');
    const route = bundledRoute(routeId);
    if (!route) throw new EditError('That route is not in this guidebook.');
    if (climb.cragId !== route.cragId) throw new EditError('Choose a route at the same crag.');
    if (climb.routeId === routeId && climb.matchedAt !== undefined) return change({});
    if (climb.routeId !== undefined) throw new EditError('This climb already has a guidebook route.');
    const stamp = now.toISOString();
    return change({ put: rows({ climbs: [{ ...climb, routeId, matchedAt: stamp, updatedAt: stamp }] }) });
  };

/** Only an explicit match can be removed. A native guidebook record always keeps its route. */
export const unmatchClimb =
  (climbId: string, now = new Date()): Command =>
  (journal) => {
    const climb = find(journal.climbs, climbId, 'climb');
    if (climb.routeId === undefined) return change({});
    if (climb.matchedAt === undefined || climb.cragId === undefined) {
      throw new EditError('Only a matched custom climb can be unlinked.');
    }
    const { routeId: _, matchedAt: __, ...custom } = climb;
    return change({ put: rows({ climbs: [{ ...custom, updatedAt: now.toISOString() }] }) });
  };

/** Marks of a climb, or of any climb row for the same route. */
export function marksOf(journal: Journal, key: string): ProjectMark[] {
  const ids = new Set(journal.climbs.filter((c) => climbKey(c) === key).map((c) => c.id));
  return journal.projectMarks.filter((m) => ids.has(m.climbId));
}

function newMark(journal: Journal, climbId: string, dateIso: string, stamp: string): ProjectMark {
  return {
    id: freeId(newTickId(), [...journal.logs, ...journal.projectMarks]),
    climbId, dateIso, createdAt: stamp, updatedAt: stamp,
  };
}

/** The stored values of one line's fields, checked. */
function lineFields(fields: LineFields, stored?: ClimbLog) {
  const { outcome, pitchLabel, stars, perceivedGradeFr } = fields;
  if (outcome === undefined && (!stored || stored.outcome !== undefined)) {
    throw new EditError('Choose Sent or Attempted.');
  }
  const sendStyle = outcome === 'sent' ? fields.sendStyle : undefined;
  if (sendStyle !== undefined && !SENT_STYLES.includes(sendStyle)) throw new EditError('Choose a send style.');
  // An onsight or flash is one try by definition.
  const tries = sendStyle === 'onsight' || sendStyle === 'flash' ? 1 : fields.tries;
  if (tries !== undefined && !(Number.isSafeInteger(tries) && tries >= 1)) {
    throw new EditError('Tries must be 1 or more, or left blank.');
  }
  return {
    outcome, tries, sendStyle, pitchLabel: keep(pitchLabel, stored?.pitchLabel), stars, perceivedGradeFr,
    notes: keep(fields.notes, stored?.notes), visibility: fields.visibility,
  };
}

function checkDate(dateIso: string) {
  if (!isRealDate(dateIso)) throw new EditError('Enter a real date as YYYY-MM-DD.');
}

export const addLine =
  (input: NewLine, now = new Date()): Command =>
  (journal) => {
    const stamp = now.toISOString();
    const { climb, isNew } = resolveClimb(journal, input.climb, stamp);
    let sessionId = input.sessionId;
    const sessions: Session[] = [];
    if (sessionId !== undefined) checkSession(journal, sessionId, climb.cragId, input.dateIso);
    else {
      checkDate(input.dateIso);
      if (input.newSession) {
        sessionId = freeId(newTickId(), [...journal.sessions, ...journal.climbs, climb]);
        sessions.push({ id: sessionId, ...crag(climb.cragId ?? ''), dateIso: input.dateIso, createdAt: stamp, updatedAt: stamp });
      }
    }
    const log = compact<ClimbLog>({
      id: freeId(newTickId(), [...journal.logs, ...journal.projectMarks]),
      climbId: climb.id, sessionId, dateIso: sessionId === undefined ? input.dateIso : undefined,
      ...lineFields(input), createdAt: stamp, updatedAt: stamp,
    });
    const marks =
      input.project && !marksOf(journal, climbKey(climb)).length
        ? [newMark({ ...journal, logs: [...journal.logs, log] }, climb.id, input.dateIso, stamp)]
        : [];
    return change({ put: rows({ sessions, climbs: isNew ? [climb] : [], logs: [log], projectMarks: marks }) });
  };

/** A line may only join a session of its climb's crag on its own date. */
const HIDING = { private: 2, followers: 1, public: 0 } as const;

/** A line leaving its session stays at least as hidden as the session was. */
function outOfSession<T extends { visibility?: ClimbLog['visibility'] }>(line: T, session: Session | undefined): T {
  const from = session?.visibility;
  if (!from || (line.visibility && HIDING[line.visibility] >= HIDING[from])) return line;
  return { ...line, visibility: from };
}

function checkSession(journal: Journal, sessionId: string, cragId: string | undefined, dateIso: string | undefined) {
  const session = find(journal.sessions, sessionId, 'session');
  if (session.cragId !== cragId || session.dateIso !== dateIso) {
    throw new EditError('That session is at another crag or on another day.');
  }
}

const equal = (a: object, b: object) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => (a as Record<string, unknown>)[key] === (b as Record<string, unknown>)[key]);
};

const changed = (a: object, b: object) => !equal(a, b);

/** Whether a custom climb's crag may still change: one line, and that one in no session. */
export const canMoveClimb = (journal: Journal, climbId: string): boolean => {
  const lines = journal.logs.filter((l) => l.climbId === climbId);
  return lines.length === 1 && lines[0]!.sessionId === undefined;
};

export const reviseLine =
  (logId: string, input: LineRevision, now = new Date()): Command =>
  (journal) => {
    const stamp = now.toISOString();
    const log = find(journal.logs, logId, 'log entry');
    const climb = find(journal.climbs, log.climbId, 'climb');
    if (input.custom && climb.matchedAt !== undefined) throw new EditError('This climb is linked to a guidebook route.');
    const sessionId = input.sessionId === undefined ? log.sessionId : (input.sessionId ?? undefined);
    if (sessionId === undefined) checkDate(input.dateIso);
    else if (sessionId !== log.sessionId) {
      // Joining never moves a line to another day: the dates must already agree.
      const from = journal.sessions.find((s) => s.id === log.sessionId);
      const cragId = climb.routeId === undefined ? input.custom?.cragId ?? climb.cragId : climb.cragId;
      checkSession(journal, sessionId, cragId, from?.dateIso ?? input.dateIso);
    }
    const edited = compact<ClimbLog>({
      id: log.id, climbId: log.climbId, sessionId, dateIso: sessionId === undefined ? input.dateIso : undefined,
      ...lineFields(input, log), createdAt: log.createdAt, updatedAt: log.updatedAt,
    });
    // A visibility chosen in this same save stands.
    const next =
      log.sessionId !== undefined && sessionId !== log.sessionId && edited.visibility === log.visibility
        ? outOfSession(edited, journal.sessions.find((s) => s.id === log.sessionId))
        : edited;
    const logs = changed(next, log) ? [{ ...next, updatedAt: stamp }] : [];

    const climbs: Climb[] = [];
    if (input.custom && climb.routeId === undefined) {
      const { cragId, gradeText, discipline } = input.custom;
      const name = keep(input.custom.name, climb.name);
      if (!name && climb.name) throw new EditError('Name the climb.');
      let place = { cragId: climb.cragId, cragName: climb.cragName, region: climb.region };
      if (cragId !== climb.cragId) {
        if (!canMoveClimb(journal, climb.id)) throw new EditError('This climb’s crag can no longer change.');
        place = crag(cragId);
      }
      const revised = compact<Climb>({
        ...climb, ...place, name, gradeText: keep(gradeText, climb.gradeText), discipline,
      });
      // Clearing a field drops it, which the spread above would have kept.
      for (const key of ['gradeText', 'discipline'] as const) if (revised[key] !== undefined && !input.custom[key]) delete revised[key];
      if (changed(revised, climb)) climbs.push({ ...revised, updatedAt: stamp });
    }

    const markDate = sessionId === undefined ? input.dateIso : find(journal.sessions, sessionId, 'session').dateIso;
    const marks =
      input.project && !marksOf(journal, climbKey(climb)).length
        ? [newMark(journal, climb.id, markDate, stamp)]
        : [];
    return change({ put: rows({ climbs, logs, projectMarks: marks }) });
  };

function checkDuration(durationMinutes: number | undefined) {
  if (durationMinutes !== undefined && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440)) {
    throw new EditError('Duration must be between 1 and 1440 minutes.');
  }
}

export const addVisit =
  (input: VisitFields, now = new Date()): Command =>
  (journal) => {
    checkDate(input.dateIso);
    checkDuration(input.durationMinutes);
    const stamp = now.toISOString();
    const session = compact<Session>({
      id: freeId(newTickId(), [...journal.sessions, ...journal.climbs]),
      ...crag(input.cragId),
      dateIso: input.dateIso,
      durationMinutes: input.durationMinutes,
      title: clean(input.title),
      notes: clean(input.notes),
      visibility: input.visibility,
      createdAt: stamp,
      updatedAt: stamp,
    });
    return change({ put: rows({ sessions: [session] }) });
  };

export const reviseVisit =
  (id: string, input: VisitFields, now = new Date()): Command =>
  (journal) => {
    const session = find(journal.sessions, id, 'visit');
    checkDate(input.dateIso);
    checkDuration(input.durationMinutes);
    let place = { cragId: session.cragId, cragName: session.cragName, region: session.region };
    if (input.cragId !== session.cragId) {
      if (journal.logs.some((l) => l.sessionId === id)) throw new EditError('A session with climbs cannot change crag.');
      place = crag(input.cragId);
    }
    const next = compact<Session>({
      id,
      ...place,
      dateIso: input.dateIso,
      durationMinutes: input.durationMinutes,
      title: keep(input.title, session.title),
      notes: keep(input.notes, session.notes),
      visibility: input.visibility,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    });
    const same =
      next.cragId === session.cragId &&
      next.dateIso === session.dateIso &&
      next.durationMinutes === session.durationMinutes &&
      next.title === session.title &&
      next.notes === session.notes &&
      next.visibility === session.visibility;
    return change({ put: rows({ sessions: same ? [] : [{ ...next, updatedAt: now.toISOString() }] }) });
  };

/** Adds a project mark without logging anything. A climb already marked is left alone. */
export const markProject =
  (choice: ClimbChoice, dateIso: string, now = new Date()): Command =>
  (journal) => {
    checkDate(dateIso);
    const stamp = now.toISOString();
    const { climb, isNew } = resolveClimb(journal, choice, stamp);
    if (marksOf(journal, climbKey(climb)).length) return change({});
    return change({
      put: rows({ climbs: isNew ? [climb] : [], projectMarks: [newMark(journal, climb.id, dateIso, stamp)] }),
    });
  };

const parentsOf = (journal: Journal, lines: (ClimbLog | ProjectMark)[]): Journal => {
  const climbIds = new Set(lines.map((l) => l.climbId));
  const sessionIds = new Set(lines.map((l) => (l as ClimbLog).sessionId));
  return rows({
    climbs: journal.climbs.filter((c) => climbIds.has(c.id)),
    sessions: journal.sessions.filter((s) => sessionIds.has(s.id)),
  });
};

/** Takes a line out of its session and keeps it, on the session's date. */
export const detachLine =
  (id: string, now = new Date()): Command =>
  (journal) => {
    const log = find(journal.logs, id, 'log entry');
    if (log.sessionId === undefined) return change({});
    const session = find(journal.sessions, log.sessionId, 'session');
    const { sessionId: _, ...rest } = log;
    const freed = outOfSession({ ...rest, dateIso: session.dateIso, updatedAt: now.toISOString() }, session);
    return change({ put: rows({ logs: [freed] }) });
  };

/** Undoes a change to one line, only if nothing has changed it since. */
export const revertLine =
  (before: ClimbLog, { put }: Change): Command =>
  (journal) => {
    const current = find(journal.logs, before.id, 'log entry');
    if (!changed(current, before)) return change({});
    const after = put.logs.find((l) => l.id === before.id);
    if (!after || changed(current, after)) throw new EditError('That entry has changed since.');
    if (before.sessionId !== undefined) {
      const session = find(journal.sessions, before.sessionId, 'session');
      const climb = find(journal.climbs, before.climbId, 'climb');
      if (session.cragId !== climb.cragId) throw new EditError('That entry has changed since.');
    }
    return change({ put: rows({ logs: [before] }) });
  };

/** Deletes one log line. Its climb, project mark, other lines and session all stay. */
export const deleteLine =
  (id: string): Command =>
  (journal) => {
    const log = find(journal.logs, id, 'log entry');
    return change({ remove: rows({ logs: [log] }), parents: parentsOf(journal, [log]) });
  };

export const reviseMark =
  (id: string, dateIso: string, notes: string, now = new Date()): Command =>
  (journal) => {
    const mark = find(journal.projectMarks, id, 'project mark');
    checkDate(dateIso);
    const nextNotes = keep(notes, mark.notes);
    if (dateIso === mark.dateIso && nextNotes === mark.notes) return change({});
    const updated = compact({ ...mark, dateIso, notes: nextNotes, updatedAt: now.toISOString() });
    return change({ put: rows({ projectMarks: [updated] }) });
  };

export const deleteMark =
  (id: string): Command =>
  (journal) => {
    const mark = find(journal.projectMarks, id, 'project mark');
    return change({ remove: rows({ projectMarks: [mark] }), parents: parentsOf(journal, [mark]) });
  };

/** Stops tracking a climb as a project; its log lines stay. */
export const unmarkProject =
  (key: string): Command =>
  (journal) => {
    const marks = marksOf(journal, key);
    return change({ remove: rows({ projectMarks: marks }), parents: parentsOf(journal, marks) });
  };

/** Removes a session and nothing else: its lines stay, standalone, on its date. */
export const deleteSession =
  (id: string, now = new Date()): Command =>
  (journal) => {
    const session = find(journal.sessions, id, 'session');
    const lines = journal.logs.filter((l) => l.sessionId === id);
    const freed = lines.map(({ sessionId: _, ...line }) =>
      outOfSession({ ...line, dateIso: session.dateIso, updatedAt: now.toISOString() }, session),
    );
    return change({
      put: rows({ logs: freed }), remove: rows({ sessions: [session] }), parents: rows({ logs: lines }),
    });
  };

/**
 * Undoes deleteSession: the session comes back with exactly the lines it had. All or nothing: if
 * any of them has changed since, nothing is written.
 */
export const restoreSession =
  ({ put, remove, parents }: Change): Command =>
  (journal) => {
    const session = remove.sessions[0]!;
    const there = [...journal.sessions, ...journal.climbs].find((r) => r.id === session.id);
    if (there && !equal(there, session)) throw new EditError('A different record now has this ID.');
    const logs = parents.logs.flatMap((original) => {
      const current = find(journal.logs, original.id, 'log entry');
      if (equal(current, original)) return [];
      const freed = put.logs.find((l) => l.id === original.id)!;
      const crag = journal.climbs.find((c) => c.id === current.climbId)?.cragId;
      if (!equal(current, freed) || crag !== session.cragId) {
        throw new EditError('An entry from this session has changed since.');
      }
      return [original];
    });
    return change({ put: rows({ sessions: there ? [] : [session], logs }) });
  };

/** Removes a climb that has nothing left on it. */
export const deleteClimb =
  (id: string): Command =>
  (journal) => {
    const climb = find(journal.climbs, id, 'climb');
    if ([...journal.logs, ...journal.projectMarks].some((line) => line.climbId === id)) {
      throw new EditError('This climb still has history. Delete that first.');
    }
    return change({ remove: rows({ climbs: [climb] }) });
  };

/**
 * Puts back exactly what a delete removed. A record already back is left alone; if a different
 * record now has its ID, nothing is restored.
 */
export const restore =
  ({ remove, parents }: Change): Command =>
  (journal) => {
    const put = emptyJournal();
    const spaces = [['sessions', 'climbs'], ['logs', 'projectMarks']] as const;
    for (const space of spaces) {
      const taken = new Map<string, { table: keyof Journal; record: object }>(
        space.flatMap((t) => journal[t].map((r) => [r.id, { table: t, record: r }] as const)),
      );
      for (const table of space) {
        for (const record of remove[table]) {
          const there = taken.get(record.id);
          if (!there) (put[table] as object[]).push(record);
          else if (there.table !== table || !equal(there.record, record)) {
            throw new EditError('A different record now has this ID.');
          }
        }
      }
    }
    // A climb or session deleted since comes back with the line that needs it.
    const recordTaken = new Map<string, { table: 'sessions' | 'climbs'; record: object }>([
      ...journal.sessions.map((r) => [r.id, { table: 'sessions' as const, record: r }] as const),
      ...journal.climbs.map((r) => [r.id, { table: 'climbs' as const, record: r }] as const),
      ...put.sessions.map((r) => [r.id, { table: 'sessions' as const, record: r }] as const),
      ...put.climbs.map((r) => [r.id, { table: 'climbs' as const, record: r }] as const),
    ]);
    for (const table of ['sessions', 'climbs'] as const) {
      for (const parent of parents[table]) {
        const there = recordTaken.get(parent.id);
        if (!there) {
          (put[table] as object[]).push(parent);
          recordTaken.set(parent.id, { table, record: parent });
        } else if (there.table !== table) {
          throw new EditError('A different record now has this ID.');
        }
      }
    }
    const sessionsById = new Map([...journal.sessions, ...put.sessions].map((s) => [s.id, s]));
    const climbsById = new Map([...journal.climbs, ...put.climbs].map((c) => [c.id, c]));
    for (const log of put.logs) {
      if (log.sessionId === undefined) continue;
      const session = sessionsById.get(log.sessionId);
      const climb = climbsById.get(log.climbId);
      if (!session || !climb || session.cragId !== climb.cragId) {
        throw new EditError('A climb or session has changed since.');
      }
    }
    return change({ put });
  };

/** Undoes an add: deletes the new lines and marks, and a climb or visit created only for them. */
export const undoAdd =
  ({ put }: Change): Command =>
  (journal) => {
    const logIds = new Set(put.logs.map((l) => l.id));
    const markIds = new Set(put.projectMarks.map((m) => m.id));
    const sessionIds = new Set(put.sessions.map((s) => s.id));
    const logs = journal.logs.filter((l) => logIds.has(l.id));
    const projectMarks = journal.projectMarks.filter((m) => markIds.has(m.id));
    const left = [
      ...journal.logs.filter((l) => !logIds.has(l.id)),
      ...journal.projectMarks.filter((m) => !markIds.has(m.id)),
    ];
    const used = new Set(left.map((line) => line.climbId));
    const addedClimbs = new Set(put.climbs.map((c) => c.id));
    const climbs = journal.climbs.filter((c) => addedClimbs.has(c.id) && !used.has(c.id));
    const sessions = journal.sessions.filter(
      (s) => sessionIds.has(s.id) && !journal.logs.some((l) => l.sessionId === s.id && !logIds.has(l.id)),
    );
    return change({ remove: rows({ sessions, climbs, logs, projectMarks }) });
  };
