import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { TOUCH_TARGET_MIN } from '../../theme/layout';

/** Material Design 3 Primary TabRow with rounded 3dp active indicator bar. */
export function SectionTabs<T extends string>({ prefix, options, selected, onSelect }: {
  prefix: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const { colorScheme } = useTheme();
  const equalWidth = options.length <= 2;
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.row,
        equalWidth && styles.rowEqual,
        {
          backgroundColor: colorScheme.surface,
          borderBottomColor: colorScheme.outlineVariant,
        },
      ]}
    >
      {options.map(({ value, label }) => {
        const active = value === selected;
        return (
          <Pressable
            key={value}
            testID={`${prefix}-${value}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(value)}
            style={({ pressed }) => [
              styles.tab,
              equalWidth && styles.tabEqual,
              pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
            ]}
          >
            <Text
              style={[
                m3Typography.labelLarge,
                { color: active ? colorScheme.primary : colorScheme.onSurfaceVariant },
              ]}
            >
              {label}
            </Text>
            {active ? (
              <View style={[styles.indicator, { backgroundColor: colorScheme.primary }]} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: primitives.spacing.md,
    borderBottomWidth: 1,
  },
  rowEqual: {
    flexWrap: 'nowrap',
    paddingHorizontal: 0,
  },
  tab: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: primitives.spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  tabEqual: {
    flex: 1,
  },
  indicator: {
    position: 'absolute',
    bottom: 0,
    left: primitives.spacing.sm,
    right: primitives.spacing.sm,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
});
