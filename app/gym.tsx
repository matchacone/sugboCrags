import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2 } from 'lucide-react-native';
import { ALL_GYMS, DirectoryGymCard } from '../src/components/field/NationwideGyms';
import { StateView } from '../src/components/ui/M3';
import { SheetHeader, SHEET_HEADER_HEIGHT } from '../src/components/ui/SheetHeader';
import { useTheme } from '../src/theme/ThemeProvider';
import { m3Shape } from '../src/theme/shape';
import { m3Typography, primitives } from '../src/theme/tokens';

export default function GymScreen() {
  const { gymId } = useLocalSearchParams<{ gymId?: string }>();
  const router = useRouter();
  const { colorScheme } = useTheme();
  const insets = useSafeAreaInsets();
  const gym = ALL_GYMS.find((entry) => entry.id === gymId);
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
      <SheetHeader label="Gym details" onClose={close} />
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={{
          paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.sm,
          paddingBottom: insets.bottom + primitives.spacing.xl,
        }}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      >
        {gym ? (
          <>
            <DirectoryGymCard gym={gym} />
            <View
              style={[
                styles.noteCard,
                {
                  backgroundColor: colorScheme.surfaceContainer,
                  borderColor: colorScheme.outlineVariant,
                },
              ]}
            >
              <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                {gym.status === 'open'
                  ? 'Check with the gym for current hours and prices.'
                  : 'Confirm availability with the gym before travelling.'}
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.emptyWrap}>
            <StateView
              variant="empty"
              icon={<Building2 size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
              title="This gym is no longer in the directory."
              description="Check the Explore tab for updated gyms."
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  emptyWrap: { padding: primitives.spacing.lg },
  noteCard: {
    marginHorizontal: primitives.spacing.lg,
    marginTop: primitives.spacing.md,
    padding: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.medium,
  },
});
