import { mockRouter } from './mocks';
import React from 'react';
import { BackHandler } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import AccountScreen from '../../app/account';
import { Harness } from './harness';

let mockAuthChange: (event: string, session: { user: { email: string } } | null) => void;

const mockSignOut = jest.fn((_options: unknown) => Promise.resolve({ error: new Error('offline') }));

jest.mock('../../src/lib/social-sync', () => ({
  countFailedOutbox: jest.fn(() => Promise.resolve(0)),
  countPendingOutbox: jest.fn(() => Promise.resolve(0)),
  flushSyncOutbox: jest.fn(),
  retryFailedOutbox: jest.fn(),
}));

jest.mock('../../src/lib/supabase', () => {
  const client = {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: (callback: typeof mockAuthChange) => {
        mockAuthChange = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
      startAutoRefresh: () => Promise.resolve(),
      stopAutoRefresh: () => Promise.resolve(),
      signOut: (options: unknown) => mockSignOut(options),
    },
  };
  return {
    isSupabaseConfigured: () => true,
    getSupabaseClient: () => client,
    completeAuthFromUrl: jest.fn(),
    MAGIC_LINK_REDIRECT_URL: 'sugbocrags://account',
  };
});

// Added to the shared expo-linking mock, which only has openURL.
Object.assign(Linking, {
  getInitialURL: () => Promise.resolve(null),
  addEventListener: () => ({ remove: () => {} }),
});

const show = () =>
  render(
    <Harness>
      <AccountScreen />
    </Harness>,
  );

describe('Account sheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(true);
  });

  it('closes back to the screen underneath', async () => {
    const { getByLabelText } = await show();
    await fireEvent.press(getByLabelText('Close'));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('goes home when a link opened it with nothing underneath', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    const { getByLabelText } = await show();
    await fireEvent.press(getByLabelText('Close'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it.each([
    ['goes home', false, true],
    ['leaves Back to the navigator', true, false],
  ])('on Android Back %s (screen underneath: %s)', async (_, canGoBack, handled) => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    mockRouter.canGoBack.mockReturnValue(canGoBack);
    await show();

    const onBack = listen.mock.calls.filter(([event]) => event === 'hardwareBackPress').at(-1)![1];
    expect(onBack({} as never)).toBe(handled);
    expect(mockRouter.replace).toHaveBeenCalledTimes(handled ? 1 : 0);
    listen.mockRestore();
  });

  it('signs out of this phone only, so it works offline', async () => {
    const { getByTestId, queryByTestId } = await show();
    await act(async () => mockAuthChange('SIGNED_IN', { user: { email: 'climber@example.com' } }));
    await fireEvent.press(getByTestId('account-signout-btn'));
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(queryByTestId('account-signout-btn')).toBeNull();
  });

  it('forgets the typed email and password once signed in', async () => {
    const { getByTestId } = await show();
    await fireEvent.changeText(getByTestId('account-email-input'), 'climber@example.com');
    await fireEvent.changeText(getByTestId('account-password-input'), 'password123');

    await act(async () => mockAuthChange('SIGNED_IN', { user: { email: 'climber@example.com' } }));
    await act(async () => mockAuthChange('SIGNED_OUT', null));

    expect(getByTestId('account-email-input').props.value).toBe('');
    expect(getByTestId('account-password-input').props.value).toBe('');
  });
});
