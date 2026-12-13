import { ALL_ROUTES } from '../../src/data';
import type { Climb, ClimbLog, Journal, ProjectMark, Route, SendStyle, TickEntry, TickStyle } from '../../src/data/schema';
import { deriveRouteTicks, derivedPyramid } from '../../src/lib/journal';
import { toJournal } from '../../src/lib/journal-convert';
import { computeGradePyramid, computeProgress, projectRouteIds, sentRouteIds, SENT_STYLES } from '../../src/lib/ticks';
import { R, legacy, tick } from './legacyFixtures';

const byId = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const derive = (ticks: TickEntry[]) => deriveRouteTicks(toJournal({ ticks, entries: [] }));
const only = <T>(list: T[]): T => {
  expect(list).toHaveLength(1);
  return list[0]!;
};

describe('repeated sends', () => {
  const repeated = [
    tick('a', R.goldenSplit, 'redpoint', '2025-03-01'),
    tick('b', R.goldenSplit, 'redpoint', '2025-01-01'),
    tick('c', R.goldenSplit, 'redpoint', '2025-02-01'),
  ];

  it('count as one route everywhere', () => {
    const derived = derive(repeated);
    const send = only(derived.sends);
    expect(send.sendCount).toBe(3);
    expect(derived.sent.size).toBe(1);
    expect(derivedPyramid(derived.sends, byId)).toEqual([expect.objectContaining({ total: 1, redpoint: 1 })]);
    expect(computeProgress(ALL_ROUTES, derived.sent).sent).toBe(1);
  });

  it('show the first send and keep every one', () => {
    const send = only(derive(repeated).sends);
    expect([send.first.id, send.first.dateIso]).toEqual(['b', '2025-01-01']);
    expect(send.history.map((l) => l.id)).toEqual(['b', 'c', 'a']);
  });

  it('orders same-day sends by creation, then ID', () => {
    const sameDay = (id: string, hour: string) =>
      tick(id, R.goldenSplit, 'redpoint', '2025-01-01', { createdAt: `2025-01-01T${hour}:00:00.000Z` });
    expect(only(derive([sameDay('z', '07'), sameDay('a', '09')]).sends).first.id).toBe('z');
    expect(only(derive([sameDay('b', '07'), sameDay('a', '07')]).sends).first.id).toBe('a');
  });
});

describe('style', () => {
  it('shows the first style in the entry and the best one in the pyramid', () => {
    const derived = derive([
      tick('a', R.goldenSplit, 'toprope', '2025-01-01'),
      tick('b', R.goldenSplit, 'flash', '2025-02-01'),
    ]);
    const send = only(derived.sends);
    expect([send.first.dateIso, send.first.sendStyle, send.bestStyle]).toEqual(['2025-01-01', 'toprope', 'flash']);
    expect(derivedPyramid(derived.sends, byId)).toEqual([expect.objectContaining({ flash: 1, other: 0, total: 1 })]);
  });

  it.each(SENT_STYLES.slice(1).map((worse, i) => [SENT_STYLES[i]!, worse]))('ranks %s above %s', (better, worse) => {
    const styles = (first: SendStyle, second: SendStyle) =>
      only(derive([tick('a', R.goldenSplit, first, '2025-01-01'), tick('b', R.goldenSplit, second, '2025-02-01')]).sends)
        .bestStyle;
    expect(styles(better, worse)).toBe(better);
    expect(styles(worse, better)).toBe(better);
  });

  /** A matched custom climb is where a send without a style comes from. */
  const unstyled = (extra: ClimbLog[] = []): Journal => {
    const at = '2025-01-01T00:00:00.000Z';
    const climbs: Climb[] = [{ id: 'mine', routeId: R.goldenSplit, createdAt: at, updatedAt: at }];
    const line: ClimbLog = { id: 'a', climbId: 'mine', dateIso: '2025-01-01', outcome: 'sent', createdAt: at, updatedAt: at };
    return { sessions: [], climbs, logs: [line, ...extra], projectMarks: [] };
  };

  it('stays unknown when none was recorded, and still counts', () => {
    const derived = deriveRouteTicks(unstyled());
    const send = only(derived.sends);
    expect(send.first.sendStyle).toBeUndefined();
    expect(send.bestStyle).toBeUndefined();
    expect(derivedPyramid(derived.sends, byId)).toEqual([
      expect.objectContaining({ onsight: 0, flash: 0, redpoint: 0, other: 1, total: 1 }),
    ]);
  });

  it('ranks any recorded style above unknown, without filling in the first', () => {
    const at = '2025-02-01T00:00:00.000Z';
    const send = only(
      deriveRouteTicks(
        unstyled([
          { id: 'b', climbId: 'mine', dateIso: '2025-02-01', outcome: 'sent', sendStyle: 'toprope', createdAt: at, updatedAt: at },
        ]),
      ).sends,
    );
    expect([send.first.sendStyle, send.bestStyle]).toEqual([undefined, 'toprope']);
  });
});

