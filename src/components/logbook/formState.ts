/** Values and checks of the climb form. No React here. */
import type { ActivityVisibility, ClimbingDiscipline, ClimbLog, Journal, LogResult, SendStyle, Session } from '../../data/schema';
import { isRealDate } from '../../lib/dates';
import { bundledRoute } from '../../lib/journal-convert';
import type { ClimbChoice, LineFields } from '../../lib/journal-edit';

/** Which climb is being logged. A new custom climb's details are the form's own fields. */
export type Target = { kind: 'route'; routeId: string } | { kind: 'climb'; climbId: string } | { kind: 'custom' };

export interface ClimbForm {
  target?: Target;
  /** A custom climb. */
  name: string;
  gradeText: string;
  discipline?: ClimbingDiscipline;
  cragId: string;
  dateIso: string;
  outcome?: LogResult;
  /** Digits as typed; empty is unknown. */
  tries: string;
  sendStyle?: SendStyle;
  pitchLabel?: string;
  stars?: 1 | 2 | 3 | 4 | 5;
  perceivedGradeFr?: string;
  notes: string;
  visibility?: ActivityVisibility;
  project: boolean;
  /** The answer to "Same outing?": a session's ID, `new` or `separate`, for one crag and date. */
  outing?: { for: string; answer: string };
  /** Editing only: undefined is unchanged, null is no session. */
  sessionId?: string | null;
}

export const newClimbForm = (today: string, patch: Partial<ClimbForm> = {}): ClimbForm => ({
  name: '',
  gradeText: '',
  cragId: '',
  dateIso: today,
  tries: '',
  notes: '',
  project: false,
  ...patch,
});

/** A stored line, ready to edit. Every stored value is carried so saving cannot drop one. */
export function formFromLine(journal: Journal, log: ClimbLog): ClimbForm {
  const climb = journal.climbs.find((c) => c.id === log.climbId)!;
  const session = journal.sessions.find((s) => s.id === log.sessionId);
  return {
    target: { kind: 'climb', climbId: climb.id },
    name: climb.name ?? '',
    gradeText: climb.gradeText ?? '',
    discipline: climb.discipline,
    cragId: climb.cragId ?? '',
    dateIso: session?.dateIso ?? log.dateIso ?? '',
    outcome: log.outcome,
    tries: log.tries === undefined ? '' : String(log.tries),
    sendStyle: log.sendStyle,
    pitchLabel: log.pitchLabel,
    stars: log.stars,
    perceivedGradeFr: log.perceivedGradeFr,
    notes: log.notes ?? '',
    visibility: log.visibility,
    project: false,
  };
}

export const isOneTry = (style: SendStyle | undefined) => style === 'onsight' || style === 'flash';

export const fieldsFrom = (f: ClimbForm): LineFields => ({
  dateIso: f.dateIso,
  outcome: f.outcome,
  tries: f.tries.trim() === '' ? undefined : Number(f.tries),
  sendStyle: f.outcome === 'sent' ? f.sendStyle : undefined,
  pitchLabel: f.pitchLabel,
  stars: f.stars,
  perceivedGradeFr: f.perceivedGradeFr,
  notes: f.notes,
  visibility: f.visibility,
});

export function choiceFrom(f: ClimbForm): ClimbChoice | undefined {
  if (!f.target || f.target.kind !== 'custom') return f.target;
  const { cragId, name, gradeText, discipline } = f;
  return { kind: 'custom', cragId, name, gradeText, discipline };
}

/** The crag and day a form was filled in against: moving the session changes this. */
const sessionContext = (s: Session | undefined) => (s ? `${s.id}@${s.cragId}@${s.dateIso}` : '');

/**
 * Where a climb form keeps its unsaved input. A line's key changes when the line or its session's
 * crag or day does, so a draft made before is never restored over it.
 */
export function climbDraftKey(
  journal: Journal,
  { log, routeId, session, climbId, personal }: {
    log?: ClimbLog;
    routeId?: string;
    session?: Session;
    climbId?: string;
    personal?: { cragId: string; name: string };
  },
): string {
  if (log) {
    const own = journal.sessions.find((s) => s.id === log.sessionId);
    return `line:${log.id}:${log.updatedAt}:${sessionContext(own)}`;
  }
  if (routeId) return `route:${routeId}`;
  if (personal) return `personal:${personal.cragId}:${personal.name}`;
  return session ? `session:${sessionContext(session)}` : `new:${climbId ?? ''}`;
}

