import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { shape } from '../../theme/shape';

/** Toggle chip in the instrument-label style. 40pt tall plus hit slop for a 48pt target. */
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
  /** Small colour square, e.g. the grade band colour. Never the only cue. */
  swatch?: string;
  accessibilityLabel?: string;
  testID?: string;
  /** Grades are case-sensitive (6a ≠ 6A): don't uppercase them. */
  keepCase?: boolean;
}) {
  const { tokens } = useTheme();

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
          borderColor: selected ? tokens.text.primary : tokens.border.strong,
          backgroundColor: selected || pressed ? tokens.bg.surfaceRaised : 'transparent',
        },
      ]}
    >
      {swatch ? <View style={[styles.swatch, { backgroundColor: swatch }]} /> : null}
      <Text
        style={[
          typography.microLabel,
          keepCase && styles.keepCase,
          { color: selected ? tokens.text.primary : tokens.text.secondary },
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
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    ...shape.control,
    paddingHorizontal: primitives.spacing.md,
  },
  swatch: { width: 8, height: 8, ...shape.hairline },
});