describe('partial sends', () => {
  const pitches = [
    tick('p2', R.wildBoyz, 'redpoint', '2025-02-02', { pitchLabel: 'P2' }),
    tick('p1', R.wildBoyz, 'flash', '2025-02-03', { pitchLabel: 'P1' }),
    tick('p1-again', R.wildBoyz, 'redpoint', '2025-02-04', { pitchLabel: 'P1' }),
  ];

  it('are listed apart and count toward nothing', () => {
    const derived = derive(pitches);
    const partial = only(derived.partials);
    expect(partial).toMatchObject({ routeId: R.wildBoyz, pitchLabels: ['P1', 'P2'], lastSendIso: '2025-02-04' });
    expect(partial.history.map((l) => l.id)).toEqual(['p2', 'p1', 'p1-again']);
    expect(derived.sends).toEqual([]);
    expect(derived.sent.size).toBe(0);
    expect(derivedPyramid(derived.sends, byId)).toEqual([]);
    expect(computeProgress(ALL_ROUTES, derived.sent).sent).toBe(0);
  });

  it('never add up to a whole-route send, even with every pitch', () => {
    const route = byId.get(R.wildBoyz)!;
    const every = route.pitches!.map((p, i) =>
      tick(`x${i}`, R.wildBoyz, 'redpoint', '2025-02-02', { pitchLabel: p.pitchLabel }),
    );
    const derived = derive(every);
    expect(derived.sent.size).toBe(0);
    expect(only(derived.partials).pitchLabels).toEqual(route.pitches!.map((p) => p.pitchLabel));
  });

  it('leave the group once the whole route is sent, and stay in its history', () => {
    const derived = derive([...pitches, tick('whole', R.wildBoyz, 'redpoint', '2025-03-01')]);
    expect(derived.partials).toEqual([]);
    const send = only(derived.sends);
    expect([send.first.id, send.sendCount]).toEqual(['whole', 1]);
    expect(send.history.map((l) => l.id)).toEqual(['p2', 'p1', 'p1-again', 'whole']);
  });

  it('do not give the route their better style', () => {
    const derived = derive([
      tick('p', R.wildBoyz, 'onsight', '2025-01-01', { pitchLabel: 'P1' }),
      tick('w', R.wildBoyz, 'toprope', '2025-03-01'),
    ]);
    expect([only(derived.sends).first.id, only(derived.sends).bestStyle]).toEqual(['w', 'toprope']);
  });

  it('treats a blank pitch label as the whole route', () => {
    expect(derive([tick('a', R.goldenSplit, 'redpoint', '2025-01-01', { pitchLabel: ' ' })]).sent.size).toBe(1);
  });
});

describe('projects', () => {
  it('are only what the user marked', () => {
    const journal = toJournal(legacy);
    journal.projectMarks = [];
    expect(deriveRouteTicks(journal).projects.size).toBe(0);
  });

  it('are completed by a whole-route send, keeping the mark and the history', () => {
    const journal = toJournal({
      ticks: [tick('m', R.goldenSplit, 'project', '2025-01-01'), tick('s', R.goldenSplit, 'redpoint', '2025-02-01')],
      entries: [],
    });
    const before: ProjectMark[] = [...journal.projectMarks];
    const derived = deriveRouteTicks(journal);
    expect(derived.projects.size).toBe(0);
    expect(derived.sent.has(R.goldenSplit)).toBe(true);
    expect(journal.projectMarks).toEqual(before);
  });

  it('stay open after a pitch send', () => {
    const derived = deriveRouteTicks(toJournal(legacy));
    expect([...derived.projects].sort()).toEqual([R.chaltumay, R.wildBoyz].sort());
  });
});

