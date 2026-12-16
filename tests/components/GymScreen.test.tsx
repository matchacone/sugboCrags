import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import GymScreen from '../../app/gym';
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
