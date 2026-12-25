import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { m3Shape, shape } from '../../theme/shape';

/**
 * Material Design 3 FilterChip.
 * 40dp visual height + 4dp vertical hitSlop guarantees a 48dp minimum touch target.
 */
export function Chip({
  label,
  selected,
  onPress,
  swatch,
  accessibilityLabel,
  testID,
  keepCase,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Small colour dot, e.g. the grade band colour. Never the only cue. */
  swatch?: string;
  accessibilityLabel?: string;
  testID?: string;
  /** Preserved for callers; M3 FilterChips keep natural casing by default. */
  keepCase?: boolean;
}) {
  const { colorScheme } = useTheme();

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hitSlop={HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: selected ? colorScheme.primary : colorScheme.outlineVariant,
          backgroundColor: selected
            ? colorScheme.primaryContainer
            : pressed
              ? colorScheme.surfaceContainerHigh
              : colorScheme.surfaceContainerLow,
        },
      ]}
    >
      {swatch ? (
        <View style={[styles.swatch, { backgroundColor: swatch }]} />
      ) : selected ? (
        <Check size={14} strokeWidth={2.2} color={colorScheme.onPrimaryContainer} />
      ) : null}
      <Text
        style={[
          m3Typography.labelMedium,
          keepCase && styles.keepCase,
          { color: selected ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const HIT_SLOP = { top: 4, bottom: 4 };

const styles = StyleSheet.create({
  keepCase: { textTransform: 'none' },
  chip: {
    minHeight: 40,
    minWidth: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    ...m3Shape.small,
    paddingHorizontal: primitives.spacing.md,
  },
  swatch: { width: 8, height: 8, ...shape.pill },
});
