/** Saved social state must survive a failed read. */
import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import {
  createSQLiteSocialPersistence,
  loadStoredSocialState,
  SOCIAL_STATE_DAMAGED_KEY,
  SOCIAL_STATE_PREF_KEY,
  type SocialPersistence,
} from '../../src/lib/social-db';
import { getPreference, migrateDbIfNeeded, setPreference } from '../../src/lib/tick-db';
import { SocialProvider, useSocial } from '../../src/state/SocialState';
import { nodeDb } from '../unit/nodeDb';
import { Harness } from './harness';

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const VIEWER = { id: 'viewer-self', handle: 'you', displayName: 'You', followersCount: 0, followingCount: 0, isFollowedByViewer: false, isViewer: true };
const saved = { viewerBase: { ...VIEWER, displayName: 'Ana' }, blockedIds: ['climber-kai'], followedIds: ['climber-mika'] };

async function database(value = JSON.stringify(saved)) {
  const db = nodeDb();
  await migrateDbIfNeeded(db);
  await setPreference(db, SOCIAL_STATE_PREF_KEY, value);
  return { db, stored: () => getPreference(db, SOCIAL_STATE_PREF_KEY), real: createSQLiteSocialPersistence(db) };
}

function Probe() {
  const { viewer, updateViewerProfile } = useSocial();
  return (
    <>
      <Text testID="name">{viewer.displayName}</Text>
      <Text testID="gym">{viewer.homeGymId ?? ''}</Text>
      <Pressable testID="rename" onPress={() => updateViewerProfile({ displayName: 'Ben' })} />
    </>
  );
}

const show = (persistence: SocialPersistence) =>
  render(
    <Harness>
      <SocialProvider persistence={persistence}>
        <Probe />
      </SocialProvider>
    </Harness>,
  );

const settle = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 20)));

it('loads the saved profile and saves a change to it', async () => {
  const { stored, real } = await database();
  const view = await show(real);
  await waitFor(() => expect(view.getByTestId('name')).toHaveTextContent('Ana'));
  await fireEvent.press(view.getByTestId('rename'));
  await waitFor(async () => expect(JSON.parse((await stored())!).viewerBase.displayName).toBe('Ben'));
  expect(JSON.parse((await stored())!).blockedIds).toEqual(['climber-kai']);
  expect(JSON.parse((await stored())!).followedIds).toEqual(['climber-mika']);
});

const SAMPLE = {
  bio: 'Offline guidebook + climbing logbook across the Philippines.',
  homeRegion: 'Central Visayas',
  homeGymId: 'rock-on-cebu',
};

it.each([
  ['untouched sample details are dropped', SAMPLE, ''],
  ['an edited set is kept', { ...SAMPLE, homeGymId: 'climb-central-manila' }, 'climb-central-manila'],
])('%s', async (_name, details, gym) => {
  const { real } = await database(JSON.stringify({ viewerBase: { ...VIEWER, displayName: 'Ana', ...details } }));
  const view = await show(real);
  await waitFor(() => expect(view.getByTestId('name')).toHaveTextContent('Ana'));
  expect(view.getByTestId('gym')).toHaveTextContent(gym, { exact: true });
});

it('never saves over stored state it could not read, even after an edit', async () => {
  const { stored, real } = await database();
  const view = await show({ ...real, loadState: () => Promise.reject(new Error('locked')) });
  await settle();
  await fireEvent.press(view.getByTestId('rename'));
  await settle();
  expect(view.getByTestId('name')).toHaveTextContent('Ben');
  expect(await stored()).toBe(JSON.stringify(saved));
});

it('tries a failed read once more', async () => {
  const { real } = await database();
  const loadState = jest.fn(real.loadState).mockRejectedValueOnce(new Error('locked'));
  const view = await show({ ...real, loadState });
  await waitFor(() => expect(view.getByTestId('name')).toHaveTextContent('Ana'));
});

it('keeps the saved profile when only the photos cannot be read', async () => {
  const { real } = await database();
  const view = await show({ ...real, loadPhotos: () => Promise.reject(new Error('locked')) });
  await waitFor(() => expect(view.getByTestId('name')).toHaveTextContent('Ana'));
});

it.each(['{"viewerBase":', '"text"'])('copies damaged state aside before starting again: %s', async (raw) => {
  const { db } = await database(raw);
  expect(await loadStoredSocialState(db)).toBeNull();
  expect(await getPreference(db, SOCIAL_STATE_DAMAGED_KEY)).toBe(raw);
});
