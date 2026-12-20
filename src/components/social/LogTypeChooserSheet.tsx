import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';

export function LogTypeChooserSheet({ onClose }: { onClose: () => void }) {
  const { tokens } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const go = (pathname: '/entry/new' | '/entry/gym-session', params?: { kind: 'visit' | 'climb' }) => {
    router.replace({ pathname, params } as never);
  };

  return (
    <View style={styles.sheet}>
      <SheetHeader label="Log climbing" onClose={onClose} />
      <ScrollView
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + primitives.spacing.lg }]}
      >
        <View style={[styles.card, shape.card, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surfaceRaised }]}>
          <Text style={[typography.microLabel, { color: tokens.accent.primary }]}>OUTDOOR CRAG</Text>
          <View style={styles.actions}>
            <PrimaryButton
              testID="choose-outdoor-climb"
              label="Log a climb"
              onPress={() => go('/entry/new', { kind: 'climb' })}
            />
            <InstrumentButton
              testID="choose-outdoor-session"
              label="New outdoor session"
              onPress={() => go('/entry/new', { kind: 'visit' })}
            />
          </View>
        </View>

        <View style={[styles.card, shape.card, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surfaceRaised }]}>
          <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>INDOOR GYM</Text>
          <InstrumentButton
            testID="choose-indoor-gym"
            label="Log gym session"
            onPress={() => go('/entry/gym-session')}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
  },
  body: {
    padding: primitives.spacing.md,
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.md,
    gap: primitives.spacing.md,
  },
  card: {
    borderWidth: 1,
    padding: primitives.spacing.md,
    gap: primitives.spacing.sm,
  },
  actions: {
    gap: primitives.spacing.xs,
    paddingTop: primitives.spacing.xs,
  },
});
