import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { GRADE_CHART, getCrag, getRoute, getSector } from '../../data';
import type { TickStyle } from '../../data/schema';
import { formatGrade } from '../../lib/grades';
import { TICK_STYLE_LABEL, todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, primitives, typography } from '../../theme/tokens';
import { PrimaryButton } from '../ui/Primitives';
import { Chip } from '../routes/Chip';
import { GradeBadge } from '../routes/GradeBadge';
import { formatDate, shiftIso } from './dates';
import { StarInput, type StarValue } from './Stars';
import { UNDO_MS } from './useDeleteTick';

const STYLES: TickStyle[] = ['onsight', 'flash', 'redpoint', 'pinkpoint', 'toprope', 'project'];
const NOTE_MAX = 500;

export function LogSheet({ routeId, onClose }: { routeId: string; onClose: () => void }) {
  const { tokens, gradeSystem, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const { logTick, removeTick } = useAppState();
  const route = getRoute(routeId);

  const today = todayIso();
  const [style, setStyle] = useState<TickStyle>('redpoint');
  const [dateIso, setDateIso] = useState(today);
  const [pitchLabel, setPitchLabel] = useState<string | undefined>();
  const [stars, setStars] = useState<StarValue | undefined>();
  const [perceived, setPerceived] = useState<string | undefined>();
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  if (!route) {
    return (
      <View style={styles.missing}>
        <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>Route not found.</Text>
      </View>
    );
  }

  const pitches = route.isMultiPitch ? (route.pitches ?? []) : [];
  // Grades within three steps of the listed one; the whole chart for ungraded projects.
  const gradeOptions = GRADE_CHART.rows.filter(
    (r) => route.gradeSortIndex == null || Math.abs(r.sortIndex - route.gradeSortIndex) <= 3,
  );
  const atToday = dateIso >= today;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const tick = await logTick({
        routeId: route.id,
        style,
        dateIso,
        pitchLabel,
        stars,
        perceivedGradeFr: perceived,
        betaNotes: notes.trim() || undefined,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
      showToast(
        {
          message: `${TICK_STYLE_LABEL[style]} · ${route.name}${pitchLabel ? ` ${pitchLabel}` : ''}`,
          onUndo: () => removeTick(tick.id),
        },
        UNDO_MS,
      );
    } catch {
      setSaving(false);
      showToast({ message: 'Could not save. Try again.' });
    }
  };

  return (
    <View style={styles.sheet}>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
          {['Log', getCrag(route.cragId)?.name, getSector(route.sectorId)?.name].filter(Boolean).join(' · ')}
        </Text>
        <View style={styles.titleRow}>
          <Text style={[typography.sectionHeader, styles.name, { color: tokens.text.primary }]}>{route.name}</Text>
          <GradeBadge gradeFr={route.gradeFr} />
        </View>

        <Field label="Style">
          <View style={styles.chips}>
            {STYLES.map((s) => (
              <Chip
                key={s}
                testID={`style-${s}`}
                label={TICK_STYLE_LABEL[s]}
                selected={style === s}
                onPress={() => setStyle(s)}
              />
            ))}
          </View>
        </Field>

        <Field label="Date">
          <View style={[styles.dateRow, { borderColor: tokens.border.strong }]}>
            <Pressable
              testID="date-prev"
              onPress={() => setDateIso((d) => shiftIso(d, -1))}
              accessibilityRole="button"
              accessibilityLabel="Previous day"
              style={styles.dateButton}
            >
              <ChevronLeft size={20} strokeWidth={1.5} color={tokens.text.primary} />
            </Pressable>
            <Text testID="date-value" style={[typography.gradeMono, styles.dateText, { color: tokens.text.primary }]}>
              {dateIso === today ? `TODAY · ${formatDate(dateIso)}` : formatDate(dateIso)}
            </Text>
            <Pressable
              testID="date-next"
              onPress={() => setDateIso((d) => shiftIso(d, 1))}
              disabled={atToday}
              accessibilityRole="button"
              accessibilityLabel="Next day"
              accessibilityState={{ disabled: atToday }}
              style={[styles.dateButton, atToday && styles.dim]}
            >
              <ChevronRight size={20} strokeWidth={1.5} color={tokens.text.primary} />
            </Pressable>
          </View>
        </Field>

        {pitches.length ? (
          <Field label="Pitch">
            <View style={styles.chips}>
              <Chip
                testID="pitch-all"
                label="Full route"
                selected={pitchLabel == null}
                onPress={() => setPitchLabel(undefined)}
              />
              {pitches.map((p) => (
                <Chip
                  key={p.pitchLabel}
                  testID={`pitch-${p.pitchLabel}`}
                  label={`${p.pitchLabel} · ${formatGrade(p.gradeFr, gradeSystem)}`}
                  accessibilityLabel={`Pitch ${p.pitchLabel}, grade ${formatGrade(p.gradeFr, gradeSystem)}`}
                  selected={pitchLabel === p.pitchLabel}
                  onPress={() => setPitchLabel(p.pitchLabel)}
                />
              ))}
            </View>
          </Field>
        ) : null}

        <Field label="Stars">
          <StarInput value={stars} onChange={setStars} />
        </Field>

        <Field label="Felt like">
          <ScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.gradeScroll}
            style={styles.bleed}
          >
            {gradeOptions.map((g) => (
              <Chip
                key={g.fr}
                testID={`felt-${g.fr}`}
                label={formatGrade(g.fr, gradeSystem)}
                accessibilityLabel={`Felt like ${formatGrade(g.fr, gradeSystem)}`}
                selected={perceived === g.fr}
                onPress={() => setPerceived(perceived === g.fr ? undefined : g.fr)}
              />
            ))}
          </ScrollView>
        </Field>

        <Field label="Note">
          <TextInput
            testID="log-notes"
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={NOTE_MAX}
            placeholder="Beta, conditions, partner"
            placeholderTextColor={tokens.text.muted}
            accessibilityLabel="Note"
            textAlignVertical="top"
            style={[styles.notes, { color: tokens.text.primary, borderColor: tokens.border.strong }]}
          />
        </Field>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: tokens.border.hairline,
            backgroundColor: tokens.bg.surface,
            paddingBottom: Math.max(insets.bottom, primitives.spacing.md),
          },
        ]}
      >
        <PrimaryButton testID="log-save" label="Save" onPress={() => void save()} disabled={saving} />
      </View>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const { tokens } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[typography.microLabel, { color: tokens.text.muted }]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  missing: { padding: primitives.spacing.xl },
  content: { padding: primitives.spacing.lg, paddingTop: primitives.spacing.xl, paddingBottom: primitives.spacing.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.md, marginTop: primitives.spacing.sm },
  name: { flex: 1, paddingTop: 2 },
  field: { marginTop: primitives.spacing.xl, gap: primitives.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
  dateRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: primitives.radius.instrument,
  },
  dateButton: { width: 56, height: 48, alignItems: 'center', justifyContent: 'center' },
  dateText: { flex: 1, textAlign: 'center' },
  dim: { opacity: 0.3 },
  bleed: { marginHorizontal: -primitives.spacing.lg },
  gradeScroll: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  notes: {
    minHeight: 88,
    borderWidth: 1,
    borderRadius: primitives.radius.instrument,
    padding: primitives.spacing.md,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
  },
  footer: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md, borderTopWidth: 1 },
});
