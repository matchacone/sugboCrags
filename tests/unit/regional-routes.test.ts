import { ALL_ROUTES, CRAGS, getRegionalRoutes, PHILIPPINES, REGIONAL_ROUTES } from '../../src/data';
import type { RegionalRoutesFile } from '../../src/data/schema';
import { checkRegionalRoutes } from '../../src/data/validate';
import {
  countRegionalRoutes,
  frenchRank,
  convertFrench,
  regionalGradeLabel,
  regionalGradeRange,
  regionalRouteSpecs,
} from '../../src/lib/regional-routes';

const overviewIds = new Set(PHILIPPINES.crags.map((c) => c.id));
const base = { theCragId: '1', name: 'A' };

describe('regional-routes.json', () => {
  it('holds 322 routes across the 8 listed crags', () => {
    expect(Object.fromEntries(REGIONAL_ROUTES.crags.map((c) => [c.cragId, countRegionalRoutes(c)]))).toEqual({
      'wawa-montalban': 75,
      atimonan: 25,
      'mataas-crag': 52,
      dingle: 25,
      igbaras: 44,
      'tubungan-iloilo': 10,
      kiokong: 71,
      'gspot-laguindingan': 20,
    });
  });

  it('stays apart from Cebu crags and guidebook routes', () => {
    for (const c of CRAGS) expect(getRegionalRoutes(c.id)).toBeUndefined();
    expect(ALL_ROUTES).toHaveLength(250);
  });

  it('passes validation, which catches bad records', () => {
    expect(checkRegionalRoutes(REGIONAL_ROUTES, overviewIds)).toEqual([]);
    const bad: RegionalRoutesFile = {
      source: 'theCrag',
      retrieved: '2026-12-26',
      crags: [
        {
          cragId: 'cantabaco',
          theCragUrl: 'https://example.com',
          routeUrlBase: 'https://www.thecrag.com/route/',
          walls: [
            {
              id: 'w',
              name: 'W',
              routes: [
                { ...base, gradeFr: 'hard' },
                { ...base, gradeYds: '6a', lengthMeters: 0, bolts: 1.5 },
              ],
            },
          ],
        },
      ],
    };
    const errors = checkRegionalRoutes(bad, overviewIds).join('\n');
    for (const text of ['not an overview crag', 'bad theCrag link', 'bad French grade', 'duplicate route', 'bad YDS grade', 'odd length', 'odd bolt count']) {
      expect(errors).toContain(text);
    }
  });
});

it('rejects empty walls, repeated crags, bad dates and left-out fields', () => {
  const route = { ...base, theCragId: 'x1', name: ' ', gradeFr: '7c/', pitchCount: 1, description: 'text' };
  const crag = {
    cragId: 'dingle',
    theCragUrl: 'https://www.thecrag.com/a',
    routeUrlBase: 'https://www.thecrag.com/a',
    walls: [
      { id: 'w', name: 'W', routes: [route] },
      { id: 'w', name: 'W', routes: [] },
    ],
  };
  const file = { source: 'other', retrieved: 'today', crags: [crag, { ...crag, walls: [] }] };
  const errors = checkRegionalRoutes(file as unknown as RegionalRoutesFile, overviewIds).join('\n');
  for (const text of ['bad source', 'bad retrieved date', 'bad route link base', 'duplicate crag', 'duplicate wall', 'has no walls', 'no name or no routes', 'bad theCrag id', ': no name', 'bad French grade 7c/', 'odd pitch count', 'unexpected field description']) {
    expect(errors).toContain(text);
  }
});

describe('regional grades and specs', () => {
  it("prefers the source's own grade and never invents one", () => {
    const both = { ...base, gradeFr: '7a', gradeYds: '5.12a' };
    expect(regionalGradeLabel(both, 'FR')).toBe('7a');
    expect(regionalGradeLabel(both, 'YDS')).toBe('5.12a');
    expect(regionalGradeLabel({ ...base, gradeFr: '7a' }, 'YDS')).toBe('5.11d');
    expect(regionalGradeLabel({ ...base, gradeYds: '5.10' }, 'FR')).toBe('5.10');
    expect(regionalGradeLabel({ ...base, gradeYds: '5.8' }, 'FR')).toBe('5a');
    expect(regionalGradeLabel(base, 'FR')).toBe('Grade not listed');
    expect(regionalGradeLabel({ ...base, project: true }, 'FR')).toBe('Project');
  });

  it('marks French grades it cannot convert', () => {
    expect(convertFrench('7c/c+', 'FR')).toBe('7c/c+');
    expect(convertFrench('7c/c+', 'YDS')).toBe('FR 7c/c+');
    expect(convertFrench('4c', 'UIAA')).toBe('FR 4c');
    expect(convertFrench('7a', 'YDS')).toBe('5.11d');
  });

  it('orders grades the chart does not list', () => {
    const order = ['4c', '5a', '5+', '6a', '6a+', '6a+/b', '6b', '7c', '7c/c+', '7c+', '8a'];
    expect([...order].sort((a, b) => frenchRank(a)! - frenchRank(b)!)).toEqual(order);
  });

  it('gives a grade range, or none when nothing is graded', () => {
    expect(regionalGradeRange(getRegionalRoutes('atimonan')!)).toEqual({ min: '4c', max: '7c+' });
    expect(regionalGradeRange(getRegionalRoutes('igbaras')!)).toEqual({ min: '5b', max: '8b' });
    expect(
      regionalGradeRange({ cragId: 'x', theCragUrl: '', routeUrlBase: '', walls: [{ id: 'w', name: 'W', routes: [base] }] }),
    ).toBeNull();
  });

  it('writes length, pitches and bolts only when known', () => {
    expect(regionalRouteSpecs({ ...base, lengthMeters: 30, pitchCount: 2, bolts: 16 })).toBe('30 m · 2 pitches · 16 bolts');
    expect(regionalRouteSpecs(base)).toBe('');
  });
});
