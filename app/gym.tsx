import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALL_GYMS, DirectoryGymCard } from '../src/components/field/NationwideGyms';
import { SheetHeader, SHEET_HEADER_HEIGHT } from '../src/components/ui/SheetHeader';
import { useTheme } from '../src/theme/ThemeProvider';
import { primitives, typography } from '../src/theme/tokens';

export default function GymScreen() {
  const { gymId } = useLocalSearchParams<{ gymId?: string }>();
  const router = useRouter();
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const gym = ALL_GYMS.find((entry) => entry.id === gymId);
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={styles.sheet}>
      <SheetHeader label="Gym details" onClose={close} />
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={{ paddingTop: SHEET_HEADER_HEIGHT, paddingBottom: insets.bottom + primitives.spacing.lg }}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      >
        {gym ? <DirectoryGymCard gym={gym} /> : null}
        <Text style={[typography.bodyEditorial, styles.note, { color: tokens.text.secondary }]}>
          {!gym
            ? 'This gym is no longer in the directory.'
            : gym.status === 'open'
              ? 'Check with the gym for current hours and prices.'
              : 'Confirm availability with the gym before travelling.'}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  note: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md },
});
