import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { concentric, radius, shape } from '../../theme/shape';
import { Chip } from '../routes/Chip';
import { GradeBadge } from '../routes/GradeBadge';
import { formatDate, shiftIso } from './dates';
import { StarInput, type StarValue } from './Stars';
import { UNDO_MS } from './useDeleteTick';
import { clearLogDraft, getLogDraft, setLogDraft } from './logDraft';

// Sends only. "Project" is set with the Project button on the route sheet.
const STYLES: TickStyle[] = ['onsight', 'flash', 'redpoint', 'pinkpoint', 'toprope'];
const DEFAULT_STYLE: TickStyle = 'redpoint';
const NOTE_MAX = 500;

export function LogSheet({
  routeId,
  onClose,
  onCancel,
  onDirtyChange,
}: {
  routeId: string;
  /** Called after a save. */
  onClose: () => void;
  /** Called when the sheet is closed without saving. Defaults to onClose. */
  onCancel?: () => void;
  /** Called when unsaved input appears or clears. */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { tokens, gradeSystem, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const { ticks, logTick, removeTick, importTicks } = useAppState();
  const route = getRoute(routeId);

  const today = todayIso();
  // A sheet swiped away with input keeps it; reopening the same route restores it.
  const [draft] = useState(() => getLogDraft(routeId));
  const [style, setStyle] = useState<TickStyle>(draft?.style ?? DEFAULT_STYLE);
  const [dateIso, setDateIso] = useState(draft?.dateIso ?? today);
  const [pitchLabel, setPitchLabel] = useState<string | undefined>(draft?.pitchLabel);
  const [stars, setStars] = useState<StarValue | undefined>(draft?.stars);
  const [perceived, setPerceived] = useState<string | undefined>(draft?.perceived);
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const noteFocused = useRef(false);

  const dirty =
    style !== DEFAULT_STYLE ||
    dateIso !== today ||
    pitchLabel != null ||
    stars != null ||
    perceived != null ||
    notes.trim() !== '';

  const cancel = () => {
    clearLogDraft(routeId);
    (onCancel ?? onClose)();
  };

  useEffect(() => {
    if (dirty) setLogDraft(routeId, { style, dateIso, pitchLabel, stars, perceived, notes });
    else clearLogDraft(routeId);
  }, [routeId, dirty, style, dateIso, pitchLabel, stars, perceived, notes]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  /** Close, or ask first when something was entered. */
  const requestClose = () => {
    if (!dirty) {
      cancel();
      return;
    }
    Keyboard.dismiss();
    setConfirming(true);
  };

  // Android hardware back: same rule as the close button. A second back keeps editing.
  const onBack = useRef<() => boolean>(() => false);
  useEffect(() => {
    onBack.current = () => {
      if (confirming) setConfirming(false);
      else requestClose();
      return true;
    };
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack.current());
    return () => sub.remove();
  }, []);

  // Keep the Note field above the soft keyboard: pad the scroll content and scroll to it.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    if (keyboardHeight > 0 && noteFocused.current) scrollRef.current?.scrollToEnd({ animated: true });
  }, [keyboardHeight]);

  if (!route) {
    return (
      <View style={styles.sheet}>
        <SheetHeader label="Log" onClose={cancel} />
        <View style={styles.missing}>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>Route not found.</Text>
        </View>
      </View>
    );
  }

  const pitches = route.isMultiPitch ? (route.pitches ?? []) : [];
  // Grades within three steps of the listed one; the whole chart for ungraded projects.
  const gradeOptions = GRADE_CHART.rows.filter(
    (r) => route.gradeSortIndex == null || Math.abs(r.sortIndex - route.gradeSortIndex) <= 3,
  );
  const atToday = dateIso >= today;
  const pressedBg = { backgroundColor: tokens.bg.surfaceRaised };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // A send closes the project: the project tick goes, and Undo brings it back.
      const projectTicks = ticks.filter((t) => t.routeId === route.id && t.style === 'project');
      const tick = await logTick({
        routeId: route.id,
        style,
        dateIso,
        pitchLabel,
        stars,
        perceivedGradeFr: perceived,
        betaNotes: notes.trim() || undefined,
      });
      await Promise.all(projectTicks.map((t) => removeTick(t.id)));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      clearLogDraft(route.id);
      onClose();
      showToast(
        {
          message: `${TICK_STYLE_LABEL[style]} · ${route.name}${pitchLabel ? ` ${pitchLabel}` : ''}`,
          onUndo: async () => {
            await removeTick(tick.id);
            if (projectTicks.length) await importTicks(projectTicks);
          },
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
      <SheetHeader
        label={['Log', getCrag(route.cragId)?.name, getSector(route.sectorId)?.name].filter(Boolean).join(' · ')}
        onClose={requestClose}
      />
      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={[styles.content, { paddingBottom: primitives.spacing.xl + keyboardHeight }]}
      >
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
              style={({ pressed }) => [styles.dateButton, pressed && pressedBg]}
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
              style={({ pressed }) => [styles.dateButton, atToday && styles.dim, pressed && pressedBg]}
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
                  keepCase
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
                keepCase
                accessibilityLabel={`Felt like ${formatGrade(g.fr, gradeSystem)}`}
                selected={perceived === g.fr}
                onPress={() => setPerceived(perceived === g.fr ? undefined : g.fr)}
              />
            ))}
          </ScrollView>
        </Field>

        <Field label="Note">
          {/* The border sits on a wrapper: a bordered TextInput keeps Android's focus underline. */}
          <View style={[styles.notesBox, { borderColor: tokens.border.strong }]}>
            <TextInput
              testID="log-notes"
              value={notes}
              onChangeText={setNotes}
              onFocus={() => {
                noteFocused.current = true;
                if (keyboardHeight > 0) scrollRef.current?.scrollToEnd({ animated: true });
              }}
              onBlur={() => {
                noteFocused.current = false;
              }}
              multiline
              maxLength={NOTE_MAX}
              placeholder="Beta, conditions, partner"
              placeholderTextColor={tokens.text.secondary}
              underlineColorAndroid="transparent"
              cursorColor={tokens.accent.primary}
              selectionColor={tokens.accent.primary}
              accessibilityLabel="Note"
              textAlignVertical="top"
              style={[styles.notes, { color: tokens.text.primary }]}
            />
          </View>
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
        {confirming ? (
          <View testID="discard-confirm" accessibilityLiveRegion="polite" style={styles.confirm}>
            <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>Discard this log?</Text>
            <View style={styles.confirmButtons}>
              <InstrumentButton
                testID="discard-keep"
                label="Keep editing"
                onPress={() => setConfirming(false)}
                style={styles.confirmButton}
              />
              <InstrumentButton testID="discard-yes" label="Discard" onPress={cancel} style={styles.confirmButton} />
            </View>
          </View>
        ) : (
          <PrimaryButton testID="log-save" label="Save" onPress={() => void save()} disabled={saving} />
        )}
      </View>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const { tokens } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  missing: { padding: primitives.spacing.xl, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xl },
  // The glass header floats over the top of the scroll area.
  content: { padding: primitives.spacing.lg, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.md },
  name: { flex: 1, paddingTop: 2 },
  field: { marginTop: primitives.spacing.xl, gap: primitives.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
  dateRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    ...shape.control,
  },
  // Inside the 1px border of the date row.
  dateButton: { width: 56, height: 46, alignItems: 'center', justifyContent: 'center', ...concentric(radius.control, 1) },
  dateText: { flex: 1, textAlign: 'center' },
  dim: { opacity: 0.3 },
  bleed: { marginHorizontal: -primitives.spacing.lg },
  gradeScroll: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  notesBox: { borderWidth: 1, ...shape.control },
  notes: {
    minHeight: 88,
    padding: primitives.spacing.md,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
  },
  footer: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md, borderTopWidth: 1 },
  confirm: { gap: primitives.spacing.md },
  confirmButtons: { flexDirection: 'row', gap: primitives.spacing.md },
  confirmButton: { flex: 1 },
});
