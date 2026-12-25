import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { List, Map as MapIcon } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives } from '../../theme/tokens';

export type HomeViewMode = 'map' | 'list';

export interface HomeModeToggleProps {
  mode: HomeViewMode;
  onChange: (next: HomeViewMode) => void;
  onDarkPoster?: boolean;
  /** Omit the outer hairline border when already hosted inside an elevated container. */
  borderless?: boolean;
}

const HIT_SLOP = { top: 4, bottom: 4 };

/** Material Design 3 segmented Map / List switcher with >= 48dp effective touch targets. */
export function HomeModeToggle({
  mode,
  onChange,
  onDarkPoster = false,
  borderless = false,
}: HomeModeToggleProps) {
  const { colorScheme } = useTheme();

  const borderColor = onDarkPoster ? colorScheme.posterOutline : colorScheme.outlineVariant;
  const activeBg = onDarkPoster ? colorScheme.posterSurfaceActive : colorScheme.primaryContainer;
  const activeText = onDarkPoster ? colorScheme.onPoster : colorScheme.onPrimaryContainer;
  const inactiveText = onDarkPoster ? colorScheme.onPosterVariant : colorScheme.onSurfaceVariant;

  return (
    <View
      style={[
        styles.track,
        !borderless && {
          borderWidth: 1,
          borderColor,
          backgroundColor: onDarkPoster ? colorScheme.posterSurface : colorScheme.surfaceContainerHigh,
        },
      ]}
      accessibilityRole="tablist"
    >
      <Pressable
        testID="home-mode-map"
        accessibilityRole="button"
        accessibilityLabel="Map view"
        accessibilityState={{ selected: mode === 'map' }}
        hitSlop={HIT_SLOP}
        onPress={() => onChange('map')}
        style={[
          styles.segment,
          mode === 'map' && { backgroundColor: activeBg },
        ]}
      >
        <MapIcon
          size={15}
          strokeWidth={1.8}
          color={mode === 'map' ? activeText : inactiveText}
        />
        <Text
          style={[
            m3Typography.labelMedium,
            { color: mode === 'map' ? activeText : inactiveText },
          ]}
        >
          Map
        </Text>
      </Pressable>

      <Pressable
        testID="home-mode-list"
        accessibilityRole="button"
        accessibilityLabel="List view"
        accessibilityState={{ selected: mode === 'list' }}
        hitSlop={HIT_SLOP}
        onPress={() => onChange('list')}
        style={[
          styles.segment,
          mode === 'list' && { backgroundColor: activeBg },
        ]}
      >
        <List
          size={15}
          strokeWidth={1.8}
          color={mode === 'list' ? activeText : inactiveText}
        />
        <Text
          style={[
            m3Typography.labelMedium,
            { color: mode === 'list' ? activeText : inactiveText },
          ]}
        >
          List
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: primitives.spacing.xs,
    gap: 2,
    ...m3Shape.full,
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: primitives.spacing.md,
    ...m3Shape.full,
  },
});