it('leaves custom climbs and visits out until a climb is matched', () => {
  const journal = toJournal({ ticks: [], entries: legacy.entries });
  expect(deriveRouteTicks(journal).sends).toEqual([]);

  journal.climbs.find((c) => c.id === 'sent')!.routeId = R.goldenSplit;
  const send = only(deriveRouteTicks(journal).sends);
  expect([send.routeId, send.first.id]).toEqual([R.goldenSplit, 'entry:sent']);
});

it('shows two climbs of one route as one route', () => {
  const journal = toJournal({ ticks: [tick('t', R.goldenSplit, 'redpoint', '2025-09-01')], entries: legacy.entries });
  journal.climbs.find((c) => c.id === 'sent')!.routeId = R.goldenSplit;
  const send = only(deriveRouteTicks(journal).sends);
  expect([send.first.id, send.sendCount]).toEqual(['entry:sent', 2]);
});

it('takes a line’s date from its session, and refuses a broken reference', () => {
  const journal = toJournal({ ticks: [tick('a', R.goldenSplit, 'redpoint', '2025-01-01')], entries: legacy.entries });
  journal.logs[0] = { ...journal.logs[0]!, dateIso: undefined, sessionId: 'visit' };
  expect(only(deriveRouteTicks(journal).sends).first.dateIso).toBe('2025-01-10');

  journal.sessions = [];
  expect(() => deriveRouteTicks(journal)).toThrow('missing climb or date');
});

/**
 * The derived statistics against today's tick functions. They differ in one approved way: a pitch
 * send no longer makes a route sent.
 */
describe('compared with today', () => {
  function randomTicks(seed: number): TickEntry[] {
    let n = seed;
    const next = (max: number) => (n = (n * 48271) % 2147483647) % max;
    const pool: Route[] = [...ALL_ROUTES.filter((r) => r.isMultiPitch), ...ALL_ROUTES.slice(0, 20)];
    const styles: TickStyle[] = [...SENT_STYLES, 'project'];
    return Array.from({ length: 60 }, (_, i) => {
      const route = pool[next(pool.length)]!;
      const pitch = route.pitches?.length && next(2) ? route.pitches[next(route.pitches.length)]!.pitchLabel : undefined;
      return tick(`t${i}`, route.id, styles[next(styles.length)]!, `2025-0${1 + next(9)}-1${next(10)}`,
        pitch ? { pitchLabel: pitch } : {});
    });
  }

  const cases: [string, TickEntry[]][] = [
    ['fixtures', legacy.ticks],
    ...[1, 7, 42, 99, 2026].map((s): [string, TickEntry[]] => [`seed ${s}`, randomTicks(s)]),
  ];

  it.each(cases)(
    'matches for %s',
    (_, list) => {
      const derived = derive(list);
      const whole = list.filter((t) => !t.pitchLabel?.trim());
      expect(derived.sent).toEqual(sentRouteIds(whole));
      expect(derivedPyramid(derived.sends, byId)).toEqual(computeGradePyramid(list, byId));

      // The only routes to lose "sent" are those with pitch sends alone.
      const lost = [...sentRouteIds(list)].filter((id) => !derived.sent.has(id)).sort();
      expect(derived.partials.map((p) => p.routeId).sort()).toEqual(lost);

      // Projects: today's, plus marked routes that only a pitch send had closed.
      const marked = new Set(list.filter((t) => t.style === 'project').map((t) => t.routeId));
      const reopened = lost.filter((id) => marked.has(id));
      expect([...derived.projects].sort()).toEqual([...projectRouteIds(list), ...reopened].sort());
    },
  );
});
