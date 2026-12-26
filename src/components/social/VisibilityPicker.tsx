import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ActivityVisibility } from '../../lib/social-types';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';

const OPTIONS: readonly { value: ActivityVisibility; label: string; hint: string }[] = [
  { value: 'public', label: 'Public', hint: 'Visible on Feed & your Profile.' },
  { value: 'followers', label: 'Followers', hint: 'For your followers, once sharing is available.' },
  { value: 'private', label: 'Private', hint: 'Only visible to you.' },
];

export function VisibilityPicker({
  value,
  onChange,
  testIDPrefix = 'visibility',
}: {
  value: ActivityVisibility;
  onChange: (next: ActivityVisibility) => void;
  testIDPrefix?: string;
}) {
  const { tokens } = useTheme();
  const active = OPTIONS.find((o) => o.value === value) ?? OPTIONS[1]!;

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        {OPTIONS.map((opt) => (
          <Chip
            key={opt.value}
            testID={`${testIDPrefix}-${opt.value}`}
            label={opt.label}
            selected={value === opt.value}
            onPress={() => onChange(opt.value)}
          />
        ))}
      </View>
      <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{active.hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: primitives.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
  },
});
