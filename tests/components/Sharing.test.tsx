/** The sharing switch: off until confirmed, and only for a set-up account. */
import './mocks';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SharingSection } from '../../src/components/social/SharingSection';
import { loadSharingState, saveSharingState } from '../../src/lib/share';
import { migrateDbIfNeeded } from '../../src/lib/tick-db';
import { AccountContext, type AccountContextValue } from '../../src/state/AccountState';
import { SharingProvider } from '../../src/state/SharingState';
import { nodeDb } from '../unit/nodeDb';
import { Harness } from './harness';

let mockDb: ReturnType<typeof nodeDb>;
Object.assign(jest.requireMock('expo-sqlite'), { useSQLiteContext: () => mockDb });

const mockUpsert = jest.fn(() => Promise.resolve({ error: null }));
jest.mock('../../src/lib/supabase', () => {
  const client = {
    from: () => ({
      upsert: () => mockUpsert(),
      delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }),
  };
  return { getSupabaseClient: () => client };
});

const account: AccountContextValue = {
  userId: 'u1',
  profile: {
    userId: 'u1', handle: 'ana', displayName: 'Ana', isPrivate: false, acceptedTermsAt: '2026-12-27T00:00:00Z',
  },
  needsSetup: false,
  loadFailed: false,
  reload: () => {},
  saveProfile: async () => null,
};

const settle = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 30)));
const tree = (value: AccountContextValue) => (
    <Harness>
      <AccountContext.Provider value={value}>
        <SharingProvider>
          <SharingSection />
        </SharingProvider>
      </AccountContext.Provider>
    </Harness>
);
const show = (value: AccountContextValue) => render(tree(value));

beforeEach(async () => {
  mockDb = nodeDb();
  await migrateDbIfNeeded(mockDb);
});

it('is hidden until setup is finished', async () => {
  const view = await show({ ...account, profile: { ...account.profile!, acceptedTermsAt: undefined } });
  expect(view.queryByTestId('sharing-start-btn')).toBeNull();
});

it('starts only after confirming, and can be stopped', async () => {
  const view = await show(account);
  await settle();
  await fireEvent.press(view.getByTestId('sharing-start-btn'));
  expect((await loadSharingState(mockDb, 'u1')).since).toBeUndefined();

  await fireEvent.press(view.getByTestId('sharing-start-confirm-yes'));
  await settle();
  expect((await loadSharingState(mockDb, 'u1')).since).toBeTruthy();
  expect(view.getByTestId('sharing-status')).toHaveTextContent('On. 0 logs shared.');

  await fireEvent.press(view.getByTestId('sharing-stop-btn'));
  await fireEvent.press(view.getByTestId('sharing-stop-confirm-yes'));
  await settle();
  expect(view.getByTestId('sharing-status')).toHaveTextContent('Off. Your logs stay on this phone.');
  expect(await loadSharingState(mockDb, 'u1')).toEqual({ removeAll: false, published: {} });
});

it('pauses sharing at sign-out', async () => {
  await saveSharingState(mockDb, 'u1', { since: '2026-12-10T00:00:00Z', published: {} });
  const view = await show(account);
  await settle();
  await view.rerender(tree({ ...account, userId: null, profile: null }));
  await settle();
  expect((await loadSharingState(mockDb, 'u1')).pausedAt).toBeTruthy();
});

it('closes the signed-out time at sign-in and offers to share it', async () => {
  await saveSharingState(mockDb, 'u1', {
    since: '2026-12-10T00:00:00Z', includePast: true, pausedAt: '2026-12-11T00:00:00Z', published: {},
  });
  await show(account);
  await settle();
  const state = await loadSharingState(mockDb, 'u1');
  expect(state.pausedAt).toBeUndefined();
  expect(state.gaps).toHaveLength(1);
});
