import { CRAG_DIRECTORY, CRAGS, PH_MAP, PHILIPPINES, cragsByIslandGroup, projectToPhMap } from '../../src/data';
import { ISLAND_GROUPS, PH_REGIONS, isPhRegion, islandGroupOf } from '../../src/data/regions';
import { validateAll } from '../../src/data/validate';
import { searchPlaces } from '../../src/lib/places';

test('18 official regions, each in one island group', () => {
  expect(PH_REGIONS).toHaveLength(18);
  for (const r of PH_REGIONS) expect(ISLAND_GROUPS).toContain(islandGroupOf(r));
  expect(islandGroupOf('MIMAROPA')).toBe('Luzon');
  expect(islandGroupOf('Negros Island Region')).toBe('Visayas');
  expect(islandGroupOf('BARMM')).toBe('Mindanao');
  expect(isPhRegion('Cebu')).toBe(false);
});

test('directory lists every Cebu crag as full and every PH crag as overview, once', () => {
  expect(CRAG_DIRECTORY).toHaveLength(CRAGS.length + PHILIPPINES.crags.length);
  expect(new Set(CRAG_DIRECTORY.map((c) => c.id)).size).toBe(CRAG_DIRECTORY.length);
  for (const c of CRAGS) {
    expect(CRAG_DIRECTORY.find((d) => d.id === c.id)).toMatchObject({ kind: 'full', islandGroup: 'Visayas' });
  }
  expect(CRAG_DIRECTORY.filter((d) => d.kind === 'overview')).toHaveLength(PHILIPPINES.crags.length);
});

test('cragsByIslandGroup: Luzon → Visayas → Mindanao, sorted, nothing lost', () => {
  const groups = cragsByIslandGroup();
  expect(groups.map((g) => g.islandGroup)).toEqual(['Luzon', 'Visayas', 'Mindanao']);
  expect(groups.reduce((n, g) => n + g.crags.length, 0)).toBe(CRAG_DIRECTORY.length);
  for (const g of groups) {
    expect(g.crags.length).toBeGreaterThan(0);
    const names = g.crags.map((c) => c.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  }
});

test('searching an island group lists every directory crag in it, on the map or not', () => {
  const found = new Set<string>();
  for (const { islandGroup, crags } of cragsByIslandGroup()) {
    const ids = searchPlaces(islandGroup).items.filter((p) => p.kind === 'crag').map((p) => p.id);
    for (const crag of crags) expect(ids).toContain(crag.id);
    ids.forEach((id) => found.add(id));
  }
  expect(found.size).toBe(CRAG_DIRECTORY.length);
});

test('PH map has outlines and true proportions', () => {
  expect(PH_MAP.paths.length).toBeGreaterThan(20);
  const { minLng, maxLng, minLat, maxLat } = PH_MAP.bounds;
  const [, , w, h] = PH_MAP.viewBox.split(' ').map(Number) as [number, number, number, number];
  const xPerKm = w / ((maxLng - minLng) * Math.cos((12.5 * Math.PI) / 180));
  const yPerKm = h / (maxLat - minLat);
  expect(Math.abs(xPerKm / yPerKm - 1)).toBeLessThan(0.01);
  // Cebu City sits right of Manila and well below it.
  const cebu = projectToPhMap(10.31, 123.89);
  const manila = projectToPhMap(14.6, 120.98);
  expect(cebu.x).toBeGreaterThan(manila.x);
  expect(cebu.y).toBeGreaterThan(manila.y);
});

test('data validates with the region and map rules', () => {
  expect(validateAll().errors).toEqual([]);
});
