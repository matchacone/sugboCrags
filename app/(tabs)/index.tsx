import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Sun, Moon } from 'lucide-react-native';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import {
  InstrumentButton,
  OfflinePill,
} from '../../src/components/ui/Primitives';
import { PosterHeader } from '../../src/components/ui/PosterHeader';
import type { GradeSystem } from '../../src/data/schema';

const GRADE_SYSTEMS: GradeSystem[] = ['FR', 'YDS', 'UIAA', 'AUS'];

export default function CragsScreen() {
  const { tokens, themeName, toggleTheme, gradeSystem, setGradeSystem } =
    useTheme();

  const cycleGradeSystem = () => {
    const idx = GRADE_SYSTEMS.indexOf(gradeSystem);
    const next = GRADE_SYSTEMS[(idx + 1) % GRADE_SYSTEMS.length] ?? 'FR';
    setGradeSystem(next);
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}
      contentContainerStyle={styles.content}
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
              testID="grade-system-toggle"
            />
            <InstrumentButton
              label={themeName === 'canopy-dark' ? 'CHALK' : 'DARK'}
              onPress={toggleTheme}
              compact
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

      <View style={styles.body}>
        <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
          NEXT UP · TASK 7: OFFLINE CEBU MAP, CRAG LIST &amp; PHILIPPINES SWITCHER
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingBottom: primitives.spacing.xxl,
  },
  body: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.xl,
  },
});
