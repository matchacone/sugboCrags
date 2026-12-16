import { ALL_ROUTES, CRAG_DIRECTORY, GYMS, PHILIPPINES } from '../../src/data';
import { filterRoutes, findRoutes, routeSearch } from '../../src/lib/filters';
import { PLACES, searchCrags, searchPlaces } from '../../src/lib/places';
import { createSearch, gradeText, matchesText, normalizeText, withinSlips } from '../../src/lib/search';

const ids = (query: string) => filterRoutes(ALL_ROUTES, { query }).map((r) => r.id);

describe('normalizeText', () => {
  it.each([
    ['Piñatubo’s  Wall', 'pinatubos wall'],
    ['6a+ / 5.10c', '6a+ 5.10c'],
    ['Wawa (Montalban)', 'wawa montalban'],
    ['Mt. Palay', 'mt palay'],
    ['...', ''],
  ])('%s -> %s', (from, to) => expect(normalizeText(from)).toBe(to));
});

describe('matchesText', () => {
  it('needs every word, in any order, ignoring accents', () => {
    expect(matchesText('crag pina', 'Piña', 'Some Crag')).toBe(true);
    expect(matchesText('pina gym', 'Piña', 'Some Crag')).toBe(false);
    expect(matchesText('   ', 'anything')).toBe(true);
  });
});

describe('route search', () => {
  it('takes words in any order', () => {
    const found = filterRoutes(ALL_ROUTES, { query: '6a cantabaco' });
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((r) => r.cragId === 'cantabaco' && r.gradeFr.startsWith('6a'))).toBe(true);
    expect(ids('cantabaco 6a').sort()).toEqual(ids('6a cantabaco').sort());
  });

  it('finds a grade in any system', () => {
    const routes = ['6a', '6a+', '7a'].map((gradeFr, i) => ({ id: String(i), gradeFr }));
    const search = createSearch(routes, (r) => ({ names: ['Route'], gradeFr: r.gradeFr }));
    const grades = (q: string) => search(q).items.map((r) => r.gradeFr);
    expect(grades('6a')).toEqual(['6a', '6a+']);
    expect(grades('6a+')).toEqual(['6a+']);
    expect(grades('5.10b')).toEqual(['6a']);
    expect(grades('5.10')).toEqual(['6a', '6a+']);
    expect(grades('VI+')).toEqual(['6a']);
    expect(grades('23')).toEqual(['7a']);
    expect(gradeText('6a')).toBe('6a 5.10b VI+ 18');
  });

  it('puts an exact name first and keeps list order for equal matches', () => {
    const search = createSearch(['Blue Wall', 'Big Blue', 'Blue', 'Old Blue'], (n) => ({ names: [n] }));
    expect(search('blue').items).toEqual(['Blue', 'Blue Wall', 'Big Blue', 'Old Blue']);
  });

  it('offers similar names only when nothing matches', () => {
    const search = routeSearch(ALL_ROUTES);
    expect(search('kalipay').similar).toBe(false);
    const slip = search('kalpiay');
    expect(slip.similar).toBe(true);
    expect(slip.items.map((r) => r.name)).toContain('Kalipay');
    expect(search('zzzzzzzz')).toEqual({ items: [], similar: false });
  });

  it('never guesses at a grade', () => expect(routeSearch(ALL_ROUTES)('9c')).toEqual({ items: [], similar: false }));

  it('applies the other filters to the matches', () => {
    const { items } = findRoutes(ALL_ROUTES, { query: 'cantabaco', multiPitchOnly: true });
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((r) => r.cragId === 'cantabaco' && r.isMultiPitch)).toBe(true);
  });

  it('returns every route for an empty query', () => expect(filterRoutes(ALL_ROUTES, {})).toHaveLength(ALL_ROUTES.length));
});

describe('withinSlips', () => {
  it.each([
    ['kalpiay', 'kalipay', 1, true],
    ['wawa', 'wawa', 0, true],
    ['abcd', 'abxy', 1, false],
  ])('%s / %s within %i: %s', (a, b, max, want) => expect(withinSlips(a, b, max)).toBe(want));
});

describe('place search', () => {
  it('covers every catalogued crag and gym', () => {
    expect(PLACES).toHaveLength(CRAG_DIRECTORY.length + GYMS.gyms.length + PHILIPPINES.gyms.length);
    for (const p of PLACES) expect(searchPlaces(p.name).items).toContain(p);
  });

  it('matches singular and plural categories across the directory', () => {
    for (const kind of ['gym', 'crag']) {
      const expected = PLACES.filter((p) => p.kind === kind);
      for (const query of [kind, kind + 's', 'climbing ' + kind + 's']) {
        const result = searchPlaces(query);
        expect(result.similar).toBe(false);
        expect(new Set(result.items)).toEqual(new Set(expected));
      }
    }
    const gyms = PLACES.filter((p) => p.gym?.disciplines.includes('bouldering'));
    expect(new Set(searchPlaces('bouldering gyms').items)).toEqual(new Set(gyms));
  });

  it('indexes disciplines for detailed Cebu crags', () => {
    const found = (q: string) => searchPlaces(q).items.map((p) => p.id);
    expect(found('sport crags Cebu')).toEqual(expect.arrayContaining(['cantabaco', 'danao', 'mansorela', 'poog']));
    const multi = found('multipitch crags Cebu');
    expect(multi).toEqual(expect.arrayContaining(['cantabaco', 'danao', 'mansorela']));
    expect(multi).not.toContain('poog');
  });

  it('keeps discipline and category constraints when suggesting a misspelled city', () => {
    const expected = searchPlaces('bouldering gyms davao').items;
    expect(expected.map((p) => p.id)).toContain('boulder24-davao');
    expect(searchPlaces('bouldering gyms davqo')).toEqual({ items: expected, similar: true });
    expect(searchPlaces('lead gyms davqo').items).toHaveLength(0);
  });

  it('finds crags by province, region and other names', () => {
    const found = (q: string) => searchCrags(q).items.map((c) => c.id);
    expect(found('rizal')).toContain('wawa-montalban');
    expect(found('calabarzon')).toContain('wawa-montalban');
    expect(found('monkey wall')).toContain('wawa-montalban');
  });

  it('says why a place is not on the map', () => {
    for (const c of CRAG_DIRECTORY) {
      const place = PLACES.find((p) => p.kind === 'crag' && p.id === c.id);
      expect(!!place?.caveat).toBe(c.status !== 'active');
    }
  });
});
