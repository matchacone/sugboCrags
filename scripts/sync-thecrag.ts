/**
 * Optional, build-time enrichment from the OFFICIAL theCrag API.
 * Usage: THECRAG_API_KEY=... npm run sync:thecrag [-- --write]
 *
 * - Requires an API key issued by theCrag (https://www.thecrag.com/en/article/api).
 * - Dry run by default; pass --write to save changes to src/data/crags/*.json.
 * - Non-destructive: only fills empty optional fields (see src/lib/thecrag/merge.ts).
 *   CRCC 2026 and Danao sheet core fields (name, number, grade, draws, pitches...) are never changed.
 * - Uses only the official API. No scraping, no bypassing of rate limits or bot protection.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Crag, Route } from '../src/data/schema';
import { coreFieldsUnchanged, mergeEnrichment, type TheCragRouteEnrichment } from '../src/lib/thecrag/merge';

const KEY = process.env.THECRAG_API_KEY;
const WRITE = process.argv.includes('--write');
const CRAG_FILES = ['cantabaco', 'poog', 'mansorela', 'danao'];
/** Confirm the exact endpoint and response shape against theCrag's API docs for your key. */
const API_BASE = process.env.THECRAG_API_BASE ?? 'https://www.thecrag.com/api';

if (!KEY) {
  console.log(
    [
      'THECRAG_API_KEY is not set, so nothing was synced.',
      '',
      'To enable:',
      '  1. Request an API key from theCrag: https://www.thecrag.com/en/article/api',
      '  2. Run: THECRAG_API_KEY=your-key npm run sync:thecrag        (dry run)',
      '     Then: THECRAG_API_KEY=your-key npm run sync:thecrag -- --write',
      '',
      'Never commit the key.',
    ].join('\n'),
  );
  process.exit(0);
}

interface ApiRoute {
  id?: string | number;
  name?: string;
  description?: string;
  stars?: number;
  fa?: string;
  bolter?: string;
}

async function fetchRoute(theCragRouteId: string): Promise<TheCragRouteEnrichment | null> {
  const res = await fetch(`${API_BASE}/node/id/${encodeURIComponent(theCragRouteId)}?key=${encodeURIComponent(KEY!)}`);
  if (res.status === 429) throw new Error('Rate limited by theCrag. Stop and retry later.');
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: ApiRoute };
  const d = body.data;
  if (!d) return null;
  const stars = d.stars && d.stars >= 1 && d.stars <= 5 ? (Math.round(d.stars) as 1 | 2 | 3 | 4 | 5) : undefined;
  return { theCragRouteId, description: d.description, stars, firstAscent: d.fa, equipper: d.bolter };
}

async function main() {
  let changedRoutes = 0;
  for (const file of CRAG_FILES) {
    const path = join(__dirname, '..', 'src', 'data', 'crags', `${file}.json`);
    const crag = JSON.parse(readFileSync(path, 'utf8')) as Crag;
    let dirty = false;
    for (const sector of crag.sectors) {
      sector.routes = await Promise.all(
        sector.routes.map(async (r: Route) => {
          if (!r.theCragRouteId) return r; // only routes already linked to a theCrag id
          const e = await fetchRoute(r.theCragRouteId);
          if (!e) return r;
          const { route, changed } = mergeEnrichment(r, e);
          if (!coreFieldsUnchanged(r, route)) throw new Error(`Refusing to change core fields of ${r.id}`);
          if (changed.length) {
            changedRoutes++;
            dirty = true;
            console.log(`${r.id}: +${changed.join(', ')}`);
          }
          return route;
        }),
      );
    }
    if (dirty && WRITE) {
      const crlf = readFileSync(path, 'utf8').includes('\r\n');
      const out = JSON.stringify(crag, null, 2) + '\n';
      writeFileSync(path, crlf ? out.replace(/\n/g, '\r\n') : out);
    }
  }
  console.log(`${changedRoutes} route(s) ${WRITE ? 'updated' : 'would change (dry run; add --write)'}.`);
}

main().catch((e) => {
  console.error(String(e instanceof Error ? e.message : e));
  process.exit(1);
});
