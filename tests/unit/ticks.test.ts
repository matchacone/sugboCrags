import { ALL_ROUTES } from '../../src/data';
import type { TickEntry } from '../../src/data/schema';
import { buildExport, computeGradePyramid, computeProgress, parseBackup, projectRouteIds, sentRouteIds, ticksToImport, BackupFormatError } from '../../src/lib/ticks';

const byId = new Map(ALL_ROUTES.map((r) => [r.id, r]));
const t = (id: string, routeId: string, style: TickEntry['style'], pitchLabel?: string): TickEntry => ({
  id, routeId, style, pitchLabel, dateIso: '2026-12-09', createdAt: 'x', updatedAt: 'x',
});
const ticks = [
  t('1', 'cantabaco-area-2-kalipay', 'redpoint'),
  t('2', 'cantabaco-area-2-kalipay', 'flash'),
  t('3', 'cantabaco-area-2-golden-split', 'onsight'),
  t('4', 'cantabaco-area-2-chaltumay', 'project'),
  t('5', 'cantabaco-area-2-wild-boyz', 'redpoint', 'P2'),
];

test('sent vs project', () => {
  expect(sentRouteIds(ticks).has('cantabaco-area-2-kalipay')).toBe(true);
  expect(projectRouteIds(ticks)).toEqual(new Set(['cantabaco-area-2-chaltumay']));
});

test('pyramid uses best style per route and skips pitch ticks', () => {
  const p = computeGradePyramid(ticks, byId);
  expect(p.map((r) => r.gradeFr)).toEqual(['6c+', '5a']);
  expect(p[0]).toMatchObject({ flash: 1, redpoint: 0, total: 1 });
});

test('progress', () => {
  const area2 = ALL_ROUTES.filter((r) => r.sectorId === 'cantabaco-area-2');
  expect(computeProgress(area2, sentRouteIds(ticks))).toEqual({ sent: 3, total: 11 });
});

test('backup round trip and merge', () => {
  const json = JSON.stringify(buildExport(ticks, 'FR'));
  const parsed = parseBackup(json);
  expect(parsed.ticks).toHaveLength(5);
  expect(ticksToImport(ticks.slice(0, 2), parsed.ticks).map((x) => x.id)).toEqual(['3', '4', '5']);
  expect(() => parseBackup('{"app":"Other"}')).toThrow(BackupFormatError);
  expect(() => parseBackup('nope')).toThrow(BackupFormatError);
});

test('sector progress', () => {
  const { computeSectorProgress } = require('../../src/lib/ticks') as typeof import('../../src/lib/ticks');
  const area2 = ALL_ROUTES.filter((r) => r.sectorId.startsWith('cantabaco-area-'));
  const m = computeSectorProgress(area2, ticks);
  expect(m.get('cantabaco-area-2')).toEqual({ sent: 3, total: 11 });
  expect(m.get('cantabaco-area-5')?.sent).toBe(0);
});
