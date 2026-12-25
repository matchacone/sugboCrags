import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider, useTheme } from '../../src/theme/ThemeProvider';
import { m3Typography, themes } from '../../src/theme/tokens';
import { m3Shape } from '../../src/theme/shape';
import {
  ElevatedCard,
  FilledButton,
  FilledTonalButton,
  FilterChip,
  IconButton,
  M3Fab,
  OutlinedButton,
  OutlinedCard,
  StateView,
  TopAppBar,
} from '../../src/components/ui/M3';

let lastStatusBarStyle: string | undefined;
jest.mock('expo-status-bar', () => ({
  StatusBar: ({ style }: { style?: string }) => {
    lastStatusBarStyle = style;
    return null;
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
}));
jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

function M3Showcase({ onAction }: { onAction: (tag: string) => void }) {
  const { colorScheme, themeName, toggleTheme } = useTheme();
  return (
    <>
      <TopAppBar title="Material 3" subtitle={themeName} onBack={() => onAction('back')} />
      <Text testID="surface-lowest">{colorScheme.surfaceContainerLowest}</Text>
      <Text testID="surface-highest">{colorScheme.surfaceContainerHighest}</Text>
      <FilledButton testID="m3-filled" label="Primary CTA" onPress={() => onAction('filled')} />
      <FilledTonalButton testID="m3-tonal" label="Toggle theme" onPress={toggleTheme} />
      <OutlinedButton testID="m3-outlined" label="Secondary" onPress={() => onAction('outlined')} />
      <IconButton
        testID="m3-icon"
        accessibilityLabel="Inspect"
        icon={<Text>+</Text>}
        onPress={() => onAction('icon')}
      />
      <FilterChip
        testID="m3-chip"
        label="Sport"
        selected
        onPress={() => onAction('chip')}
      />
      <ElevatedCard testID="m3-elevated">
        <Text>Elevated</Text>
      </ElevatedCard>
      <OutlinedCard testID="m3-outlined-card">
        <Text>Outlined</Text>
      </OutlinedCard>
      <M3Fab
        testID="m3-fab"
        label="Log"
        accessibilityLabel="Log climb"
        icon={<Text>+</Text>}
        onPress={() => onAction('fab')}
      />
      <StateView
        testID="m3-empty"
        variant="empty"
        title="Nothing yet"
        description="Log your first send."
        actionLabel="Add climb"
        actionTestID="m3-empty-action"
        onAction={() => onAction('empty')}
      />
      <StateView
        testID="m3-error"
        variant="error"
        title="Load failed"
        description="Try again."
        actionLabel="Retry"
        actionTestID="m3-error-action"
        onAction={() => onAction('retry')}
      />
      <StateView testID="m3-loading" variant="loading" title="Loading..." />
    </>
  );
}

describe('Material Design 3 token system', () => {
  for (const tokens of Object.values(themes)) {
    it(`${tokens.name} provides full tonal surface hierarchy and WCAG AA contrast on M3 pairs`, () => {
      const c = tokens.m3;
      expect(new Set([
        c.surfaceContainerLowest,
        c.surfaceContainerLow,
        c.surfaceContainer,
        c.surfaceContainerHigh,
        c.surfaceContainerHighest,
      ]).size).toBe(5);

      const pairs: [string, string][] = [
        [c.onPrimary, c.primary],
        [c.onPrimaryContainer, c.primaryContainer],
        [c.onSecondaryContainer, c.secondaryContainer],
        [c.onTertiaryContainer, c.tertiaryContainer],
        [c.onErrorContainer, c.errorContainer],
        [c.onSurface, c.surface],
        [c.onSurfaceVariant, c.surfaceContainerLow],
        [c.inverseOnSurface, c.inverseSurface],
        [c.inversePrimary, c.inverseSurface],
      ];
      for (const [fg, bg] of pairs) {
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('defines complete M3 typography and continuous shape scales', () => {
    expect(Object.keys(m3Typography)).toEqual(
      expect.arrayContaining([
        'displayLarge',
        'headlineMedium',
        'titleLarge',
        'titleMedium',
        'bodyLarge',
        'bodyMedium',
        'labelLarge',
        'labelMedium',
        'labelSmall',
      ]),
    );
    for (const preset of Object.values(m3Shape)) {
      expect(preset.borderCurve).toBe('continuous');
    }
  });
});

describe('Material Design 3 UI primitives', () => {
  it('renders and handles interactions across dark and light themes', async () => {
    const calls: string[] = [];
    const view = await render(
      <ThemeProvider>
        <M3Showcase onAction={(tag) => calls.push(tag)} />
      </ThemeProvider>,
    );

    expect(view.getByTestId('surface-lowest')).toHaveTextContent('#060606');
    expect(view.getByTestId('m3-chip').props.accessibilityState).toEqual({
      selected: true,
      disabled: false,
    });

    await fireEvent.press(view.getByTestId('m3-filled'));
    await fireEvent.press(view.getByTestId('m3-outlined'));
    await fireEvent.press(view.getByTestId('m3-icon'));
    await fireEvent.press(view.getByTestId('m3-fab'));
    await fireEvent.press(view.getByTestId('m3-empty-action'));
    await fireEvent.press(view.getByTestId('m3-error-action'));
    await fireEvent.press(view.getByTestId('m3-tonal'));

    expect(calls).toEqual(['filled', 'outlined', 'icon', 'fab', 'empty', 'retry']);
    expect(view.getByTestId('surface-lowest')).toHaveTextContent('#F6F4EE');
  });

  it('ref-counts light status bar retainers across overlapping posters in light mode', async () => {
    const releases: (() => void)[] = [];
    function StatusBarProbe() {
      const { setThemeName, retainLightStatusBar } = useTheme();
      return (
        <>
          <FilledButton
            testID="set-light"
            label="Light"
            onPress={() => setThemeName('overcast-chalk')}
          />
          <FilledButton
            testID="retain-sb"
            label="Retain"
            onPress={() => {
              releases.push(retainLightStatusBar());
            }}
          />
          <FilledButton
            testID="release-sb"
            label="Release"
            onPress={() => {
              releases.shift()?.();
            }}
          />
        </>
      );
    }

    const view = await render(
      <ThemeProvider>
        <StatusBarProbe />
      </ThemeProvider>,
    );

    expect(lastStatusBarStyle).toBe('light');
    await fireEvent.press(view.getByTestId('set-light'));
    expect(lastStatusBarStyle).toBe('dark');

    // Two overlapping dark posters retain light status bar.
    await fireEvent.press(view.getByTestId('retain-sb'));
    await fireEvent.press(view.getByTestId('retain-sb'));
    expect(lastStatusBarStyle).toBe('light');

    // First poster blurs/releases -> status bar stays light for the second poster.
    await fireEvent.press(view.getByTestId('release-sb'));
    expect(lastStatusBarStyle).toBe('light');

    // Second poster releases -> status bar cleanly restores to dark for overcast-chalk.
    await fireEvent.press(view.getByTestId('release-sb'));
    expect(lastStatusBarStyle).toBe('dark');
  });
});
