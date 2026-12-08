import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives } from '../../theme/tokens';

const FIVE = [1, 2, 3, 4, 5] as const;
export type StarValue = (typeof FIVE)[number];

/** Read-only star rating. */
export function StarRow({ value, size = 14 }: { value: number; size?: number }) {
  const { tokens } = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={`${value} of 5 stars`}>
      {FIVE.map((n) => (
        <Star
          key={n}
          size={size}
          strokeWidth={1.5}
          color={n <= value ? tokens.text.primary : tokens.text.muted}
          fill={n <= value ? tokens.text.primary : 'none'}
        />
      ))}
    </View>
  );
}

/** Tappable star rating. Tap the current value again to clear it. */
export function StarInput({ value, onChange }: { value?: StarValue; onChange: (v?: StarValue) => void }) {
  const { tokens } = useTheme();
  return (
    <View style={styles.inputRow}>
      {FIVE.map((n) => {
        const on = value != null && n <= value;
        return (
          <Pressable
            key={n}
            testID={`star-${n}`}
            onPress={() => onChange(value === n ? undefined : n)}
            accessibilityRole="button"
            accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'}`}
            accessibilityState={{ selected: value === n }}
            style={({ pressed }) => [styles.starButton, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
          >
            <Star
              size={24}
              strokeWidth={1.5}
              color={on ? tokens.text.primary : tokens.text.muted}
              fill={on ? tokens.text.primary : 'none'}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2 },
  inputRow: { flexDirection: 'row', marginLeft: -12 },
  starButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: primitives.radius.instrument,
  },
});
