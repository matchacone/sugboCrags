import React from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Shape } from '../../theme/shape';
import { m3Typography, primitives } from '../../theme/tokens';
import { TOUCH_TARGET_MIN } from '../../theme/layout';

/**
 * Material Design 3 SearchBar: pill container on surfaceContainerHigh,
 * 48dp height, and a full 48x48dp clear button.
 */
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
        style,
      ]}
    >
      <Search size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
      <TextInput
        {...input}
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colorScheme.onSurfaceVariant}
        underlineColorAndroid="transparent"
        cursorColor={colorScheme.primary}
        selectionColor={colorScheme.primary}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={[m3Typography.bodyLarge, styles.input, { color: colorScheme.onSurface }]}
      />
      {value ? (
        <Pressable
          testID={clearTestID}
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={({ pressed }) => [
            styles.clear,
            pressed && { backgroundColor: colorScheme.surfaceContainerHighest },
          ]}
        >
          <X size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    borderWidth: 1,
    ...m3Shape.full,
    paddingLeft: primitives.spacing.lg,
    paddingRight: primitives.spacing.xs,
  },
  input: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    padding: 0,
  },
  clear: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.full,
  },
});
