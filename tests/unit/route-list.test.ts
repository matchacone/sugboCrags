import { ALL_ROUTES } from '../../src/data';
import { filterRoutes, ROUTES_BY_GRADE, type RouteFilter } from '../../src/lib/filters';
import {
  findListedRoutes,
  getListedRoute,
  gradeHeading,
  gradeRank,
  LISTED_CRAGS,
  LISTED_ROUTES,
  personalClimbFrom,
  referenceGrade,
  withHeadings,
} from '../../src/lib/route-list';

const find = (f: RouteFilter, ctx = {}) => findListedRoutes(f, ctx).items;
const guides = (f: RouteFilter, ctx = {}) => find(f, ctx).filter((r) => r.guide).map((r) => r.id).sort();
const theCragIds = (f: RouteFilter) => find(f).filter((r) => r.reference);

describe('the nationwide route list', () => {
  it('joins every guidebook and reference route once, across 12 crags', () => {
    expect(LISTED_ROUTES).toHaveLength(572);
    expect(new Set(LISTED_ROUTES.map((r) => r.id)).size).toBe(572);
    expect(LISTED_CRAGS).toHaveLength(12);
    expect(LISTED_ROUTES.every((r) => !!r.guide !== !!r.reference && r.cragName)).toBe(true);
  });

  it('runs easiest first with ungraded routes last, whatever the crag', () => {
    const ranks = LISTED_ROUTES.map((r) => r.rank ?? Infinity);
    expect(ranks).toEqual([...ranks].sort((a, b) => (a === b ? 0 : a - b)));
    expect(ranks[ranks.length - 1]).toBe(Infinity);
    const at6a = LISTED_ROUTES.filter((r) => gradeHeading(r.rank) === '6a');
    expect(new Set(at6a.map((r) => r.cragId)).size).toBeGreaterThan(5);
  });

  it('leaves the guidebook list used by ticks and pickers alone', () => {
    expect(ROUTES_BY_GRADE).toHaveLength(ALL_ROUTES.length);
    expect(ROUTES_BY_GRADE.some((r) => r.id.startsWith('thecrag-'))).toBe(false);
  });

  it('files unlisted grades beside the nearest chart grade', () => {
    expect(gradeHeading(gradeRank('7c/c+'))).toBe('7c');
    expect(gradeHeading(gradeRank('5c+'))).toBe('5c');
    expect(gradeHeading(gradeRank('5+'))).toBe('5c');
    expect(gradeHeading(gradeRank('4c'))).toBe('4+');
    expect(gradeRank('6c+/7a')!).toBeLessThan(gradeRank('7a')!);
    expect(gradeRank('Open')).toBeNull();
    expect(gradeRank(undefined)).toBeNull();
  });
});

describe('search and filters', () => {
  it('finds a route by name, wall, crag and province', () => {
    expect(find({ query: 'white streak' })[0]?.id).toBe('thecrag-824131530');
    expect(theCragIds({ query: 'uling wall' })).toHaveLength(28);
    expect(theCragIds({ query: 'kiokong' })).toHaveLength(71);
    expect(theCragIds({ query: 'bukidnon' })).toHaveLength(71);
    expect(find({ query: 'dingle 7c' }).every((r) => r.cragId === 'dingle')).toBe(true);
  });

  it.each<[string, RouteFilter]>([
    ['bands', { bands: ['advanced'] }],
    ['draws', { maxDraws: 10 }],
    ['multi-pitch', { multiPitchOnly: true }],
    ['projects', { openProjectsOnly: true }],
    ['stars', { minStars: 4 }],
    ['rope', { ropeWarningOnly: true }],
    ['crag', { cragIds: ['danao'] }],
  ])('gives the same guidebook routes as before for %s', (_, f) => {
    expect(guides(f)).toEqual(filterRoutes(ALL_ROUTES, f).map((r) => r.id).sort());
  });

  it('filters reference routes on what their source states', () => {
    const steep = theCragIds({ bands: ['elite'] });
    expect(steep.length).toBeGreaterThan(0);
    expect(steep.every((r) => /^8/.test(r.reference!.gradeFr ?? ''))).toBe(true);
    expect(theCragIds({ maxDraws: 8 }).every((r) => r.reference!.bolts! <= 8)).toBe(true);
    expect(theCragIds({ openProjectsOnly: true }).every((r) => r.reference!.project)).toBe(true);
    expect(theCragIds({ multiPitchOnly: true }).map((r) => r.reference!.pitchCount)).toEqual([2]);
  });

  it('leaves reference routes out of stars, rope warnings and ticks', () => {
    expect(theCragIds({ minStars: 3 })).toHaveLength(0);
    expect(theCragIds({ ropeWarningOnly: true })).toHaveLength(0);
    expect(theCragIds({ tickStatus: 'unsent' })).toHaveLength(0);
  });
});

