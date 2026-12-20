import React from 'react';
import { AccessibilityInfo, Platform, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider, useTheme } from '../../src/theme/ThemeProvider';
import { InstrumentButton, PrimaryButton, UndoToast } from '../../src/components/ui/Primitives';

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

function Harness() {
  const { scrollRate, themeName, tokens, toggleTheme, gradeSystem, setGradeSystem, showToast } =
    useTheme();

  return (
    <>
      <Text testID="scroll-rate">{scrollRate}</Text>
      <Text testID="theme-name">{themeName}</Text>
      <Text testID="canvas-bg">{tokens.bg.canvas}</Text>
      <Text testID="grade-system">{gradeSystem}</Text>
      <InstrumentButton label="Toggle theme" onPress={toggleTheme} testID="btn-theme" />
      <InstrumentButton
        label="Set YDS"
        onPress={() => setGradeSystem('YDS')}
        testID="btn-yds"
      />
      <PrimaryButton
        label="Log ascent"
        onPress={() => showToast({ message: 'Saved Jack Sparrow', onUndo: () => {} })}
        testID="btn-toast"
      />
      <UndoToast />
    </>
  );
}

describe('ThemeProvider & UI Primitives', () => {
  it('defaults to canopy-dark (#0A0A0A) and flips cleanly to overcast-chalk (#E8E6DF)', async () => {
    const { getByTestId } = await render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>,
    );

    expect(getByTestId('theme-name').props.children).toBe('canopy-dark');
    expect(getByTestId('canvas-bg').props.children).toBe('#0A0A0A');

    await fireEvent.press(getByTestId('btn-theme'));

    expect(getByTestId('theme-name').props.children).toBe('overcast-chalk');
    expect(getByTestId('canvas-bg').props.children).toBe('#E8E6DF');
  });

  it('switches global grade system and shows/dismisses UndoToast', async () => {
    const { getByTestId, getByText, queryByText } = await render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>,
    );

    expect(getByTestId('grade-system').props.children).toBe('FR');
    await fireEvent.press(getByTestId('btn-yds'));
    expect(getByTestId('grade-system').props.children).toBe('YDS');

    await fireEvent.press(getByTestId('btn-toast'));
    expect(getByText('Saved Jack Sparrow')).toBeTruthy();

    await fireEvent.press(getByText('UNDO'));
    expect(queryByText('Saved Jack Sparrow')).toBeNull();
  });
});

it('respects live Reduce Motion changes even when the initial preference arrives late', async () => {
  let resolveInitial!: (enabled: boolean) => void;
  const initial = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockReturnValueOnce(new Promise<boolean>((resolve) => { resolveInitial = resolve; }));
  const listener = jest.spyOn(AccessibilityInfo, 'addEventListener').mockClear();
  try {
    const view = await render(<ThemeProvider><Harness /></ThemeProvider>);
    const change = listener.mock.calls.filter(([event]) => event === 'reduceMotionChanged').at(-1)![1] as (enabled: boolean) => void;
    expect(view.getByTestId('scroll-rate')).toHaveTextContent('normal');
    await act(async () => { change(false); });
    const expected = Platform.OS === 'android' ? '0.989' : '0.9983';
    expect(view.getByTestId('scroll-rate')).toHaveTextContent(expected);
    await act(async () => { resolveInitial(true); });
    expect(view.getByTestId('scroll-rate')).toHaveTextContent(expected);
    await act(async () => { change(true); });
    expect(view.getByTestId('scroll-rate')).toHaveTextContent('normal');
    await view.unmount();
  } finally {
    initial.mockRestore();
    listener.mockRestore();
  }
});
