/**
 * Validates every bundled dataset. Run: npm run validate:data
 * Exits 1 on any error so builds and CI stop on bad data.
 */
import { ALL_SECTORS } from '../src/data';
import { validateTopos } from '../src/data/topos';
import { validateAll } from '../src/data/validate';

const { errors, stats } = validateAll();
errors.push(...validateTopos(ALL_SECTORS));
console.log(
  `Crags ${stats.crags} · sectors ${stats.sectors} · routes ${stats.routes} · pitches ${stats.pitches} · ` +
    `Cebu gyms ${stats.gyms} · PH crags ${stats.phCrags} · PH gyms ${stats.phGyms} · guidebooks ${stats.guidebooks} · ` +
    `directory ${stats.directoryCrags} crags · map ${stats.mapPaths} islands · reference routes ${stats.regionalRoutes}`,
);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\n${errors.length} error(s)`);
  process.exit(1);
}
console.log('✓ All data valid');
