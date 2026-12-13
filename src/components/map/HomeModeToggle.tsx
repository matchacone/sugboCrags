import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { List, Map as MapIcon } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { concentric, shape } from '../../theme/shape';
import { primitives, typography } from '../../theme/tokens';

export type HomeViewMode = 'map' | 'list';

export interface HomeModeToggleProps {
  mode: HomeViewMode;
  onChange: (next: HomeViewMode) => void;
  onDarkPoster?: boolean;
  /** Omit the outer hairline border when already hosted inside GlassSurface. */
  borderless?: boolean;
}

const HIT_SLOP = { top: 6, bottom: 6 };
const INNER_RADIUS = concentric(shape.control.borderRadius, 3);

/** Segmented Map / List switcher for the Crags Home header. */
export function HomeModeToggle({
  mode,
  onChange,
  onDarkPoster = false,
  borderless = false,
}: HomeModeToggleProps) {
  const { tokens } = useTheme();

  const borderColor = onDarkPoster ? 'rgba(242, 242, 240, 0.28)' : tokens.border.strong;
  const activeBg = onDarkPoster ? 'rgba(242, 242, 240, 0.16)' : tokens.bg.surfaceRaised;
  const activeText = onDarkPoster ? primitives.chalk[100] : tokens.text.primary;
  const inactiveText = onDarkPoster ? primitives.chalk[200] : tokens.text.secondary;

  return (
    <View
      style={[
        styles.track,
        shape.control,
        !borderless && { borderWidth: 1, borderColor },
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
          INNER_RADIUS,
          mode === 'map' && { backgroundColor: activeBg },
        ]}
      >
        <MapIcon
          size={13}
          strokeWidth={1.6}
          color={mode === 'map' ? activeText : inactiveText}
        />
        <Text
          style={[
            typography.microLabel,
            { color: mode === 'map' ? activeText : inactiveText },
          ]}
        >
          MAP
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
          INNER_RADIUS,
          mode === 'list' && { backgroundColor: activeBg },
        ]}
      >
        <List
          size={13}
          strokeWidth={1.6}
          color={mode === 'list' ? activeText : inactiveText}
        />
        <Text
          style={[
            typography.microLabel,
            { color: mode === 'list' ? activeText : inactiveText },
          ]}
        >
          LIST
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    gap: 2,
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 10,
  },
});
