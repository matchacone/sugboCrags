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

  it('renders outdoor & indoor activities, filters cleanly, and toggles kudos', async () => {
    const view = await render(
      <Harness initialGymSessions={[viewerGym]}>
        <FeedScreen showBack />
      </Harness>,
    );

    // Following tab shows followed climbers + viewer's own gym session.
    expect(view.getByTestId('activity-card-mock-act-1')).toBeTruthy();
    expect(view.getByTestId('activity-card-local-gym:viewer-gym-1')).toBeTruthy();
    expect(view.queryByTestId('activity-card-mock-act-4')).toBeNull(); // unfollowed Bea

    // Toggle kudo on Mika's post.
    expect(view.getByTestId('kudo-count-mock-act-1')).toHaveTextContent('11');
    await fireEvent.press(view.getByTestId('kudo-btn-mock-act-1'));
    expect(view.getByTestId('kudo-count-mock-act-1')).toHaveTextContent('12');

    // Filter to All reveals Bea's post.
    await fireEvent.press(view.getByTestId('feed-filter-all'));
    expect(view.getByTestId('activity-card-mock-act-4')).toBeTruthy();

    // Filter to Indoor hides outdoor posts.
    await fireEvent.press(view.getByTestId('feed-filter-indoor'));
    expect(view.queryByTestId('activity-card-mock-act-1')).toBeNull();
    expect(view.getByTestId('activity-card-mock-act-2')).toBeTruthy();

    // Filter to Outdoor hides indoor posts.
    await fireEvent.press(view.getByTestId('feed-filter-outdoor'));
    expect(view.getByTestId('activity-card-mock-act-1')).toBeTruthy();
    expect(view.queryByTestId('activity-card-mock-act-2')).toBeNull();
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
