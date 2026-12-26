/** What another climber's row may show. */
import { toActivity } from '../../src/lib/community';

const author = { id: 'u2', handle: 'bo', display_name: 'Bo' };
const row = {
  id: 'p1', kind: 'outdoor_session', visibility: 'public', occurred_on: '2026-12-27',
  created_at: '2026-12-27T01:00:00Z', place_name: 'Cantabaco', author,
  sends: [{ name: 'Route', outcome: 'sent', sendStyle: 'onsight', gradeText: '6a' }],
};

it('maps a post, without the mark of the viewer’s own logs', () => {
  const post = toActivity(row)!;
  expect(post.author.displayName).toBe('Bo');
  expect(post.sends).toHaveLength(1);
  expect(post.sourceId).toBeUndefined();
  expect(post.author.isViewer).toBeUndefined();
});

it('drops what is malformed and clips what is long', () => {
  const post = toActivity({
    ...row,
    duration_minutes: -5,
    place_name: 'x'.repeat(500),
    sends: [null, 7, 'text', { name: { a: 1 } }, { name: 'ok', sendStyle: 'constructor', gradeText: 'g'.repeat(99) }],
    gym_focus: 'toString',
    gym_disciplines: ['bouldering', 'nonsense', 3],
  })!;
  expect(post.durationMinutes).toBeUndefined();
  expect(post.placeName).toHaveLength(120);
  expect(post.sends).toHaveLength(1);
  expect(post.sends![0]!.sendStyle).toBeUndefined();
  expect(post.sends![0]!.gradeText).toHaveLength(12);
  expect(post.gymFocus).toBeUndefined();
  expect(post.gymDisciplines).toEqual(['bouldering']);
  expect(toActivity({ ...row, sends: 'nope' })!.sends).toEqual([]);
});

it.each([
  ['no author', { author: null }],
  ['an unknown kind', { kind: 'advert' }],
  ['a broken date', { occurred_on: 'yesterday' }],
])('skips a row with %s', (_name, change) => {
  expect(toActivity({ ...row, ...change })).toBeNull();
});
