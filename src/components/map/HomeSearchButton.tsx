import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Search } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Shape } from '../../theme/shape';
import { TOUCH_TARGET_MIN } from '../../theme/layout';

/** M3 tonal 48x48dp IconButton that opens PlaceSearch. */
export function HomeSearchButton({ onPress }: { onPress: () => void }) {
  const { colorScheme } = useTheme();
  return (
    <Pressable
      testID="home-search"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Search crags, gyms and routes"
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed
            ? colorScheme.surfaceContainerHighest
            : colorScheme.surfaceContainerHigh,
          borderColor: colorScheme.outlineVariant,
        },
      ]}
    >
      <Search size={18} strokeWidth={1.8} color={colorScheme.onSurface} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    ...m3Shape.full,
  },
});
