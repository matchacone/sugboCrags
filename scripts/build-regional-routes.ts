/**
 * Builds src/data/regional-routes.json from a Markdown export of theCrag route lists (SPEC §5.6.1).
 * Usage: npm run build:regional-routes -- <export.md>
 *
 * Makes no network calls. Keeps only facts (names, grades, lengths, bolts, IDs): descriptions, stars,
 * ascent counts and first-ascent notes are dropped. Cebu crags are skipped; their sources are elsewhere.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RegionalRoute, RegionalRouteList, RegionalRoutesFile } from '../src/data/schema';

const CRAG_IDS: Record<string, string> = {
  'Wawa - Montalban': 'wawa-montalban',
  'Atimonan - Quezon': 'atimonan',
  'Mataas - Albay': 'mataas-crag',
  Dingle: 'dingle',
  Igbaras: 'igbaras',
  Tubungan: 'tubungan-iloilo',
  Kiokong: 'kiokong',
  Laguindingan: 'gspot-laguindingan',
};

const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function parseRoute(line: string): { route: RegionalRoute; urlBase: string } {
  const cells = line.split('|').map((c) => c.trim());
  const link = cells[2]?.match(/^\[(.*)\]\((https:\/\/www\.thecrag\.com\/\S+\/route\/)(\d+)\)$/);
  if (!link || cells.length !== 10) throw new Error(`Cannot read route row: ${line}`);
  const [, rawName, urlBase, theCragId] = link as unknown as [string, string, string, string];
  const grade = cells[3] ?? '';
  const size = cells[4] ?? '';
  const fr = grade.match(/FR (\S+)/)?.[1];
  const yds = grade.match(/(?:^|\s)(5\.\d+\S*)/)?.[1];
  if (grade !== '—' && !fr && !yds) throw new Error(`Unknown grade "${grade}": ${line}`);
  const length = size.match(/(\d+)m/)?.[1];
  const bolts = size.match(/(\d+) bolts?/)?.[1];
  const pitches = size.match(/(\d+) pitches/)?.[1];
  // Two source rows are named only "delete": leftovers with no real name.
  const name = rawName === 'delete' ? 'Unnamed' : rawName.replace(/^\*+\s*/, '');
  return {
    urlBase,
    route: {
      theCragId,
      name,
      ...(fr ? { gradeFr: fr } : {}),
      ...(yds ? { gradeYds: yds } : {}),
      ...(length ? { lengthMeters: Number(length) } : {}),
      ...(bolts ? { bolts: Number(bolts) } : {}),
      ...(pitches ? { pitchCount: Number(pitches) } : {}),
      ...((cells[7] ?? '').includes('Project') ? { project: true } : {}),
    },
  };
}

const input = process.argv[2];
if (!input) {
  console.error('Usage: npm run build:regional-routes -- <export.md>');
  process.exit(1);
}

const text = readFileSync(input, 'utf8');
const retrieved = text.match(/on \*\*(\d{4}-\d{2}-\d{2})\*\*/)?.[1];
if (!retrieved) throw new Error('The export has no retrieval date.');

const crags: RegionalRouteList[] = [];
let crag: RegionalRouteList | undefined;
for (const line of text.split(/\r?\n/)) {
  const heading = line.match(/^## (.+)$/)?.[1];
  const wall = line.match(/^### (.+?) \(\d+ routes?\)$/)?.[1];
  if (heading) {
    const cragId = CRAG_IDS[heading];
    crag = cragId ? { cragId, theCragUrl: '', routeUrlBase: '', walls: [] } : undefined;
    if (crag) crags.push(crag);
  } else if (!crag) {
    continue;
  } else if (line.startsWith('**Region:**')) {
    crag.theCragUrl = line.match(/\[theCrag\]\((\S+)\)/)?.[1] ?? '';
  } else if (wall) {
    crag.walls.push({ id: `${crag.cragId}-${slug(wall)}`, name: wall, routes: [] });
  } else if (/^\| \d+ \|/.test(line)) {
    if (!crag.walls.length) crag.walls.push({ id: `${crag.cragId}-all`, name: 'All routes', routes: [] });
    const { route, urlBase } = parseRoute(line);
    if (crag.routeUrlBase && crag.routeUrlBase !== urlBase) throw new Error(`${crag.cragId}: mixed route URLs`);
    crag.routeUrlBase = urlBase;
    crag.walls[crag.walls.length - 1]?.routes.push(route);
  }
}
if (crags.length !== Object.keys(CRAG_IDS).length) throw new Error(`Expected 8 crags, found ${crags.length}`);

const file: RegionalRoutesFile = { source: 'theCrag', retrieved, crags };
writeFileSync(join(process.cwd(), 'src/data/regional-routes.json'), JSON.stringify(file, null, 1) + '\n');
for (const c of crags) console.log(c.cragId, c.walls.length, c.walls.reduce((n, w) => n + w.routes.length, 0));
