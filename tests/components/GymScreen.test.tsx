import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { openURL } from 'expo-linking';
import GymScreen from '../../app/gym';
import { GYMS, PHILIPPINES } from '../../src/data';
import { ALL_GYMS } from '../../src/components/field/NationwideGyms';
import { Harness } from './harness';

async function open(gymId: string) {
  mockSearchParams.current = { gymId };
  return render(<Harness><GymScreen /></Harness>);
}

beforeEach(() => jest.clearAllMocks());

it.each(['rock-on-cebu', 'siargao-climbing', 'climb-shack-lipa'])('shows the offline record for %s', async (id) => {
  const gym = ALL_GYMS.find((g) => g.id === id)!;
  const view = await open(id);
  expect(view.getByText(gym.name)).toBeTruthy();
  expect(view.getByText(gym.address)).toBeTruthy();
  expect(view.getByText(gym.description)).toBeTruthy();
  expect(view.getByText('Sources')).toBeTruthy();
  const expectedReviewed = GYMS.gyms.some((g) => g.id === id)
    ? GYMS.lastReviewed
    : PHILIPPINES.lastReviewed;
  expect(view.getByText(`Last reviewed ${expectedReviewed}`)).toBeTruthy();
  expect(view.getByTestId(`gym-detail-${id}`)).toHaveTextContent(gym.city.toUpperCase(), { exact: false });
  if (gym.status === 'unverified') expect(view.getByText('Unverified')).toBeTruthy();
  await fireEvent.press(view.getByTestId('sheet-close'));
  expect(mockRouter.back).toHaveBeenCalled();
});

it('handles a missing gym on a direct link with no back stack', async () => {
  mockRouter.canGoBack.mockReturnValueOnce(false);
  const view = await open('missing');
  expect(view.getByText('This gym is no longer in the directory.')).toBeTruthy();
  expect(view.queryByRole('link')).toBeNull();
  await fireEvent.press(view.getByTestId('sheet-close'));
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
});

it('supports Log session, Directions, copy address, user history, and deduplicates sources', async () => {
  mockSearchParams.current = { gymId: 'rock-on-cebu' };
  const view = await render(
    <Harness
      initialGymSessions={[
        {
          id: 'gs-1',
          gymId: 'rock-on-cebu',
          gymName: 'Rock On Boulder Gym',
          city: 'Cebu City',
          region: 'Central Visayas',
          dateIso: '2026-12-20',
          durationMinutes: 90,
          focus: 'training',
          disciplines: ['bouldering'],
          visibility: 'followers',
          createdAt: '2026-12-20T10:00:00Z',
          updatedAt: '2026-12-20T10:00:00Z',
        },
      ]}
    >
      <GymScreen />
    </Harness>,
  );

  expect(view.getByTestId('gym-user-activity')).toHaveTextContent('1 session logged', { exact: false });
  // rockon.ph is shown in Website channel and deduplicated out of Sources
  expect(view.getAllByText('rockon.ph')).toHaveLength(1);
  expect(view.getByText('epclimbing.com')).toBeTruthy();

  await fireEvent.press(view.getByTestId('gym-log-session'));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/entry/gym-session',
    params: { gymId: 'rock-on-cebu' },
  });

  await fireEvent.press(view.getByTestId('gym-directions'));
  expect(openURL).toHaveBeenCalledWith(expect.stringContaining(encodeURIComponent('Rock On Boulder Gym')));

  await fireEvent.press(view.getByTestId('gym-copy-address'));
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
    'Level 2, Ayala Malls Central Bloc, Cebu IT Park, Lahug, Cebu City',
  );
});
