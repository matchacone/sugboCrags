import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { OfflinePill, SpecStrip } from '../../src/components/ui/Primitives';

export default function RoutesScreen() {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: tokens.bg.canvas,
          paddingTop: insets.top + primitives.spacing.lg,
        },
      ]}
    >
      <OfflinePill />
      <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>
        ROUTES
      </Text>
      <SpecStrip items={['250 ROUTES', 'ALL CEBU CRAGS', 'TRACK A · TASK 11']} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: primitives.spacing.lg,
  },
  title: {
    marginTop: primitives.spacing.lg,
    marginBottom: primitives.spacing.sm,
  },
});
