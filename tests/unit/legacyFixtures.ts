/**
 * Version 2 data as the app can hold it today: every tick style, pitch ticks, project ticks,
 * repeated sends, an unresolvable route, visits, and climbs with and without a result.
 */
import type { BackupRecords, LogEntry, TickEntry, TickStyle } from '../../src/data/schema';
import { createLogEntry } from '../../src/lib/log-entries';

export const R = {
  kalipay: 'cantabaco-area-2-kalipay', // multi-pitch
  goldenSplit: 'cantabaco-area-2-golden-split',
  chaltumay: 'cantabaco-area-2-chaltumay',
  wildBoyz: 'cantabaco-area-2-wild-boyz', // multi-pitch, pitch ticks only
  gone: 'removed-crag-old-route',
};

export const tick = (
  id: string,
  routeId: string,
  style: TickStyle,
  dateIso: string,
  extra: Partial<TickEntry> = {},
): TickEntry => ({
  id,
  routeId,
  style,
  dateIso,
  createdAt: `${dateIso}T08:00:00.000Z`,
  updatedAt: `${dateIso}T08:00:00.000Z`,
  ...extra,
});

const entry = (id: string, input: Parameters<typeof createLogEntry>[0]): LogEntry => ({
  ...createLogEntry(input, new Date(`${input.dateIso}T09:00:00.000Z`)),
  id,
});

export const legacy: BackupRecords = {
  ticks: [
    tick('toprope', R.kalipay, 'toprope', '2025-01-10', { stars: 3, perceivedGradeFr: '6a', betaNotes: 'first go' }),
    tick('flash', R.kalipay, 'flash', '2025-03-05'),
    tick('pitch', R.kalipay, 'redpoint', '2024-12-01', { pitchLabel: 'P1' }),
    tick('onsight', R.goldenSplit, 'onsight', '2025-01-10'),
    tick('pink', R.goldenSplit, 'pinkpoint', '2025-04-01'),
    tick('mark', R.chaltumay, 'project', '2025-02-01', { betaNotes: 'crux at the roof' }),
    tick('boyz-p2', R.wildBoyz, 'redpoint', '2025-02-02', { pitchLabel: 'P2' }),
    tick('boyz-p1', R.wildBoyz, 'redpoint', '2025-02-03', { pitchLabel: 'P1' }),
    tick('boyz-mark', R.wildBoyz, 'project', '2025-02-04'),
    tick('lost', R.gone, 'redpoint', '2024-05-05'),
  ],
  entries: [
    entry('visit', { kind: 'visit', cragId: 'poog', dateIso: '2025-01-10', notes: 'rain' }),
    entry('sent', {
      kind: 'climb', cragId: 'poog', dateIso: '2025-05-01', routeName: 'Secret Line', gradeText: 'V3',
      discipline: 'bouldering', result: 'sent', notes: 'finally',
    }),
    entry('tried', { kind: 'climb', cragId: 'poog', dateIso: '2025-05-01', routeName: 'Secret Line', result: 'attempted' }),
    entry('unrecorded', { kind: 'climb', cragId: 'danao', dateIso: '2025-06-01' }),
  ],
};
