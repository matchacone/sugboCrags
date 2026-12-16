import React from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { concentric, radius, shape } from '../../theme/shape';
import { fonts, primitives } from '../../theme/tokens';

/** The search box used everywhere: icon, text and a clear button. */
export function SearchField({
  testID,
  label,
  placeholder,
  value,
  onChangeText,
  clearTestID = `${testID}-clear`,
  style,
  ...input
}: {
  testID: string;
  /** Read out by screen readers. */
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  clearTestID?: string;
  style?: StyleProp<ViewStyle>;
} & Pick<TextInputProps, 'autoFocus' | 'onSubmitEditing'>) {
  const { tokens } = useTheme();
  return (
    // The border sits on a wrapper: a bordered TextInput keeps Android's focus underline.
    <View style={[styles.box, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surface }, style]}>
      <Search size={16} strokeWidth={1.5} color={tokens.text.secondary} />
      <TextInput
        {...input}
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={tokens.text.secondary}
        underlineColorAndroid="transparent"
        cursorColor={tokens.accent.primary}
        selectionColor={tokens.accent.primary}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, { color: tokens.text.primary }]}
      />
      {value ? (
        <Pressable
          testID={clearTestID}
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={({ pressed }) => [styles.clear, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <X size={18} strokeWidth={1.5} color={tokens.text.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    borderWidth: 1,
    ...shape.control,
    paddingLeft: primitives.spacing.md,
  },
  input: { flex: 1, height: 48, fontFamily: fonts.regular, fontSize: 15, padding: 0 },
  // Inside the 1px border of the box.
  clear: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', ...concentric(radius.control, 1) },
});
