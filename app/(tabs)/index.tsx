import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sun, Moon } from 'lucide-react-native';
import { CRAGS } from '../../src/data';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { tabBarSpace } from '../../src/theme/layout';
import {
  InstrumentButton,
  OfflinePill,
} from '../../src/components/ui/Primitives';
import { PosterHeader } from '../../src/components/ui/PosterHeader';
import { CragCard } from '../../src/components/crags/CragCard';
import type { GradeSystem } from '../../src/data/schema';

const GRADE_SYSTEMS: GradeSystem[] = ['FR', 'YDS', 'UIAA', 'AUS'];
const CRAG_ORDER = ['cantabaco', 'poog', 'danao', 'mansorela'];

export default function CragsScreen() {
  const { tokens, themeName, toggleTheme, gradeSystem, setGradeSystem } =
    useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const orderedCrags = useMemo(() => {
    const rank = new Map(CRAG_ORDER.map((id, i) => [id, i]));
    return [...CRAGS].sort(
      (a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99),
    );
  }, []);

  const cycleGradeSystem = () => {
    const idx = GRADE_SYSTEMS.indexOf(gradeSystem);
    const next = GRADE_SYSTEMS[(idx + 1) % GRADE_SYSTEMS.length] ?? 'FR';
    setGradeSystem(next);
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}
      contentContainerStyle={{
        paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl,
      }}
    >
      <PosterHeader
        imageKey="hero-cebu"
        kicker="SUGBOCRAGS · FIELD GUIDEBOOK"
        title="CEBU"
        accentLine="LIMESTONE"
        specs={['4 CRAGS', '23 SECTORS', '250 ROUTES', '279 PITCHES']}
        topLeft={<OfflinePill onDarkPoster />}
        topRight={
          <>
            <InstrumentButton
              label={gradeSystem}
              onPress={cycleGradeSystem}
              compact
              onDarkPoster
              testID="grade-system-toggle"
            />
            <InstrumentButton
              label={themeName === 'canopy-dark' ? 'CHALK' : 'DARK'}
              onPress={toggleTheme}
              compact
              onDarkPoster
              icon={
                themeName === 'canopy-dark' ? (
                  <Sun size={12} strokeWidth={1.5} color={primitives.chalk[200]} />
                ) : (
                  <Moon size={12} strokeWidth={1.5} color={primitives.chalk[200]} />
                )
              }
              testID="theme-toggle"
            />
          </>
        }
      />

      <View style={styles.listSection}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
            CEBU CRAGS
          </Text>
          <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
            {orderedCrags.length} AREAS
          </Text>
        </View>

        <View style={styles.cardList}>
          {orderedCrags.map((crag) => (
            <CragCard
              key={crag.id}
              crag={crag}
              onPress={() =>
                router.push({
                  pathname: '/routes',
                  params: { cragId: crag.id },
                })
              }
            />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listSection: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.xl,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: primitives.spacing.md,
  },
  cardList: {
    gap: primitives.spacing.md,
  },
});
