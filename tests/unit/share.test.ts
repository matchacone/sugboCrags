/** Which logs are shared, and keeping the server in step with them. */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { GymSession, Journal } from '../../src/data/schema';
import { addLine, addVisit, deleteSession, type Command } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import { ALL_ROUTES } from '../../src/data';
import {
  loadSharingState,
  pauseSharing,
  rowsToShare,
  saveSharingState,
  syncShares,
  type SharingState,
} from '../../src/lib/share';
import { migrateDbIfNeeded } from '../../src/lib/tick-db';
import { nodeDb } from './nodeDb';

const route = ALL_ROUTES.find((r) => r.cragId === 'cantabaco' && !r.isMultiPitch)!;
const SINCE = '2026-12-10T00:00:00.000Z';
const on: SharingState = { since: SINCE, published: {} };

const apply = (journal: Journal, command: Command) => {
  const change = command(journal);
  return upsert(without(journal, change.remove), change.put);
};
const visit = (journal: Journal, title: string, visibility: 'public' | 'followers' | 'private', at: string) =>
  apply(journal, addVisit({ cragId: 'cantabaco', dateIso: at.slice(0, 10), title, visibility }, new Date(at)));
const gym = (id: string, createdAt: string): GymSession => ({
  id, gymId: 'rock-on-cebu', gymName: 'Rock On', city: 'Cebu City', region: 'Central Visayas',
  dateIso: createdAt.slice(0, 10), durationMinutes: 60, focus: 'training', disciplines: ['bouldering'],
  visibility: 'followers', createdAt, updatedAt: createdAt,
});

const titles = (journal: Journal, state: SharingState) => rowsToShare(journal, [], state).map((r) => r.title).sort();

it('shares only new public and followers logs until past ones are included', () => {
  let journal = visit(emptyJournal(), 'old', 'public', '2026-12-01T08:00:00.000Z');
  journal = visit(journal, 'public', 'public', '2026-12-11T08:00:00.000Z');
  journal = visit(journal, 'followers', 'followers', '2026-12-12T08:00:00.000Z');
  journal = visit(journal, 'secret', 'private', '2026-12-13T08:00:00.000Z');

  expect(titles(journal, { published: {} })).toEqual([]);
  expect(titles(journal, on)).toEqual(['followers', 'public']);
  expect(titles(journal, { ...on, includePast: true })).toEqual(['followers', 'old', 'public']);
});

it('leaves a climb out of a session that more people can see than the climb', () => {
  let journal = visit(emptyJournal(), 'open', 'public', '2026-12-11T08:00:00.000Z');
  const sessionId = journal.sessions[0]!.id;
  for (const visibility of [undefined, 'private', 'followers', 'public'] as const) {
    journal = apply(journal, addLine({
      climb: { kind: 'route', routeId: route.id }, sessionId, dateIso: '2026-12-11', outcome: 'sent', visibility,
    }));
  }
  expect(rowsToShare(journal, [], on)[0]!.sends).toHaveLength(2);
});

it('keeps a post inside the server limits', () => {
  const journal = visit(emptyJournal(), 'x'.repeat(200), 'public', '2026-12-11T08:00:00.000Z');
  expect(rowsToShare(journal, [], on)[0]!.title).toHaveLength(80);
});

function server() {
  const posts = new Set<string>();
  const calls: string[] = [];
  let down = false;
  const answer = () => Promise.resolve({ error: down ? new Error('offline') : null });
  const client = {
    from: () => ({
      upsert: (row: { source_id: string }) => {
        calls.push(`put ${row.source_id}`);
        if (!down) posts.add(row.source_id);
        return answer();
      },
      delete: () => ({
        eq: () => {
          const all = () => {
            calls.push('delete all');
            if (!down) posts.clear();
            return answer();
          };
          const one = (_column: string, id: string) => {
            calls.push(`delete ${id}`);
            if (!down) posts.delete(id);
            return answer();
          };
          return { eq: one, then: (...args: Parameters<Promise<unknown>['then']>) => all().then(...args) };
        },
      }),
    }),
  } as unknown as SupabaseClient;
  return { client, posts, calls, setDown: (value: boolean) => { down = value; } };
}

async function setup(state: SharingState = on) {
  const db = nodeDb();
  await migrateDbIfNeeded(db);
  await saveSharingState(db, 'u1', state);
  const remote = server();
  const sync = (gyms: GymSession[], current = () => true) =>
    syncShares(db, remote.client, 'u1', { journal: emptyJournal(), gymSessions: gyms }, current);
  return { db, sync, ...remote };
}

const a = gym('a', '2026-12-11T08:00:00.000Z');
const b = gym('b', '2026-12-12T08:00:00.000Z');

