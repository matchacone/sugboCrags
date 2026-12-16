import type { Journal } from '../../src/data/schema';
import { toJournal } from '../../src/lib/journal-convert';
import {
  climbFormErrors,
  fieldsFrom,
  formFromLine,
  newClimbForm,
  outingAnswer,
  typeDate,
  type ClimbForm,
} from '../../src/components/logbook/formState';
import {
  activityItems,
  climbList,
  filterOptions,
  NO_FILTER,
  summarizeClimbs,
  usableFilter,
  type LogFilter,
} from '../../src/components/logbook/journalView';
import { legacy, R } from './legacyFixtures';

const journal = toJournal(legacy);
const today = '2026-12-13';

const ids = (patch: Partial<LogFilter>, from: Journal = journal) =>
  activityItems(from, { ...NO_FILTER, ...patch }).flatMap((item) =>
    item.type === 'line' ? [item.line.id] : item.type === 'mark' ? [item.mark.id] : item.type === 'visit' ? [item.session.id] : [],
  );

describe('activity', () => {
  it('shows every historical record, unknown values included', () => {
    expect(ids({})).toHaveLength(journal.logs.length + journal.projectMarks.length + journal.sessions.length);
  });

  it('filters by what was recorded', () => {
    expect(ids({ show: 'visits' }).sort()).toEqual(journal.sessions.map((s) => s.id).sort());
    expect(ids({ show: 'sends' })).toEqual(expect.arrayContaining(['flash', 'pitch']));
    expect(ids({ show: 'sends' })).not.toContain('mark');
    for (const id of ids({ show: 'attempts' })) expect(journal.logs.find((l) => l.id === id)!.outcome).toBe('attempted');
    expect(ids({ show: 'projects' })).toEqual(expect.arrayContaining(['mark', 'boyz-mark', 'boyz-p1']));
    expect(ids({ show: 'projects' })).not.toContain('onsight');
  });

  it('uses full history for project status while filtering visible records by year', () => {
    const mark = journal.projectMarks.find((m) => m.id === 'mark')!;
    const sent: Journal = {
      ...journal,
      logs: [...journal.logs, {
        id: 'later', climbId: mark.climbId, dateIso: '2026-01-01', outcome: 'sent',
        createdAt: mark.createdAt, updatedAt: mark.updatedAt,
      }],
    };
    const completed: LogFilter = { ...NO_FILTER, show: 'projects', projectStatus: 'completed' };
    const active: LogFilter = { ...completed, projectStatus: 'active' };
    expect(ids({ ...completed, year: '2025', query: 'roof crux' }, sent)).toEqual(['mark']);
    expect(ids(completed, sent)).toContain('later');
    expect(ids(active, sent)).toEqual(expect.arrayContaining(['boyz-mark', 'boyz-p1', 'boyz-p2']));
    expect(ids(active, sent)).not.toContain('mark');
    expect(climbList(sent, { ...completed, year: '2025', query: 'roof crux' })).toMatchObject([{ routeId: R.chaltumay }]);
    expect(climbList(sent, active).map((c) => c.routeId)).toContain(R.wildBoyz);
    expect(climbList(sent, active).map((c) => c.routeId)).not.toContain(R.chaltumay);
    expect(ids(active, journal)).toContain('mark');
  });

  it('separates custom climbs from guidebook routes', () => {
    const route = new Set(journal.climbs.filter((c) => c.routeId).map((c) => c.id));
    const climbOf = (id: string) => [...journal.logs, ...journal.projectMarks].find((l) => l.id === id)!.climbId;
    expect(ids({ source: 'guidebook' }).every((id) => route.has(climbOf(id)))).toBe(true);
    const custom = ids({ source: 'custom' });
    expect(custom.length).toBeGreaterThan(0);
    expect(custom.some((id) => route.has(climbOf(id)))).toBe(false);
  });

  it('searches names, crags, grades and notes, every word', () => {
    expect(ids({ query: 'roof crux' })).toEqual(['mark']);
    expect(ids({ query: 'golden' }).sort()).toEqual(['onsight', 'pink']);
    expect(ids({ query: 'nothing like this' })).toEqual([]);
  });

  it('keeps a record whose route is unknown, under its route ID', () => {
    const [item] = activityItems(journal, { ...NO_FILTER, query: R.gone }).filter((i) => i.type === 'line');
    expect(item).toMatchObject({ climb: { name: R.gone, routeId: R.gone } });
  });

  it('groups by date, newest first, and filters by year and crag', () => {
    const dates = activityItems(journal, NO_FILTER).flatMap((i) => (i.type === 'date' ? [i.dateIso] : []));
    expect(dates).toEqual([...dates].sort().reverse());
    expect(ids({ year: '2024' })).toEqual(expect.arrayContaining(['pitch', 'lost']));
    expect(ids({ year: '2024' })).not.toContain('flash');
    expect(ids({ cragId: 'cantabaco' })).not.toContain('lost');
  });

  it('offers only the crags and years recorded, and drops a choice that has gone', () => {
    const options = filterOptions(journal);
    expect(options.years).toContain('2024');
    expect(options.crags.map((c) => c.id)).toContain('cantabaco');
    expect(usableFilter(journal, { ...NO_FILTER, cragId: 'gone', year: '1999', query: 'q' })).toEqual({ ...NO_FILTER, query: 'q' });
  });
});

