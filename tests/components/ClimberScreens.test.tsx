import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import LogbookScreen from '../../app/(tabs)/logbook';
import ClimberProfileScreen from '../../app/climber/[handle]';
import ClimbersDirectoryScreen from '../../app/climbers';
import type { GymSession } from '../../src/lib/social-types';
import { Harness } from './harness';

const gymSession: GymSession = {
  id: 'gym-1',
  gymId: 'rock-on-cebu',
  gymName: 'Rock On Boulder Gym',
  city: 'Cebu City',
  region: 'Central Visayas',
  dateIso: '2026-12-16',
  durationMinutes: 90,
  focus: 'projecting',
  disciplines: ['bouldering'],
  notes: 'Board climbs',
  visibility: 'followers',
  createdAt: '2026-12-16T18:00:00Z',
  updatedAt: '2026-12-16T18:00:00Z',
};

describe('Climbers & Profile screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams.current = {};
  });

  it('searches climbers and toggles follow in ClimbersDirectoryScreen', async () => {
    const view = await render(
      <Harness>
        <ClimbersDirectoryScreen />
      </Harness>,
    );

    await fireEvent.changeText(view.getByTestId('climbers-search'), 'bea');
    expect(view.getByTestId('climber-row-bea_davao')).toBeTruthy();
    expect(view.queryByTestId('climber-row-mika_cebu')).toBeNull();

    expect(view.getByTestId('follow-btn-bea_davao')).toHaveTextContent('Follow');
    await fireEvent.press(view.getByTestId('follow-btn-bea_davao'));
    expect(view.getByTestId('follow-btn-bea_davao')).toHaveTextContent('Following');
  });

  it('renders another climber profile with follow toggle and activities', async () => {
    mockSearchParams.current = { handle: 'mika_cebu' };
    const view = await render(
      <Harness>
        <ClimberProfileScreen />
      </Harness>,
    );

    expect(view.getAllByText('Mika Santos').length).toBeGreaterThan(0);
    expect(view.getByTestId('activity-card-mock-act-1')).toBeTruthy();
    await fireEvent.press(view.getByTestId('follow-toggle-btn'));
    expect(view.getByTestId('follow-toggle-btn')).toHaveTextContent('Follow');
  });

  it('shows Personal Profile header, Gym tab, and Log/Settings actions on LogbookScreen', async () => {
    const view = await render(
      <Harness initialGymSessions={[gymSession]}>
        <LogbookScreen />
      </Harness>,
    );

    expect(view.getByTestId('profile-stats-strip')).toHaveTextContent('1 indoor · 1 day');

    await fireEvent.press(view.getByTestId('view-activity'));
    expect(view.getByTestId('activity-card-local-gym:gym-1')).toBeTruthy();
    await fireEvent.press(view.getByTestId('profile-activity-filter-private'));
    expect(view.queryByTestId('activity-card-local-gym:gym-1')).toBeNull();
    expect(view.getByTestId('profile-activity-reset')).toBeTruthy();
    await fireEvent.press(view.getByTestId('profile-activity-reset'));
    expect(view.getByTestId('activity-card-local-gym:gym-1')).toBeTruthy();

    await fireEvent.press(view.getByTestId('view-gym'));
    expect(view.getByTestId('gym-session-row-gym-1')).toBeTruthy();
    expect(view.getByText('Rock On Boulder Gym')).toBeTruthy();

    await fireEvent.press(view.getByTestId('edit-profile-btn'));
    await fireEvent.changeText(view.getByTestId('edit-profile-name'), 'Ace Climber');
    await fireEvent.press(view.getByTestId('save-profile-btn'));
    expect(view.getByText('Ace Climber')).toBeTruthy();

    expect(view.queryByTestId('open-log-chooser')).toBeNull();
    await fireEvent.press(view.getByTestId('view-ticks'));
    await fireEvent.press(view.getByTestId('open-log-chooser'));
    expect(mockRouter.push).toHaveBeenCalledWith('/entry/choose');
    await fireEvent.press(view.getByTestId('open-settings'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings');
  });
});
