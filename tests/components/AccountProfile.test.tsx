/** The app-wide account: cached profile, first-time setup, saving and signing out. */
import { mockRouter } from './mocks';
import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import SetupScreen from '../../app/setup';
import { ACCOUNT_PROFILE_PREF_KEY } from '../../src/lib/profile';
import { getPreference, migrateDbIfNeeded, setPreference } from '../../src/lib/tick-db';
import { AccountProvider, useAccount } from '../../src/state/AccountState';
import { SocialProvider, useSocial } from '../../src/state/SocialState';
import { nodeDb } from '../unit/nodeDb';
import { Harness } from './harness';

let mockDb: ReturnType<typeof nodeDb>;
// Replaces the empty database of the shared expo-sqlite mock.
Object.assign(jest.requireMock('expo-sqlite'), { useSQLiteContext: () => mockDb });

let mockAuth: (event: string, session: { user: { id: string } } | null) => void;
let mockRow: Record<string, unknown>;
let mockOffline = false;
let mockUpdateError: { code: string } | null = null;
const mockUpdate = jest.fn();

jest.mock('../../src/lib/supabase', () => {
  const answer = () =>
    mockOffline ? Promise.reject(new Error('offline')) : Promise.resolve({ data: mockRow, error: null });
  const client = {
    auth: {
      onAuthStateChange: (callback: typeof mockAuth) => {
        mockAuth = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
      startAutoRefresh: () => Promise.resolve(),
      stopAutoRefresh: () => Promise.resolve(),
    },
    from: () => ({
      select: () => ({ eq: () => ({ single: answer }) }),
      update: (columns: Record<string, unknown>) => {
        mockUpdate(columns);
        const single = () => {
          if (mockUpdateError) return Promise.resolve({ data: null, error: mockUpdateError });
          mockRow = { ...mockRow, ...columns };
          return answer();
        };
        return { eq: () => ({ select: () => ({ single }) }) };
      },
    }),
  };
  return { getSupabaseClient: () => client };
});

const NEW_ROW = {
  id: 'u1',
  handle: 'climber_abc123',
  display_name: 'Climber',
  bio: null,
  home_region: null,
  home_gym_id: null,
  home_crag_id: null,
  is_private_account: false,
  accepted_terms_at: null,
};
const DONE_ROW = { ...NEW_ROW, handle: 'ana', display_name: 'Ana', accepted_terms_at: '2026-12-27T00:00:00Z' };

function Probe() {
  const { viewer } = useSocial();
  const { needsSetup } = useAccount();
  return (
    <>
      <Text testID="viewer">{`${viewer.displayName} @${viewer.handle}`}</Text>
      <Text testID="needs">{String(needsSetup)}</Text>
    </>
  );
}

const show = (screen?: React.ReactNode) =>
  render(
    <Harness>
      <AccountProvider>
        <SocialProvider>
          <Probe />
          {screen}
        </SocialProvider>
      </AccountProvider>
    </Harness>,
  );

const settle = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const signIn = async () => {
  await act(async () => mockAuth('SIGNED_IN', { user: { id: 'u1' } }));
  await settle();
};

beforeEach(async () => {
  jest.clearAllMocks();
  mockRouter.canGoBack.mockReturnValue(true);
  mockDb = nodeDb();
  await migrateDbIfNeeded(mockDb);
  mockRow = NEW_ROW;
  mockOffline = false;
  mockUpdateError = null;
});

it('shows the cached profile offline, even with an expired session', async () => {
  await setPreference(mockDb, ACCOUNT_PROFILE_PREF_KEY, JSON.stringify({
    userId: 'u1', handle: 'ana', displayName: 'Ana', isPrivate: false, acceptedTermsAt: '2026-12-27T00:00:00Z',
  }));
  mockOffline = true;
  const view = await show();
  await act(async () => mockAuth('INITIAL_SESSION', null));
  await waitFor(() => expect(view.getByTestId('viewer')).toHaveTextContent('Ana @ana'));
  expect(view.getByTestId('needs')).toHaveTextContent('false');
});

it('takes the server profile after sign-in and forgets it at sign-out', async () => {
  mockRow = DONE_ROW;
  const view = await show();
  await signIn();
  expect(view.getByTestId('viewer')).toHaveTextContent('Ana @ana');
  expect(await getPreference(mockDb, ACCOUNT_PROFILE_PREF_KEY)).toContain('"handle":"ana"');

  await act(async () => mockAuth('SIGNED_OUT', null));
  await settle();
  expect(view.getByTestId('viewer')).toHaveTextContent('You @you');
  expect(await getPreference(mockDb, ACCOUNT_PROFILE_PREF_KEY)).toBeFalsy();
});

it('finishes first-time setup only with valid details and accepted terms', async () => {
  const view = await show(<SetupScreen />);
  await signIn();
  expect(view.getByTestId('needs')).toHaveTextContent('true');
  expect(view.getByTestId('edit-profile-name').props.value).toBe('');
  expect(view.getByTestId('edit-profile-handle').props.value).toBe('');

  await fireEvent.changeText(view.getByTestId('edit-profile-name'), 'Ana');
  await fireEvent.changeText(view.getByTestId('edit-profile-handle'), 'a b');
  await fireEvent.press(view.getByTestId('save-profile-btn'));
  expect(view.getByTestId('profile-error')).toHaveTextContent('Accept the terms to finish.');

  await fireEvent.press(view.getByTestId('setup-accept'));
  await fireEvent.press(view.getByTestId('save-profile-btn'));
  expect(view.getByTestId('profile-error')).toHaveTextContent('Handle: 3 to 24 letters, numbers or underscores.');
  expect(mockUpdate).not.toHaveBeenCalled();

  await fireEvent.changeText(view.getByTestId('edit-profile-handle'), 'Ana');
  mockUpdateError = { code: '23505' };
  await fireEvent.press(view.getByTestId('save-profile-btn'));
  await settle();
  expect(view.getByTestId('profile-error')).toHaveTextContent('That handle is taken.');
  expect(mockRouter.back).not.toHaveBeenCalled();

  mockUpdateError = null;
  await fireEvent.press(view.getByTestId('profile-private'));
  await fireEvent.press(view.getByTestId('save-profile-btn'));
  await settle();
  expect(mockUpdate).toHaveBeenLastCalledWith(
    expect.objectContaining({ handle: 'ana', display_name: 'Ana', is_private_account: true, accepted_terms_at: expect.any(String) }),
  );
  expect(mockRouter.back).toHaveBeenCalled();
  expect(view.getByTestId('viewer')).toHaveTextContent('Ana @ana');
});

it('does not bring the profile back when a save answers after sign-out', async () => {
  mockRow = DONE_ROW;
  const grab = jest.fn<void, [ReturnType<typeof useAccount>['saveProfile']]>();
  function Grab() {
    grab(useAccount().saveProfile);
    return null;
  }
  const view = await show(<Grab />);
  await signIn();
  let result: string | null = null;
  await act(async () => {
    const pending = grab.mock.calls.at(-1)![0]({ displayName: 'Late', handle: 'late', isPrivate: false });
    mockAuth('SIGNED_OUT', null);
    result = await pending;
  });
  await settle();
  expect(result).toBe('You are signed out.');
  expect(view.getByTestId('viewer')).toHaveTextContent('You @you');
  expect(await getPreference(mockDb, ACCOUNT_PROFILE_PREF_KEY)).toBeFalsy();
});

it("drops another user's copy when someone else signs in offline", async () => {
  await setPreference(mockDb, ACCOUNT_PROFILE_PREF_KEY, JSON.stringify({
    userId: 'someone-else', handle: 'bo', displayName: 'Bo', isPrivate: false, acceptedTermsAt: '2026-12-27T00:00:00Z',
  }));
  mockOffline = true;
  const view = await show(<SetupScreen />);
  await signIn();
  expect(view.getByTestId('viewer')).toHaveTextContent('You @you');
  expect(await getPreference(mockDb, ACCOUNT_PROFILE_PREF_KEY)).toBeFalsy();
  expect(view.getByText('Could not load your profile')).toBeTruthy();

  mockOffline = false;
  await fireEvent.press(view.getByText('Try again'));
  await settle();
  expect(view.getByTestId('needs')).toHaveTextContent('true');
});

it('asks to sign in when setup is opened signed out', async () => {
  const view = await show(<SetupScreen />);
  expect(view.getByText('Sign in first')).toBeTruthy();
});
