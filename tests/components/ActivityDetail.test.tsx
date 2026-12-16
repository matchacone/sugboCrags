import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import ActivityDetailScreen from '../../app/activity/[activityId]';
import { Harness } from './harness';

describe('ActivityDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams.current = { activityId: 'mock-act-1' };
  });

  it('displays outdoor sends, toggles kudos, and posts a new comment', async () => {
    const view = await render(
      <Harness>
        <ActivityDetailScreen />
      </Harness>,
    );

    expect(view.getByText('Afternoon shade at Area 5')).toBeTruthy();
    expect(view.getByText('Jack Sparrow')).toBeTruthy();
    expect(view.getByText('COMMENTS (2)')).toBeTruthy();

    await fireEvent.press(view.getByTestId('detail-kudo-btn'));
    expect(view.getByText('Kudos · 12')).toBeTruthy();

    await fireEvent.changeText(view.getByTestId('comment-input'), 'Strong send!');
    await fireEvent.press(view.getByTestId('comment-post-btn'));
    expect(view.getByText('COMMENTS (3)')).toBeTruthy();
    expect(view.getByText('Strong send!')).toBeTruthy();
  });

  it('allows reporting and blocking another climber', async () => {
    const view = await render(
      <Harness>
        <ActivityDetailScreen />
      </Harness>,
    );

    await fireEvent.press(view.getByTestId('detail-report-btn'));
    expect(view.getByText('Report submitted.')).toBeTruthy();

    await fireEvent.press(view.getByTestId('detail-block-btn'));
    expect(view.getByTestId('block-confirm')).toBeTruthy();
    await fireEvent.press(view.getByTestId('block-confirm-yes'));
    expect(mockRouter.dismiss).toHaveBeenCalledTimes(1);
  });
});
