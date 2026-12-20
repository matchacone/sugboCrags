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

  const go = (pathname: '/entry/new' | '/entry/gym-session', params?: Record<string, string>) => {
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
          <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>Crag session or route send</Text>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            Log which crag you went to, how long you climbed, and the routes or grades you sent or tried.
          </Text>
          <View style={styles.actions}>
            <PrimaryButton
              testID="choose-outdoor-climb"
              label="Log a climb"
              onPress={() => go('/entry/new', { type: 'climb' })}
            />
            <InstrumentButton
              testID="choose-outdoor-session"
              label="New outdoor session"
              onPress={() => go('/entry/new', { type: 'visit' })}
            />
          </View>
        </View>

        <View style={[styles.card, shape.card, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surfaceRaised }]}>
          <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>INDOOR GYM</Text>
          <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>Indoor gym session</Text>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            Logged separately from outdoor crags: pick your gym, duration, focus (Training, Hard climbing, or Projecting), and what you did.
          </Text>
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