/** Whether a session or climb picked in a draft still fits what is stored. */
export function draftStillFits(journal: Journal, draft: ClimbForm): boolean {
  const { target } = draft;
  if (target?.kind === 'climb' && !journal.climbs.some((c) => c.id === target.climbId)) {
    return false;
  }
  if (typeof draft.sessionId !== 'string') return true;
  const session = journal.sessions.find((s) => s.id === draft.sessionId);
  return !!session && session.dateIso === draft.dateIso && session.cragId === targetCrag(journal, draft);
}

/** The crag of the climb being logged, which decides which visits it may join. */
export function targetCrag(journal: Journal, f: ClimbForm): string | undefined {
  const { target } = f;
  if (!target) return undefined;
  if (target.kind === 'custom') return f.cragId || undefined;
  if (target.kind === 'climb') {
    const climb = journal.climbs.find((c) => c.id === target.climbId);
    return climb && !climb.routeId ? (f.cragId || climb.cragId) : climb?.cragId;
  }
  return (
    journal.climbs.find((c) => c.routeId === target.routeId)?.cragId ?? bundledRoute(target.routeId)?.cragId
  );
}

/** Visits at the same crag on the same day: the user is asked, never attached. */
export function outingCandidates(journal: Journal, f: ClimbForm): { key: string; sessions: Session[] } {
  const cragId = targetCrag(journal, f);
  return {
    key: `${cragId}|${f.dateIso}`,
    sessions: cragId ? journal.sessions.filter((s) => s.cragId === cragId && s.dateIso === f.dateIso) : [],
  };
}

/** The answer given for the visits now on offer; an answer given for others does not count. */
export function outingAnswer(journal: Journal, f: ClimbForm): string | undefined {
  const { key, sessions } = outingCandidates(journal, f);
  const answer = f.outing?.for === key ? f.outing.answer : undefined;
  const offered = sessions.length > 0 && (answer === 'separate' || answer === 'new');
  return offered || sessions.some((s) => s.id === answer) ? answer : undefined;
}

export interface ClimbFormErrors {
  climb?: string;
  crag?: string;
  name?: string;
  date?: string;
  outcome?: string;
  tries?: string;
  outing?: string;
}

export function climbFormErrors(
  journal: Journal,
  f: ClimbForm,
  today: string,
  /** The line being edited, if any. */
  editing?: { dateIso: string; outcome?: LogResult; name?: string },
  intoSession = false,
): ClimbFormErrors {
  const errors: ClimbFormErrors = {};
  if (!f.target) errors.climb = 'Choose a climb.';
  if (f.target?.kind === 'custom') {
    if (!f.name.trim()) errors.name = 'Name the climb.';
    if (!f.cragId) errors.crag = 'Choose a crag.';
  }
  if (editing?.name && !f.name.trim()) errors.name = 'Name the climb.';
  // An imported future date may stay as it is.
  if (!isRealDate(f.dateIso)) errors.date = 'Enter a real date as YYYY-MM-DD.';
  else if (f.dateIso > today && f.dateIso !== editing?.dateIso) errors.date = 'The date cannot be in the future.';
  // Only a converted climb without a result may keep having none.
  if (!f.outcome && !(editing && editing.outcome === undefined)) errors.outcome = 'Choose Sent or Attempted.';
  const oneTry = f.outcome === 'sent' && isOneTry(f.sendStyle);
  const trimmedTries = f.tries.trim();
  if (!oneTry && trimmedTries && (!/^[1-9]\d*$/.test(trimmedTries) || !Number.isSafeInteger(Number(trimmedTries)))) {
    errors.tries = 'Enter 1 or more, or leave blank.';
  }
  // A line added from a session's own screen is not asked.
  if (!editing && !intoSession && outingCandidates(journal, f).sessions.length && !outingAnswer(journal, f)) {
    errors.outing = 'Answer this before saving.';
  }
  return errors;
}

// Unsaved input, kept in memory: an Android sheet can be swiped away without asking.
const drafts = new Map<string, unknown>();
export const getDraft = <T>(key: string): T | undefined => drafts.get(key) as T | undefined;
export const setDraft = (key: string, form: unknown): void => {
  drafts.set(key, form);
};
export const clearDraft = (key: string): void => {
  drafts.delete(key);
};

/** Adds the hyphens while digits are typed: number pads have no "-" key. */
export function typeDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('-');
}
