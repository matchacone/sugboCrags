/**
 * Validates every bundled dataset. Run: npm run validate:data
 * Exits 1 on any error so builds and CI stop on bad data.
 */
import { validateAll } from '../src/data/validate';

const { errors, stats } = validateAll();
console.log(
  `Crags ${stats.crags} · sectors ${stats.sectors} · routes ${stats.routes} · pitches ${stats.pitches} · ` +
    `Cebu gyms ${stats.gyms} · PH crags ${stats.phCrags} · PH gyms ${stats.phGyms} · guidebooks ${stats.guidebooks} · ` +
    `directory ${stats.directoryCrags} crags · map ${stats.mapPaths} islands`,
);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\n${errors.length} error(s)`);
  process.exit(1);
}
console.log('✓ All data valid');
