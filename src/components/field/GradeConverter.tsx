import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { GRADE_CHART } from '../../data';
import { GRADE_SYSTEMS, gradeBand } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography, type ThemeName } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { Chip } from '../routes/Chip';

const THEMES: { name: ThemeName; label: string }[] = [
  { name: 'canopy-dark', label: 'Dark' },
  { name: 'overcast-chalk', label: 'Chalk' },
];
const SYSTEM_LABEL = { FR: 'French', YDS: 'YDS', UIAA: 'UIAA', AUS: 'Australian' } as const;

/** Pick a French grade, read it in the other systems. Also sets the grade system and theme used across the app. */
export function GradeConverter() {
  const { tokens, gradeSystem, setGradeSystem, themeName, setThemeName } = useTheme();
  const [fr, setFr] = useState('6a');
  const row = GRADE_CHART.rows.find((r) => r.fr === fr) ?? GRADE_CHART.rows[0];
  if (!row) return null;
  const values = { FR: row.fr, YDS: row.yds, UIAA: row.uiaa, AUS: row.aus };

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.grades}>
        {GRADE_CHART.rows.map((r) => (
          <Chip
            key={r.fr}
            testID={`convert-${r.fr}`}
            label={r.fr}
            keepCase
            accessibilityLabel={`French ${r.fr}`}
            swatch={tokens.grade[gradeBand(r.fr)]}
            selected={r.fr === fr}
            onPress={() => setFr(r.fr)}
          />
        ))}
      </ScrollView>

      <View style={[styles.cells, { borderColor: tokens.border.strong }]}>
        {GRADE_SYSTEMS.map((s, i) => (
          <View
            key={s}
            style={[styles.cell, i > 0 && { borderLeftWidth: 1, borderLeftColor: tokens.border.hairline }]}
            accessible
            accessibilityLabel={`${SYSTEM_LABEL[s]} ${values[s]}`}
          >
            <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>{s}</Text>
            <Text
              testID={`convert-value-${s}`}
              style={[typography.gradeMono, styles.value, { color: tokens.text.primary }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {values[s]}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.pad}>
        <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>Show grades as</Text>
        <View style={styles.systems}>
          {GRADE_SYSTEMS.map((s) => (
            <Chip
              key={s}
              testID={`system-${s}`}
              label={s}
              accessibilityLabel={`Show grades as ${SYSTEM_LABEL[s]}`}
              selected={gradeSystem === s}
              onPress={() => setGradeSystem(s)}
            />
          ))}
        </View>
        <Text style={[typography.microLabel, styles.themeLabel, { color: tokens.text.secondary }]}>Theme</Text>
        <View style={styles.systems}>
          {THEMES.map((t) => (
            <Chip
              key={t.name}
              testID={`theme-${t.name}`}
              label={t.label}
              accessibilityLabel={`${t.label} theme`}
              selected={themeName === t.name}
              onPress={() => setThemeName(t.name)}
            />
          ))}
        </View>
        <Text style={[typography.bodyEditorial, styles.source, { color: tokens.text.secondary }]}>{GRADE_CHART.source}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.lg },
  pad: { paddingHorizontal: primitives.spacing.lg, gap: primitives.spacing.sm },
  grades: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  cells: {
    flexDirection: 'row',
    marginHorizontal: primitives.spacing.lg,
    borderWidth: 1,
    ...shape.control,
  },
  cell: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: primitives.spacing.md, paddingHorizontal: 4 },
  value: { fontSize: 18, lineHeight: 24 },
  systems: { flexDirection: 'row', gap: primitives.spacing.sm },
  themeLabel: { marginTop: primitives.spacing.sm },
  source: { fontSize: 12, lineHeight: 17, marginTop: primitives.spacing.sm },
});
