import { getRoute } from '../../src/data';
import { coreFieldsUnchanged, mergeEnrichment } from '../../src/lib/thecrag/merge';

test('fills only empty optional fields and never core fields', () => {
  const r = getRoute('cantabaco-area-2-kalipay')!;
  const { route, changed } = mergeEnrichment(r, {
    theCragRouteId: '123',
    description: 'From API',
    stars: 3,
  });
  expect(coreFieldsUnchanged(r, route)).toBe(true);
  expect(route.gradeFr).toBe(r.gradeFr);
  expect(changed).toContain('theCragRouteId');
  expect(route.sources).toContain('thecrag-api');
});

test('does not overwrite existing Danao sheet beta', () => {
  const r = getRoute('danao-lower-monkey-wall-all-that-glitters')!;
  const { route, changed } = mergeEnrichment(r, { theCragRouteId: '9', description: 'Other', firstAscent: 'Someone' });
  expect(route.description).toBe(r.description);
  expect(route.firstAscent).toBe(r.firstAscent);
  expect(changed).toEqual(['theCragRouteId']);
});