it('publishes, sends only what changed, and removes what was deleted or made private', async () => {
  const { sync, posts, calls } = await setup();
  await sync([a, b]);
  expect([...posts].sort()).toEqual(['a', 'b']);

  calls.length = 0;
  await sync([a, b]);
  expect(calls).toEqual([]);

  await sync([{ ...a, notes: 'edited' }, { ...b, visibility: 'private' }]);
  expect(calls).toEqual(['delete b', 'put a']);
  await sync([]);
  expect([...posts]).toEqual([]);
});

it('tries again after being offline', async () => {
  const { sync, posts, setDown } = await setup();
  setDown(true);
  expect((await sync([a, b])).waiting).toBe(2);
  setDown(false);
  expect((await sync([a, b])).waiting).toBe(0);
  expect(posts.size).toBe(2);
});

it('deletes every post when sharing stops, once online', async () => {
  const { db, sync, posts, setDown } = await setup();
  await sync([a]);
  await saveSharingState(db, 'u1', { removeAll: true, published: {} });
  setDown(true);
  expect((await sync([a])).waiting).toBe(1);
  expect((await loadSharingState(db, 'u1')).removeAll).toBe(true);
  setDown(false);
  await sync([a]);
  expect(posts.size).toBe(0);
  expect((await loadSharingState(db, 'u1')).removeAll).toBe(false);
});

it('sends nothing once the climber has signed out', async () => {
  const { sync, calls } = await setup();
  await sync([a], () => false);
  expect(calls).toEqual([]);
});

it('keeps a single climb note to the phone', () => {
  const journal = apply(emptyJournal(), addLine({
    climb: { kind: 'route', routeId: route.id }, dateIso: '2026-12-11', outcome: 'sent', notes: 'with Bo',
  }, new Date('2026-12-11T08:00:00.000Z')));
  const [row] = rowsToShare(journal, [], on);
  expect(row!.kind).toBe('outdoor_send');
  expect(row!.summary_text).toBeNull();
});

it('keeps climbs private when their private session is deleted', () => {
  let journal = visit(emptyJournal(), 'secret', 'private', '2026-12-11T08:00:00.000Z');
  const sessionId = journal.sessions[0]!.id;
  journal = apply(journal, addLine({
    climb: { kind: 'route', routeId: route.id }, sessionId, dateIso: '2026-12-11', outcome: 'sent',
  }, new Date('2026-12-11T09:00:00.000Z')));
  journal = apply(journal, deleteSession(sessionId));
  expect(journal.logs[0]!.visibility).toBe('private');
  expect(rowsToShare(journal, [], on)).toEqual([]);
});

it('leaves an older climb out of a new session, and reads offset times', () => {
  let journal = visit(emptyJournal(), 'new', 'public', '2026-12-11T08:00:00.000Z');
  const sessionId = journal.sessions[0]!.id;
  journal = apply(journal, addLine({
    climb: { kind: 'route', routeId: route.id }, sessionId, dateIso: '2026-12-11', outcome: 'sent',
  }, new Date('2026-12-01T09:00:00.000Z')));
  expect(rowsToShare(journal, [], on)[0]!.sends).toEqual([]);
  // 01:00 UTC on the day sharing started at 00:00 UTC, written with an offset the other way.
  const early = gym('e', '2026-12-10T07:00:00+08:00');
  expect(rowsToShare(emptyJournal(), [early], on)).toEqual([]);
});

it('never shares by itself what was logged while signed out', async () => {
  const { db, sync, posts } = await setup();
  await sync([a]);
  await pauseSharing(db);
  await saveSharingState(db, 'u1', {
    ...(await loadSharingState(db, 'u1')),
    pausedAt: '2026-12-11T12:00:00.000Z',
  });
  // Signed in again: `a` stays, `b` was logged in between, and a deletion made then still applies.
  await sync([a, b]);
  expect([...posts]).toEqual(['a']);
  await sync([b]);
  expect([...posts]).toEqual([]);
});

it('pauses every account but the one signed in', async () => {
  const { db } = await setup();
  await saveSharingState(db, 'u2', on);
  await pauseSharing(db, 'u2');
  expect((await loadSharingState(db, 'u1')).pausedAt).toBeTruthy();
  expect((await loadSharingState(db, 'u2')).pausedAt).toBeUndefined();
});

it('sends a post again when its last answer was lost', async () => {
  const { sync, setDown, calls } = await setup();
  await sync([a]);
  setDown(true);
  await sync([{ ...a, visibility: 'public' }]);
  setDown(false);
  calls.length = 0;
  await sync([a]);
  expect(calls).toEqual(['put a']);
});

it('remembers a post whose answer never came, so it can still be removed', async () => {
  const { db, sync, setDown } = await setup();
  setDown(true);
  await sync([a]);
  expect(Object.keys((await loadSharingState(db, 'u1')).published)).toEqual(['a']);
});

it('removes everything even when the logbook cannot be read', async () => {
  const { db, client, calls } = await setup({ removeAll: true, published: {} });
  await syncShares(db, client, 'u1', null, () => true);
  expect(calls).toEqual(['delete all']);
});
