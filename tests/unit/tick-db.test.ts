/** Preferences, which are not part of the journal. Ticks are covered by logbook-state.test.ts. */
import { getPreference, migrateDbIfNeeded, setPreference } from '../../src/lib/tick-db';
import { nodeDb } from './nodeDb';

it('upserts preferences', async () => {
  const d = nodeDb();
  await migrateDbIfNeeded(d);
  await setPreference(d, 'grade_system', 'YDS');
  await setPreference(d, 'grade_system', 'FR');
  expect(await getPreference(d, 'grade_system')).toBe('FR');
  expect(await getPreference(d, 'missing')).toBeNull();
});
