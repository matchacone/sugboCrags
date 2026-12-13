import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import SettingsScreen from '../../app/settings';
import LogbookScreen from '../../app/(tabs)/logbook';
import { Harness } from './harness';

const showSettings = () =>
  render(
    <Harness>
      <SettingsScreen />
    </Harness>,
  );

describe('Settings & Safety sheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('switches theme and grade system from Preferences & Grades', async () => {
    const { getByTestId } = await showSettings();

    expect(getByTestId('theme-canopy-dark').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(getByTestId('theme-overcast-chalk'));
    expect(getByTestId('theme-overcast-chalk').props.accessibilityState.selected).toBe(true);

    expect(getByTestId('system-FR').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(getByTestId('system-YDS'));
    expect(getByTestId('system-YDS').props.accessibilityState.selected).toBe(true);
  });

  it('expands Emergency, Top Anchors, and Credits & Support sections', async () => {
    const { getByTestId, getByText, queryByTestId, getAllByText } = await showSettings();

    expect(getByText('Tap to dial')).toBeTruthy();
    expect(queryByTestId('contact-national-911')).toBeNull();
    await fireEvent.press(getByTestId('settings-emergency-toggle'));
    expect(getByTestId('contact-national-911')).toBeTruthy();

    expect(queryByTestId('anchor-diagram-maillon')).toBeNull();
    await fireEvent.press(getByTestId('settings-anchors-toggle'));
    expect(getByTestId('anchor-diagram-maillon')).toBeTruthy();
    expect(getByTestId('anchor-diagram-sling')).toBeTruthy();

    await fireEvent.press(getByTestId('settings-credits-toggle'));
    expect(getAllByText(/Cebu Rock Climbing Community/).length).toBeGreaterThan(0);
    await fireEvent.press(getByTestId('copy-gcash-mobile'));
    expect(Clipboard.setStringAsync).toHaveBeenCalled();
    expect(getByText('Copied GCash Mobile')).toBeTruthy();
  });

  it('shows an error toast when copying a donation channel fails', async () => {
    (Clipboard.setStringAsync as jest.Mock).mockRejectedValueOnce(new Error('clipboard unavailable'));
    const { getByTestId, getByText, queryByText } = await showSettings();

    await fireEvent.press(getByTestId('settings-credits-toggle'));
    await fireEvent.press(getByTestId('copy-gcash-mobile'));
    expect(getByText('Could not copy GCash Mobile')).toBeTruthy();
    expect(queryByText('Copied GCash Mobile')).toBeNull();
  });

  it('opens from the Logbook Settings button', async () => {
    const { getByTestId } = await render(
      <Harness>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('open-settings'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings');
  });
});
