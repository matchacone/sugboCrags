import { createHash } from 'node:crypto';
import shipped from '../../src/data/route-ids.json';
import { ALL_ROUTES } from '../../src/data';
import { checkRouteIds } from '../../src/data/validate';

const bundled = ALL_ROUTES.map((r) => r.id);

it('has every published route id in the data, and every route registered', () => {
  expect(checkRouteIds(shipped, bundled)).toEqual([]);
});

// The registry is append-only. This fails if one of the first 250 entries is edited, removed or
// reordered, which the check above cannot see when a route is dropped from both places.
it('keeps the original 250 entries of the registry', () => {
  const digest = createHash('sha256').update(shipped.slice(0, 250).join('\n')).digest('hex');
  expect(digest).toBe('a1acf303a3dea9fe243bf634dd08be3b3b5a0cbce9c1437326d76aaafeed53be');
});

it('reports a route that was removed', () => {
  const [gone, ...rest] = bundled;
  expect(checkRouteIds(shipped, rest)).toEqual([expect.stringContaining(`${gone} is published but not in the data`)]);
});

it('reports a changed id as both a removal and a new route', () => {
  const [first, ...rest] = bundled;
  expect(checkRouteIds(shipped, [`${first}-renamed`, ...rest])).toEqual([
    expect.stringContaining(`${first} is published but not in the data`),
    expect.stringContaining(`${first}-renamed is not registered`),
  ]);
});

it('reports a new route until it is registered', () => {
  expect(checkRouteIds(shipped, [...bundled, 'poog-area-1-new-line'])).toEqual([
    expect.stringContaining('poog-area-1-new-line is not registered'),
  ]);
  expect(checkRouteIds([...shipped, 'poog-area-1-new-line'], [...bundled, 'poog-area-1-new-line'])).toEqual([]);
});

it('reports an id registered twice', () => {
  expect(checkRouteIds([...shipped, shipped[0]!], bundled)).toEqual([
    expect.stringContaining(`${shipped[0]} is registered twice`),
  ]);
});

it('does not mind route names, grades or order changing', () => {
  expect(checkRouteIds(shipped, [...bundled].reverse())).toEqual([]);
});
