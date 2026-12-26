import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { FeedScreen } from '../../src/components/social/FeedScreen';
import type { GymSession } from '../../src/lib/social-types';
import { Harness } from './harness';

const viewerGym: GymSession = {
  id: 'viewer-gym-1',
  gymId: 'rock-on-cebu',
  gymName: 'Rock On Boulder Gym',
  city: 'Cebu City',
  region: 'Central Visayas',
  dateIso: '2026-12-16',
  durationMinutes: 90,
  focus: 'hard-climbing',
  disciplines: ['bouldering'],
  notes: 'Limit boulders',
  visibility: 'followers',
  createdAt: '2026-12-16T20:00:00Z',
  updatedAt: '2026-12-16T20:00:00Z',
};

describe('FeedScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows only your own logs, with no social actions', async () => {
    const view = await render(
      <Harness initialGymSessions={[viewerGym]}>
        <FeedScreen showBack />
      </Harness>,
    );

    expect(view.getAllByTestId(/^activity-card-/)).toHaveLength(1);
    expect(view.queryAllByRole('tab')).toHaveLength(0);
    expect(view.queryByTestId('open-climbers')).toBeNull();
    expect(view.queryByTestId(/^kudo-btn-/)).toBeNull();
    expect(view.queryByTestId(/^comment-btn-/)).toBeNull();
    expect(view.queryByTestId(/^activity-author-/)).toBeNull();

    await fireEvent.press(view.getByTestId('activity-card-local-gym:viewer-gym-1'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/activity/[activityId]',
      params: { activityId: 'local-gym:viewer-gym-1' },
    });
  });

  it('is empty for a new climber and opens the Log chooser', async () => {
    const view = await render(
      <Harness>
        <FeedScreen />
      </Harness>,
    );

    expect(view.getByText('No activity yet')).toBeTruthy();
    expect(view.queryByTestId(/^activity-card-/)).toBeNull();

    await fireEvent.press(view.getByTestId('open-log-chooser'));
    expect(mockRouter.push).toHaveBeenCalledWith('/entry/choose');
  });
});
