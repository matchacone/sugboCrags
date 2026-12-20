import { validateAll } from '../../src/data/validate';
import { ALL_ROUTES, getRoute, projectToPhMap } from '../../src/data';

test('all bundled data is valid', () => {
  const { errors, stats } = validateAll();
  expect(errors).toEqual([]);
  expect(stats.routes).toBe(250);
  expect(stats.pitches).toBe(279);
});

test('Kalipay is the 3-pitch line in Cantabaco Area 2', () => {
  const r = getRoute('cantabaco-area-2-kalipay');
  expect(r?.topoNumber).toBe(4);
  expect(r?.pitches?.map((p) => p.gradeFr)).toEqual(['5a', '5c', '6c+', '6b+']);
});

test('every Danao route whose beta requires a rope length carries a rope warning', () => {
  const required = ALL_ROUTES.filter((r) => r.cragId === 'danao' && /\b\d{2}\s?m rope required/i.test(r.description ?? ''));
  expect(required.length).toBeGreaterThan(0);
  for (const route of required) expect(route.ropeWarning).toBeTruthy();
});

test('route ids are unique', () => {
  expect(new Set(ALL_ROUTES.map((r) => r.id)).size).toBe(ALL_ROUTES.length);
});

test('Cebu projects inside the Philippines map box', () => {
  const { x, y } = projectToPhMap(10.31, 123.73);
  expect(x).toBeGreaterThan(0);
  expect(x).toBeLessThan(1000);
  expect(y).toBeGreaterThan(0);
  expect(y).toBeLessThan(1400);
});
