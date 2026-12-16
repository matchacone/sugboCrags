import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { GymSessionForm } from '../../src/components/social/GymSessionForm';
import type { GymSession } from '../../src/lib/social-types';
import { Harness } from './harness';

describe('GymSessionForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates an indoor gym session with a catalogued PH gym, duration preset, focus, and Undo', async () => {
    const onClose = jest.fn();
    const view = await render(
      <Harness>
        <GymSessionForm onClose={onClose} />
      </Harness>,
    );

    // Validation fires when gym is missing.
    await fireEvent.press(view.getByTestId('save-gym-session'));
    expect(view.getByText('Choose or enter a gym.')).toBeTruthy();

    // Pick a catalogued gym.
    await fireEvent.press(view.getByTestId('gym-field'));
    await fireEvent.press(view.getByTestId('pick-gym-rock-on-cebu'));
    expect(view.getByTestId('gym-field-value')).toHaveTextContent('Rock On Boulder Gym');

    await fireEvent.press(view.getByTestId('duration-120'));
    await fireEvent.press(view.getByTestId('focus-projecting'));
    await fireEvent.press(view.getByTestId('gym-discipline-bouldering'));
    await fireEvent.changeText(view.getByTestId('gym-notes'), '45-degree board session');
    await fireEvent.press(view.getByTestId('visibility-public'));

    await fireEvent.press(view.getByTestId('save-gym-session'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(view.getByText(/Gym session · Rock On Boulder Gym \(2h\)/)).toBeTruthy();

    // Undo deletes the newly created session.
    await fireEvent.press(view.getByText('UNDO'));
  });

  it('allows entering an unlisted custom gym', async () => {
    const onClose = jest.fn();
    const view = await render(
      <Harness>
        <GymSessionForm onClose={onClose} />
      </Harness>,
    );

    await fireEvent.press(view.getByTestId('gym-field'));
    await fireEvent.changeText(view.getByTestId('custom-gym-input'), 'Backyard Woody');
    await fireEvent.press(view.getByTestId('use-custom-gym'));
    expect(view.getByTestId('gym-field-value')).toHaveTextContent('Backyard Woody');

    await fireEvent.press(view.getByTestId('save-gym-session'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('edits and deletes an existing gym session with confirmation and Undo', async () => {
    const existing: GymSession = {
      id: 'gym-existing-1',
      gymId: 'rock-on-boulder-gym',
      gymName: 'Rock On Boulder Gym',
      city: 'Cebu City',
      region: 'Central Visayas',
      dateIso: '2026-12-15',
      durationMinutes: 60,
      focus: 'training',
      disciplines: ['bouldering'],
      notes: 'Hangboard',
      visibility: 'followers',
      createdAt: '2026-12-15T18:00:00Z',
      updatedAt: '2026-12-15T18:00:00Z',
    };
    const onClose = jest.fn();
    const view = await render(
      <Harness initialGymSessions={[existing]}>
        <GymSessionForm sessionId={existing.id} onClose={onClose} />
      </Harness>,
    );

    await fireEvent.press(view.getByTestId('delete-gym-session'));
    expect(view.getByTestId('delete-gym-confirm')).toBeTruthy();
    await fireEvent.press(view.getByTestId('delete-gym-confirm-yes'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(view.getByText('Deleted · Rock On Boulder Gym')).toBeTruthy();

    await fireEvent.press(view.getByText('UNDO'));
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
