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

  it('renders All and Following tabs in order, filters cleanly, and toggles kudos', async () => {
    const view = await render(
      <Harness initialGymSessions={[viewerGym]}>
        <FeedScreen showBack />
      </Harness>,
    );

    // Only All and Following tabs exist, in that order.
    const tabs = view.getAllByRole('tab');
    expect(tabs.map((t) => t.props.testID)).toEqual(['feed-filter-all', 'feed-filter-following']);
    expect(view.queryByTestId('feed-filter-outdoor')).toBeNull();
    expect(view.queryByTestId('feed-filter-indoor')).toBeNull();

    // All tab (default) shows followed, unfollowed, and viewer's own gym session.
    expect(view.getByTestId('activity-card-mock-act-1')).toBeTruthy();
    expect(view.getByTestId('activity-card-local-gym:viewer-gym-1')).toBeTruthy();
    expect(view.getByTestId('activity-card-mock-act-4')).toBeTruthy(); // unfollowed Bea

    // Toggle kudo on Mika's post.
    expect(view.getByTestId('kudo-count-mock-act-1')).toHaveTextContent('11');
    await fireEvent.press(view.getByTestId('kudo-btn-mock-act-1'));
    expect(view.getByTestId('kudo-count-mock-act-1')).toHaveTextContent('12');

    // Filter to Following hides unfollowed Bea's post while keeping followed & viewer logs.
    await fireEvent.press(view.getByTestId('feed-filter-following'));
    expect(view.getByTestId('activity-card-mock-act-1')).toBeTruthy();
    expect(view.getByTestId('activity-card-local-gym:viewer-gym-1')).toBeTruthy();
    expect(view.queryByTestId('activity-card-mock-act-4')).toBeNull();
  });

  it('navigates to Activity Detail, Climber Profile, Find Climbers, and Log Chooser', async () => {
    const view = await render(
      <Harness>
        <FeedScreen />
      </Harness>,
    );

    await fireEvent.press(view.getByTestId('activity-card-mock-act-1'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/activity/[activityId]',
      params: { activityId: 'mock-act-1' },
    });

    await fireEvent.press(view.getByTestId('activity-author-mock-act-1'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/climber/[handle]',
      params: { handle: 'mika_cebu' },
    });

    await fireEvent.press(view.getByTestId('open-climbers'));
    expect(mockRouter.push).toHaveBeenCalledWith('/climbers');

    await fireEvent.press(view.getByTestId('open-log-chooser'));
    expect(mockRouter.push).toHaveBeenCalledWith('/entry/choose');
  });
});
