/** The feed with others' posts, and report and block. */
import './mocks';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { FeedScreen } from '../../src/components/social/FeedScreen';
import { ModerationActions } from '../../src/components/social/ModerationActions';
import ClimberScreen from '../../app/climber/[climberId]';
import { AccountContext, type AccountContextValue } from '../../src/state/AccountState';
import { CommunityProvider } from '../../src/state/CommunityState';
import { Harness } from './harness';

const mockDb = {};
Object.assign(jest.requireMock('expo-sqlite'), { useSQLiteContext: () => mockDb });

const mockInsert = jest.fn((_table: string, _row: unknown) => Promise.resolve({ error: null }));
jest.mock('../../src/lib/supabase', () => {
  const post = {
    id: 'p1', kind: 'outdoor_session', visibility: 'public', occurred_on: '2026-12-27',
    created_at: '2026-12-27T01:00:00Z', place_name: 'Cantabaco', title: 'Dawn lap', sends: [],
    author: { id: 'u2', handle: 'bo', display_name: 'Bo' },
  };
  const query: Record<string, unknown> = {};
  for (const step of ['select', 'neq', 'is', 'order', 'eq']) query[step] = () => query;
  query.limit = () => Promise.resolve({ data: [post], error: null });
  const client = {
    from: (table: string) => ({
      ...query,
      insert: (row: unknown) => mockInsert(table, row),
    }),
  };
  query.maybeSingle = () => Promise.resolve({ data: post.author, error: null });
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
const show = (value: AccountContextValue) =>
  render(
    <Harness>
      <AccountContext.Provider value={value}>
        <CommunityProvider>
          <FeedScreen />
          <ModerationActions
            target={{ type: 'activity', id: 'p1' }}
            climber={{ id: 'u2', handle: 'bo' }}
            onBlocked={() => {}}
          />
        </CommunityProvider>
      </AccountContext.Provider>
    </Harness>,
  );

it('shows nothing of others when signed out', async () => {
  const view = await show({ ...account, userId: null, profile: null });
  await settle();
  expect(view.queryByTestId('activity-card-p1')).toBeNull();
});

it('shows others’ posts, reports one, and hides a blocked climber', async () => {
  const view = await show(account);
  await settle();
  expect(view.getByTestId('activity-card-p1')).toBeTruthy();

  await fireEvent.press(view.getByTestId('report-btn'));
  await fireEvent.press(view.getByTestId('report-reason-spam'));
  await fireEvent.press(view.getByTestId('report-send'));
  await settle();
  expect(mockInsert).toHaveBeenCalledWith('content_reports', {
    reporter_id: 'u1', target_type: 'activity', target_id: 'p1', reason: 'spam', details: null,
  });

  await fireEvent.press(view.getByTestId('block-btn'));
  await fireEvent.press(view.getByTestId('block-confirm-yes'));
  await settle();
  expect(mockInsert).toHaveBeenCalledWith('user_blocks', { blocker_id: 'u1', blocked_id: 'u2' });
  expect(view.queryByTestId('activity-card-p1')).toBeNull();
});

it('hides a climber’s page once they are blocked', async () => {
  Object.assign(jest.requireMock('expo-router'), {
    useLocalSearchParams: () => ({ climberId: 'u2' }),
  });
  const view = await render(
    <Harness>
      <AccountContext.Provider value={account}>
        <CommunityProvider>
          <ClimberScreen />
        </CommunityProvider>
      </AccountContext.Provider>
    </Harness>,
  );
  await settle();
  expect(view.getAllByText('Bo').length).toBeGreaterThan(0);
  await fireEvent.press(view.getByTestId('block-btn'));
  await fireEvent.press(view.getByTestId('block-confirm-yes'));
  await settle();
  expect(view.getByText('This climber is not available.')).toBeTruthy();
});
