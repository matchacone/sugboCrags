import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives } from '../../theme/tokens';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
import { InstrumentButton } from '../ui/Primitives';

export function Field({ label, error, errorId, children }: {
  label: string;
  error?: string;
  errorId?: string;
  children: React.ReactNode;
}) {
  const { colorScheme } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>{label}</Text>
      {children}
      {error ? (
        <Text testID={errorId} style={[m3Typography.bodySmall, { color: colorScheme.error }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export const ChipWrap = ({ children }: { children: React.ReactNode }) => <View style={styles.chips}>{children}</View>;

export function Input({ label, multiline, ...props }: TextInputProps & { label: string }) {
  const { colorScheme } = useTheme();
  return (
    // The border sits on a wrapper: a bordered TextInput keeps Android's focus underline.
    <View
      style={[
        styles.box,
        {
          borderColor: colorScheme.outlineVariant,
          backgroundColor: colorScheme.surfaceContainerHigh,
        },
      ]}
    >
      <TextInput
        {...props}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={colorScheme.onSurfaceVariant}
        underlineColorAndroid="transparent"
        cursorColor={colorScheme.primary}
        selectionColor={colorScheme.primary}
        style={[m3Typography.bodyLarge, styles.input, multiline && styles.multiline, { color: colorScheme.onSurface }]}
      />
    </View>
  );
}

/** A field that opens a list to choose from. */
export function PickerField({ testID, value, placeholder, label, onPress, invalid }: {
  testID: string;
  value?: string;
  placeholder: string;
  label: string;
  onPress: () => void;
  invalid?: boolean;
}) {
  const { colorScheme } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}. Change` : placeholder}
      style={({ pressed }) => [
        styles.box,
        styles.pickRow,
        {
          borderColor: invalid ? colorScheme.error : colorScheme.outlineVariant,
          backgroundColor: pressed
            ? colorScheme.surfaceContainerHighest
            : colorScheme.surfaceContainerHigh,
        },
      ]}
    >
      <Text
        testID={`${testID}-value`}
        style={[
          m3Typography.bodyLarge,
          styles.pickText,
          { color: value ? colorScheme.onSurface : colorScheme.onSurfaceVariant },
        ]}
      >
        {value ?? placeholder}
      </Text>
      <ChevronRight size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
    </Pressable>
  );
}

export function Confirm({ question, detail, keep, yes, onKeep, onYes, testID = 'confirm' }: {
  question: string;
  detail?: string;
  keep: string;
  yes: string;
  onKeep: () => void;
  onYes: () => void;
  testID?: string;
}) {
  const { colorScheme } = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[
        styles.confirm,
        {
          backgroundColor: colorScheme.surfaceContainer,
          borderColor: colorScheme.outlineVariant,
        },
      ]}
    >
      <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>{question}</Text>
      {detail ? <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>{detail}</Text> : null}
      <View style={styles.confirmButtons}>
        <InstrumentButton testID={`${testID}-keep`} label={keep} onPress={onKeep} style={styles.confirmButton} />
        <InstrumentButton testID={`${testID}-yes`} label={yes} onPress={onYes} style={styles.confirmButton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: primitives.spacing.lg, gap: primitives.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
  box: { borderWidth: 1, ...m3Shape.medium },
  input: { minHeight: TOUCH_TARGET_MIN, paddingHorizontal: primitives.spacing.lg },
  multiline: { minHeight: 96, paddingVertical: primitives.spacing.md },
  pickRow: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
  },
  pickText: { flex: 1 },
  confirm: {
    gap: primitives.spacing.md,
    padding: primitives.spacing.lg,
    borderWidth: 1,
    ...m3Shape.large,
  },
  confirmButtons: { flexDirection: 'row', gap: primitives.spacing.md },
  confirmButton: { flex: 1 },
});