describe('headings', () => {
  const titles = (f: RouteFilter, system: 'FR' | 'YDS' = 'FR') =>
    withHeadings(find(f), f, system).flatMap((i) => (i.type === 'heading' ? [i.title] : []));

  it('uses grades when browsing, walls in order for one crag, and none for a search', () => {
    expect(titles({}).slice(-1)).toEqual(['No exact grade']);
    expect(titles({ bands: ['advanced'] })).toEqual(['7a', '7a+', '7b', '7b+', '7c', '7c+']);
    expect(titles({ bands: ['advanced'] }, 'YDS')[0]).toBe('5.11d');
    expect(titles({ cragIds: ['dingle'] })).toEqual(['Left Side', 'Right Side']);
    expect(titles({ cragIds: ['tubungan-iloilo'] })).toEqual(['All routes']);
    expect(titles({ query: 'dingle' })).toEqual([]);
  });

  it.each(['FR', 'YDS', 'UIAA', 'AUS'] as const)('never repeats a heading or contradicts a row in %s', (system) => {
    const items = withHeadings(find({}), {}, system);
    const all = items.flatMap((i) => (i.type === 'heading' ? [i.title] : []));
    expect(new Set(all).size).toBe(all.length);
    let heading = '';
    for (const item of items) {
      if (item.type === 'heading') heading = item.title;
      else if (item.route.reference && all.includes(referenceGrade(item.route.reference, system))) {
        expect([item.id, heading]).toEqual([item.id, referenceGrade(item.route.reference, system)]);
      }
    }
  });

  it.each(['FR', 'YDS', 'UIAA', 'AUS'] as const)('keeps every route under exactly one heading in %s', (system) => {
    const items = withHeadings(find({}), {}, system);
    expect(items.filter((i) => i.type === 'route')).toHaveLength(572);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(items.reduce((n, i) => n + (i.type === 'heading' ? i.count : 0), 0)).toBe(572);
  });
});

describe('logging a reference route', () => {
  it('fills in text only', () => {
    expect(personalClimbFrom('thecrag-824131530')).toEqual({ cragId: 'wawa-montalban', name: 'White Streak', gradeText: '7c' });
    expect(personalClimbFrom(ALL_ROUTES[0]!.id)).toBeUndefined();
    expect(personalClimbFrom('thecrag-0')).toBeUndefined();
  });

  it('gives every reference route at a crag its own name', () => {
    const names = LISTED_ROUTES.filter((r) => r.reference).map((r) => {
      const p = personalClimbFrom(r.id)!;
      return `${p.cragId}/${p.name}`;
    });
    expect(new Set(names).size).toBe(322);
    const five = LISTED_ROUTES.filter((r) => r.cragId === 'kiokong' && r.name === 'Route 5' && r.wallName === 'Bluewater')[0]!;
    expect(personalClimbFrom(five.id)?.name).toBe('Route 5 (Bluewater)');
    expect(getListedRoute(five.id)).toBe(five);
  });
});
