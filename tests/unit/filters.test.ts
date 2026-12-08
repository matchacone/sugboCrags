import { ALL_ROUTES, CRAGS } from '../../src/data';
import { filterRoutes, sortByGrade } from '../../src/lib/filters';

const cragNameById = new Map(CRAGS.map((c) => [c.id, c.name]));

test('search by name is accent/case-insensitive', () => {
  expect(filterRoutes(ALL_ROUTES, { query: 'kalipay' }).map((r) => r.id)).toContain('cantabaco-area-2-kalipay');
});

test('search by crag name', () => {
  const res = filterRoutes(ALL_ROUTES, { query: 'danao' }, { cragNameById });
  expect(res.length).toBeGreaterThanOrEqual(102);
});

test('crag + band + multipitch', () => {
  const res = filterRoutes(ALL_ROUTES, { cragIds: ['cantabaco'], multiPitchOnly: true });
  expect(res.length).toBeGreaterThan(0);
  expect(res.every((r) => r.isMultiPitch && r.cragId === 'cantabaco')).toBe(true);
});

test('tick status', () => {
  const sent = new Set(['cantabaco-area-2-kalipay']);
  expect(filterRoutes(ALL_ROUTES, { tickStatus: 'sent' }, { sentRouteIds: sent })).toHaveLength(1);
});

test('sort puts Open projects last', () => {
  const sorted = sortByGrade(ALL_ROUTES);
  expect(sorted[sorted.length - 1]?.gradeSortIndex).toBeNull();
});