describe('climbs', () => {
  it('applies year, whole-send and note filters to the same record', () => {
    const sent = (year: string, query: string) => climbList(journal, { ...NO_FILTER, show: 'sends', year, query });
    expect(sent('2024', 'kalipay')).toHaveLength(0); // Pitch only that year.
    expect(sent('2025', 'kalipay first go')).toHaveLength(1);
    expect(sent('2025', 'kalipay P1')).toHaveLength(0);
    expect(climbList(journal, { ...NO_FILTER, show: 'projects', query: 'roof crux' }).map((c) => c.routeId))
      .toEqual([R.chaltumay]);
  });

  it('has one row per climb, with its sends, unknown tries and projects', () => {
    const kalipay = summarizeClimbs(journal).get(`route:${R.kalipay}`)!;
    expect(kalipay).toMatchObject({ custom: false, sent: true, sendCount: 2, name: 'Kalipay' });
    expect(kalipay.tries.unknown).toBeGreaterThan(0);
    expect(climbList(journal, NO_FILTER)).toHaveLength(summarizeClimbs(journal).size);
    expect(climbList(journal, { ...NO_FILTER, show: 'sends' }).some((c) => c.routeId === R.wildBoyz)).toBe(false);
    expect(climbList(journal, { ...NO_FILTER, show: 'projects' }).map((c) => c.routeId)).toEqual(
      expect.arrayContaining([R.chaltumay, R.wildBoyz]),
    );
  });
});

describe('climb form', () => {
  const form = (patch: Partial<ClimbForm> = {}) =>
    newClimbForm(today, { target: { kind: 'route', routeId: R.goldenSplit }, outcome: 'sent', ...patch });
  const errors = (patch: Partial<ClimbForm>) => climbFormErrors(journal, form(patch), today);

  it('asks for a climb and an outcome', () => {
    expect(climbFormErrors(journal, newClimbForm(today), today)).toEqual({
      climb: 'Choose a climb.', outcome: 'Choose Sent or Attempted.',
    });
    expect(errors({})).toEqual({});
  });

  it('asks a custom climb for a name and crag', () => {
    expect(errors({ target: { kind: 'custom' } })).toMatchObject({ name: 'Name the climb.', crag: 'Choose a crag.' });
  });

  it.each(['', '2026-1', '2026-02-29', 'yesterday', '2026-12-14'])('rejects the date %p', (dateIso) => {
    expect(errors({ dateIso }).date).toBeTruthy();
  });

  it.each(['0', '-1', '1.5', 'two'])('rejects %p tries', (tries) => {
    expect(errors({ tries }).tries).toBeTruthy();
  });

  it('reads blank tries as unknown', () => {
    expect(fieldsFrom(form({ tries: '  ' })).tries).toBeUndefined();
    expect(fieldsFrom(form({ tries: '12' })).tries).toBe(12);
  });

  it('asks about a visit at the same crag and date, and forgets the answer for another day', () => {
    const visit = journal.sessions[0]!;
    const onDay = form({ target: { kind: 'custom' }, name: 'x', cragId: visit.cragId, dateIso: visit.dateIso });
    expect(climbFormErrors(journal, onDay, today).outing).toBeTruthy();
    expect(outingAnswer(journal, onDay)).toBeUndefined(); // nothing is preselected

    const answered = { ...onDay, outing: { for: `${visit.cragId}|${visit.dateIso}`, answer: visit.id } };
    expect(climbFormErrors(journal, answered, today).outing).toBeUndefined();
    expect(outingAnswer(journal, { ...answered, dateIso: '2026-01-01' })).toBeUndefined();
  });

  it('carries every stored value into an edit and back', () => {
    for (const log of journal.logs) {
      const fields = fieldsFrom(formFromLine(journal, log));
      for (const key of ['outcome', 'tries', 'sendStyle', 'pitchLabel', 'stars', 'perceivedGradeFr'] as const) {
        expect(fields[key]).toEqual(log[key]);
      }
      expect(fields.notes).toBe(log.notes ?? '');
    }
  });

  it('adds date hyphens while typing', () => {
    expect([typeDate('2026'), typeDate('202612'), typeDate('2026-12-09x')]).toEqual(['2026', '2026-12', '2026-12-09']);
  });
});
