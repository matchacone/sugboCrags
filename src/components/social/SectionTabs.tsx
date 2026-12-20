import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, primitives } from '../../theme/tokens';

export function SectionTabs<T extends string>({ prefix, options, selected, onSelect }: {
  prefix: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const { tokens } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.row, { borderBottomColor: tokens.border.hairline }]}>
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
              { borderBottomColor: active ? tokens.accent.primary : 'transparent', opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.label, { color: active ? tokens.text.primary : tokens.text.secondary }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: primitives.spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { minWidth: 48, minHeight: 48, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2 },
  label: { fontFamily: fonts.medium, fontSize: 14 },
});
