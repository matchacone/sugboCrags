import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import ActivityDetailScreen from '../../app/activity/[activityId]';
import { useAppState } from '../../src/state/AppState';
import { Harness } from './harness';

describe('ActivityDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams.current = { activityId: 'local-session:gone' };
  });

  it('says an activity that no longer exists is gone', async () => {
    const view = await render(
      <Harness>
        <ActivityDetailScreen />
      </Harness>,
    );

    expect(view.getByText('This activity is no longer available.')).toBeTruthy();
  });

  it('supports editing, changing visibility, and deleting own outdoor session with Undo', async () => {
    const visit = {
      id: 'sess-1',
      cragId: 'cantabaco',
      cragName: 'Cantabaco',
      region: 'Central Visayas' as const,
      dateIso: '2026-12-12',
      title: 'Morning session',
      notes: 'Good friction',
      visibility: 'followers' as const,
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-12T08:00:00.000Z',
    };
    mockSearchParams.current = { activityId: 'local-session:sess-1' };
    const view = await render(
      <Harness initialJournal={{ sessions: [visit], climbs: [], logs: [], projectMarks: [] }}>
        <ActivityDetailScreen />
      </Harness>,
    );

    for (const id of ['detail-kudo-btn', 'detail-report-btn', 'detail-block-btn', 'comment-input']) {
      expect(view.queryByTestId(id)).toBeNull();
    }

    await fireEvent.press(view.getByTestId('detail-edit-btn'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/entry/[entryId]',
      params: { entryId: 'sess-1', type: 'visit' },
    });

    await fireEvent.press(view.getByTestId('detail-visibility-btn'));
    await fireEvent.press(view.getByTestId('visibility-private'));
    expect(view.getByTestId('detail-visibility-btn')).toHaveTextContent('Visibility · private');

    await fireEvent.press(view.getByTestId('detail-delete-btn'));
    expect(view.getByTestId('delete-confirm')).toBeTruthy();
    await fireEvent.press(view.getByTestId('delete-confirm-yes'));
    expect(mockRouter.dismiss).toHaveBeenCalledTimes(1);
  });

  it('preserves gym session city when updating visibility from Activity Detail', async () => {
    const gymSession = {
      id: 'gym-vis-1',
      gymId: 'rock-on-boulder-gym',
      gymName: 'Rock On Boulder Gym',
      city: 'Cebu City',
      region: 'Central Visayas' as const,
      dateIso: '2026-12-18',
      durationMinutes: 90,
      focus: 'training' as const,
      disciplines: ['bouldering' as const],
      notes: 'Circuit laps',
      visibility: 'followers' as const,
      createdAt: '2026-12-18T10:00:00.000Z',
      updatedAt: '2026-12-18T10:00:00.000Z',
    };
    let latestCity: string | undefined;
    function Spy() {
      const { gymSessions } = useAppState();
      latestCity = gymSessions[0]?.city;
      return null;
    }
    mockSearchParams.current = { activityId: 'local-gym:gym-vis-1' };
    const view = await render(
      <Harness initialGymSessions={[gymSession]}>
        <Spy />
        <ActivityDetailScreen />
      </Harness>,
    );

    await fireEvent.press(view.getByTestId('detail-visibility-btn'));
    await fireEvent.press(view.getByTestId('visibility-public'));
    expect(view.getByTestId('detail-visibility-btn')).toHaveTextContent('Visibility · public');
    expect(latestCity).toBe('Cebu City');
  });
});
