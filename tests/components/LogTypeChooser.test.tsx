import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { LogTypeChooserSheet } from '../../src/components/social/LogTypeChooserSheet';
import { Harness } from './harness';

describe('LogTypeChooserSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('routes separately to outdoor climbs, outdoor sessions, and indoor gym sessions', async () => {
    const view = await render(
      <Harness>
        <LogTypeChooserSheet onClose={jest.fn()} />
      </Harness>,
    );

    await fireEvent.press(view.getByTestId('choose-outdoor-climb'));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/entry/new', params: { type: 'climb' } });

    await fireEvent.press(view.getByTestId('choose-outdoor-session'));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/entry/new', params: { type: 'visit' } });

    await fireEvent.press(view.getByTestId('choose-indoor-gym'));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/entry/gym-session', params: undefined });
  });
});
