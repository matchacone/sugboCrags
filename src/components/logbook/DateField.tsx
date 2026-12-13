import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { isRealDate } from '../../lib/dates';
import { useTheme } from '../../theme/ThemeProvider';
import { concentric, radius, shape } from '../../theme/shape';
import { primitives, typography } from '../../theme/tokens';
import { shiftIso } from '../ticks/dates';
import { typeDate } from './formState';

/** A typed YYYY-MM-DD date with previous and next day buttons. */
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
  const { tokens } = useTheme();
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
        pressed && { backgroundColor: tokens.bg.surfaceRaised },
      ]}
    >
      <Icon size={20} strokeWidth={1.5} color={tokens.text.primary} />
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <View style={[styles.row, { borderColor: error ? tokens.accent.alert : tokens.border.strong }]}>
        {step(-1, 'date-prev', 'Previous day', !real, ChevronLeft)}
        <TextInput
          testID="date-input"
          value={value}
          onChangeText={(text) => onChange(typeDate(text))}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={tokens.text.secondary}
          keyboardType="number-pad"
          underlineColorAndroid="transparent"
          cursorColor={tokens.accent.primary}
          selectionColor={tokens.accent.primary}
          accessibilityLabel="Date, year month day"
          style={[typography.gradeMono, styles.input, { color: tokens.text.primary }]}
        />
        {step(1, 'date-next', 'Next day', !real || value >= today, ChevronRight)}
      </View>
      {error ? (
        <Text testID="date-error" style={[typography.specMono, { color: tokens.accent.alert }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.sm },
  row: { height: 48, flexDirection: 'row', alignItems: 'center', borderWidth: 1, ...shape.control },
  // Inside the 1px border of the row.
  button: { width: 56, height: 46, alignItems: 'center', justifyContent: 'center', ...concentric(radius.control, 1) },
  dim: { opacity: 0.3 },
  input: { flex: 1, height: 46, textAlign: 'center', padding: 0 },
});
