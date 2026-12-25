import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { isRealDate } from '../../lib/dates';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
import { shiftIso } from '../ticks/dates';
import { typeDate } from './formState';

/** A typed YYYY-MM-DD date with 48dp previous and next day IconButtons. */
export function DateField({
  value,
  today,
  onChange,
  error,
}: {
  value: string;
  today: string;
  onChange: (next: string) => void;
  error?: string;
}) {
  const { colorScheme } = useTheme();
  const real = isRealDate(value);
  const step = (days: number, testID: string, label: string, disabled: boolean, Icon: typeof ChevronLeft) => (
    <Pressable
      testID={testID}
      onPress={() => onChange(shiftIso(value, days))}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.dim,
        pressed && { backgroundColor: colorScheme.surfaceContainerHighest },
      ]}
    >
      <Icon size={20} strokeWidth={1.75} color={colorScheme.onSurface} />
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.row,
          {
            backgroundColor: colorScheme.surfaceContainerHigh,
            borderColor: error ? colorScheme.error : colorScheme.outlineVariant,
          },
        ]}
      >
        {step(-1, 'date-prev', 'Previous day', !real, ChevronLeft)}
        <TextInput
          testID="date-input"
          value={value}
          onChangeText={(text) => onChange(typeDate(text))}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colorScheme.onSurfaceVariant}
          keyboardType="number-pad"
          underlineColorAndroid="transparent"
          cursorColor={colorScheme.primary}
          selectionColor={colorScheme.primary}
          accessibilityLabel="Date, year month day"
          style={[typography.gradeMono, styles.input, { color: colorScheme.onSurface }]}
        />
        {step(1, 'date-next', 'Next day', !real || value >= today, ChevronRight)}
      </View>
      {error ? (
        <Text testID="date-error" style={[m3Typography.bodySmall, { color: colorScheme.error }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.xs },
  row: {
    minHeight: TOUCH_TARGET_MIN + 2,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    ...m3Shape.medium,
    overflow: 'hidden',
  },
  button: {
    width: 52,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.35 },
  input: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    textAlign: 'center',
    padding: 0,
  },
});
