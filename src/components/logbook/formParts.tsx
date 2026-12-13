import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { shape } from '../../theme/shape';
import { fonts, primitives, typography } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';

export function Field({ label, error, errorId, children }: {
  label: string;
  error?: string;
  errorId?: string;
  children: React.ReactNode;
}) {
  const { tokens } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>{label}</Text>
      {children}
      {error ? (
        <Text testID={errorId} style={[typography.specMono, { color: tokens.accent.alert }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export const ChipWrap = ({ children }: { children: React.ReactNode }) => <View style={styles.chips}>{children}</View>;

export function Input({ label, multiline, ...props }: TextInputProps & { label: string }) {
  const { tokens } = useTheme();
  return (
    // The border sits on a wrapper: a bordered TextInput keeps Android's focus underline.
    <View style={[styles.box, { borderColor: tokens.border.strong }]}>
      <TextInput
        {...props}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={tokens.text.secondary}
        underlineColorAndroid="transparent"
        cursorColor={tokens.accent.primary}
        selectionColor={tokens.accent.primary}
        style={[styles.input, multiline && styles.multiline, { color: tokens.text.primary }]}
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
  const { tokens } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}. Change` : placeholder}
      style={({ pressed }) => [
        styles.box,
        styles.pickRow,
        { borderColor: invalid ? tokens.accent.alert : tokens.border.strong },
        pressed && { backgroundColor: tokens.bg.surfaceRaised },
      ]}
    >
      <Text
        testID={`${testID}-value`}
        style={[typography.routeTitle, styles.pickText, { color: value ? tokens.text.primary : tokens.text.secondary }]}
      >
        {value ?? placeholder}
      </Text>
      <ChevronRight size={18} strokeWidth={1.5} color={tokens.text.secondary} />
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
  const { tokens } = useTheme();
  return (
    <View testID={testID} accessibilityLiveRegion="polite" style={styles.confirm}>
      <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{question}</Text>
      {detail ? <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{detail}</Text> : null}
      <View style={styles.confirmButtons}>
        <InstrumentButton testID={`${testID}-keep`} label={keep} onPress={onKeep} style={styles.confirmButton} />
        <InstrumentButton testID={`${testID}-yes`} label={yes} onPress={onYes} style={styles.confirmButton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: primitives.spacing.xl, gap: primitives.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
  box: { borderWidth: 1, ...shape.control },
  input: { minHeight: 46, paddingHorizontal: primitives.spacing.md, fontFamily: fonts.regular, fontSize: 15 },
  multiline: { minHeight: 88, paddingVertical: primitives.spacing.md, lineHeight: 21 },
  pickRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.md,
  },
  pickText: { flex: 1 },
  confirm: { gap: primitives.spacing.md },
  confirmButtons: { flexDirection: 'row', gap: primitives.spacing.md },
  confirmButton: { flex: 1 },
});
