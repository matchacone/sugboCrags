import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2, Mountain } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { ElevatedCard, FilledTonalButton } from '../ui/M3';
import { PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';

export function LogTypeChooserSheet({ onClose }: { onClose: () => void }) {
  const { colorScheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const go = (pathname: '/entry/new' | '/entry/gym-session', params?: { kind: 'visit' | 'climb' }) => {
    router.replace({ pathname, params } as never);
  };

  return (
    <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
      <SheetHeader label="Log climbing" onClose={onClose} />
      <ScrollView
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + primitives.spacing.xl }]}
      >
        <ElevatedCard style={[styles.card, { backgroundColor: colorScheme.surfaceContainer }]}>
          <View style={styles.cardHeader}>
            <Mountain size={18} strokeWidth={1.8} color={colorScheme.primary} />
            <Text style={[m3Typography.titleSmall, { color: colorScheme.primary }]}>
              Outdoor crag
            </Text>
          </View>
          <View style={styles.actions}>
            <PrimaryButton
              testID="choose-outdoor-climb"
              label="Log a climb"
              onPress={() => go('/entry/new', { kind: 'climb' })}
            />
            <FilledTonalButton
              testID="choose-outdoor-session"
              label="New outdoor session"
              tone="surface"
              onPress={() => go('/entry/new', { kind: 'visit' })}
            />
          </View>
        </ElevatedCard>

        <ElevatedCard style={[styles.card, { backgroundColor: colorScheme.surfaceContainer }]}>
          <View style={styles.cardHeader}>
            <Building2 size={18} strokeWidth={1.8} color={colorScheme.secondary} />
            <Text style={[m3Typography.titleSmall, { color: colorScheme.onSurface }]}>
              Indoor gym
            </Text>
          </View>
          <FilledTonalButton
            testID="choose-indoor-gym"
            label="Log gym session"
            tone="secondary"
            onPress={() => go('/entry/gym-session')}
          />
        </ElevatedCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
  },
  body: {
    padding: primitives.spacing.lg,
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg,
    gap: primitives.spacing.lg,
  },
  card: {
    gap: primitives.spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  actions: {
    gap: primitives.spacing.sm,
  },
});
