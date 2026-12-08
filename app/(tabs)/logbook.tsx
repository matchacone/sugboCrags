import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { OfflinePill, SpecStrip } from '../../src/components/ui/Primitives';

export default function LogbookScreen() {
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
      <OfflinePill label="LOCAL SQLITE" />
      <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>
        LOGBOOK
      </Text>
      <SpecStrip items={['0 TICKS', 'ON-DEVICE ONLY', 'TRACK A · TASK 12']} />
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
