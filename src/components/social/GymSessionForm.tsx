import React, { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { PhRegion } from '../../data/schema';
import { isRealDate } from '../../lib/dates';
import {
  formatDuration,
  GYM_DISCIPLINE_OPTIONS,
  GYM_FOCUS_OPTIONS,
} from '../../lib/gym-sessions-db';
import type { ActivityPhoto, ActivityVisibility, GymDiscipline, GymSession, GymSessionFocus } from '../../lib/social-types';
import { todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useSocial } from '../../state/SocialState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { ALL_GYMS } from '../field/NationwideGyms';
import { DateField } from '../logbook/DateField';
import { ChipWrap, Confirm, Field, Input, PickerField } from '../logbook/formParts';
import { messageFor, useFormSheet } from '../logbook/sheetHooks';
import { Chip } from '../routes/Chip';
import { UNDO_MS } from '../ticks/undo';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { GymPicker } from './GymPicker';
import { SamplePhotoPicker } from './SamplePhotoPicker';
import { VisibilityPicker } from './VisibilityPicker';

const DURATION_PRESETS = [45, 60, 90, 120, 180] as const;

interface Props {
  sessionId?: string;
  initialGymId?: string;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

interface Values {
  gymId?: string;
  gymName: string;
  city?: string;
  region?: PhRegion;
  dateIso: string;
  durationText: string;
  focus: GymSessionFocus;
  disciplines: GymDiscipline[];
  notes: string;
  visibility: ActivityVisibility;
  photos: ActivityPhoto[];
}

export function GymSessionForm(props: Props) {
  const { gymSessions } = useAppState();
  const { tokens } = useTheme();
  const found = props.sessionId ? gymSessions.find((s) => s.id === props.sessionId) : undefined;
  const [held, setHeld] = useState(found);
  if (found && found !== held) setHeld(found);
  const session = found ?? held;

  if (!props.sessionId || session) {
    return (
      <FormView
        key={session ? `${session.id}:${session.updatedAt}` : props.initialGymId ? `new:${props.initialGymId}` : 'new'}
        {...props}
        session={session}
      />
    );
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader label="Gym session" onClose={props.onClose} />
      <View style={styles.missing}>
        <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
          This gym session no longer exists.
        </Text>
      </View>
    </View>
  );
}

function FormView({
  session,
  initialGymId,
  onClose,
  onDirtyChange,
}: Props & { session?: GymSession }) {
  const { tokens, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const { addGymSession, updateGymSession, deleteGymSession, restoreGymSession } = useAppState();
  const { getActivityPhotos, setActivityPhotos } = useSocial();
  const today = todayIso();

  const [initial] = useState<Values>(() => {
    if (session) {
      return {
        gymId: session.gymId,
        gymName: session.gymName,
        city: session.city,
        region: session.region,
        dateIso: session.dateIso,
        durationText: String(session.durationMinutes),
        focus: session.focus,
        disciplines: session.disciplines,
        notes: session.notes ?? '',
        visibility: session.visibility,
        photos: getActivityPhotos(session.id),
      };
    }
    const presetGym = initialGymId ? ALL_GYMS.find((g) => g.id === initialGymId) : undefined;
    return {
      ...(presetGym
        ? {
            gymId: presetGym.id,
            gymName: presetGym.name,
            city: presetGym.city,
            region: presetGym.region,
            disciplines: [...presetGym.disciplines],
          }
        : {
            gymName: '',
            disciplines: [],
          }),
      dateIso: today,
      durationText: '90',
      focus: 'training',
      notes: '',
      visibility: 'followers',
      photos: [],
    };
  });

  const [form, setForm] = useState<Values>(initial);
  const [picking, setPicking] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = (patch: Partial<Values>) => setForm((prev) => ({ ...prev, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const sheet = useFormSheet({
    draftKey: session
      ? `gym:${session.id}:${session.updatedAt}`
      : initialGymId
        ? `gym:new:${initialGymId}`
        : 'gym:new',
    form,
    dirty,
    inStep: picking,
    leaveStep: () => setPicking(false),
    onClose,
    onCancel: onClose,
    onDirtyChange,
  });
  const { asking, setAsking, keyboardHeight } = sheet;

  const durationMinutes = Number(form.durationText.trim());
  const gymError = !form.gymName.trim() ? 'Choose or enter a gym.' : undefined;
  const dateError = !isRealDate(form.dateIso)
    ? 'Enter a real date as YYYY-MM-DD.'
    : form.dateIso > today && form.dateIso !== session?.dateIso
      ? 'The date cannot be in the future.'
      : undefined;
  const durationError =
    !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440
      ? 'Enter duration in minutes (1–1440).'
      : undefined;

  const toggleDiscipline = (d: GymDiscipline) => {
    set({
      disciplines: form.disciplines.includes(d)
        ? form.disciplines.filter((x) => x !== d)
        : [...form.disciplines, d],
    });
  };

  const save = () => {
    setSubmitted(true);
    if (gymError || dateError || durationError) return;
    Keyboard.dismiss();
    void sheet.write(async () => {
      const payload = {
        gymId: form.gymId,
        gymName: form.gymName.trim(),
        city: form.city,
        region: form.region,
        dateIso: form.dateIso,
        durationMinutes,
        focus: form.focus,
        disciplines: form.disciplines,
        notes: form.notes.trim() || undefined,
        visibility: form.visibility,
      };
      if (session) {
        const updated = await updateGymSession(session.id, payload);
        setActivityPhotos(updated.id, form.photos, 'gym_session');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        showToast({ message: 'Gym session updated.' });
      } else {
        const created = await addGymSession(payload);
        setActivityPhotos(created.id, form.photos, 'gym_session');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        showToast(
          {
            message: `Gym session · ${created.gymName} (${formatDuration(created.durationMinutes)})`,
            onUndo: async () => {
              try {
                await deleteGymSession(created.id);
                setActivityPhotos(created.id, [], 'gym_session');
              } catch (e) {
                showToast({ message: messageFor(e, 'Could not undo.') });
              }
            },
          },
          UNDO_MS,
        );
      }
    }, 'Could not save gym session. Try again.');
  };

  const onDelete = () => {
    if (!session) return;
    const savedPhotos = getActivityPhotos(session.id);
    void sheet.write(async () => {
      const deleted = await deleteGymSession(session.id);
      if (!deleted) return;
      setActivityPhotos(session.id, [], 'gym_session');
      void Haptics.selectionAsync().catch(() => {});
      showToast(
        {
          message: `Deleted · ${deleted.gymName}`,
          onUndo: async () => {
            try {
              await restoreGymSession(deleted);
              setActivityPhotos(deleted.id, savedPhotos, 'gym_session');
            } catch (e) {
              showToast({ message: messageFor(e, 'Could not undo.') });
            }
          },
        },
        UNDO_MS,
      );
    }, 'Could not delete gym session.');
  };

  if (picking) {
    return (
      <View style={styles.sheet}>
        <SheetHeader label="Choose a gym" onClose={() => setPicking(false)} closeLabel="Back to gym session" />
        <GymPicker
          selectedId={form.gymId}
          selectedName={form.gymName}
          keyboardHeight={keyboardHeight}
          onSelect={(choice) => {
            set({ gymId: choice.gymId, gymName: choice.gymName, city: choice.city, region: choice.region });
            setPicking(false);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader label={session ? 'Edit gym session' : 'Indoor gym session'} onClose={sheet.requestClose} />
      <ScrollView
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={[styles.content, { paddingBottom: primitives.spacing.xl + keyboardHeight }]}
      >
        <View style={styles.pad}>
          <Field label="Gym" error={submitted ? gymError : undefined} errorId="gym-error">
            <PickerField
              testID="gym-field"
              label="Gym"
              placeholder="Choose a gym"
              value={form.gymName || undefined}
              invalid={submitted && !!gymError}
              onPress={() => {
                Keyboard.dismiss();
                setPicking(true);
              }}
            />
          </Field>

          <Field label="Date" error={submitted || form.dateIso.length === 10 ? dateError : undefined} errorId="date-error">
            <DateField value={form.dateIso} today={today} onChange={(dateIso) => set({ dateIso })} />
          </Field>

          <Field label="Duration (minutes)" error={submitted ? durationError : undefined} errorId="duration-error">
            <ChipWrap>
              {DURATION_PRESETS.map((mins) => (
                <Chip
                  key={mins}
                  testID={`duration-${mins}`}
                  label={formatDuration(mins)}
                  selected={form.durationText.trim() === String(mins)}
                  onPress={() => set({ durationText: String(mins) })}
                />
              ))}
            </ChipWrap>
            <Input
              testID="gym-duration-input"
              label="Duration in minutes"
              value={form.durationText}
              onChangeText={(t) => set({ durationText: t.replace(/\D/g, '') })}
              keyboardType="number-pad"
              placeholder="Minutes (e.g. 90)"
            />
          </Field>

          <Field label="Session focus">
            <ChipWrap>
              {GYM_FOCUS_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  testID={`focus-${opt.value}`}
                  label={opt.label}
                  selected={form.focus === opt.value}
                  onPress={() => set({ focus: opt.value })}
                />
              ))}
            </ChipWrap>
          </Field>

          <Field label="Disciplines (optional)">
            <ChipWrap>
              {GYM_DISCIPLINE_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  testID={`gym-discipline-${opt.value}`}
                  label={opt.label}
                  selected={form.disciplines.includes(opt.value)}
                  onPress={() => toggleDiscipline(opt.value)}
                />
              ))}
            </ChipWrap>
          </Field>

          <Field label="What did you do? (optional)">
            <Input
              testID="gym-notes"
              label="What did you do?"
              value={form.notes}
              onChangeText={(notes) => set({ notes })}
              placeholder="Warmup, board climbs, hangboard, circuits..."
              multiline
            />
          </Field>

          <Field label="Photos (optional)">
            <SamplePhotoPicker value={form.photos} onChange={(photos) => set({ photos })} />
          </Field>

          <Field label="Visibility">
            <VisibilityPicker value={form.visibility} onChange={(visibility) => set({ visibility })} />
          </Field>

          {session ? (
            <View style={styles.deleteWrap}>
              <InstrumentButton
                testID="delete-gym-session"
                label="Delete session"
                onPress={() => {
                  Keyboard.dismiss();
                  setAsking('delete');
                }}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: tokens.border.hairline,
            backgroundColor: tokens.bg.surface,
            paddingBottom: insets.bottom + primitives.spacing.sm,
          },
        ]}
      >
        {asking === 'discard' ? (
          <Confirm
            testID="discard-confirm"
            question="Discard unsaved changes?"
            keep="Keep editing"
            yes="Discard"
            onKeep={() => setAsking(null)}
            onYes={sheet.discard}
          />
        ) : asking === 'delete' ? (
          <Confirm
            testID="delete-gym-confirm"
            question="Delete this gym session?"
            keep="Keep"
            yes="Delete"
            onKeep={() => setAsking(null)}
            onYes={onDelete}
          />
        ) : (
          <PrimaryButton
            testID="save-gym-session"
            label={session ? 'Save changes' : 'Save session'}
            disabled={sheet.busy}
            onPress={save}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
  },
  content: {
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs,
  },
  pad: {
    paddingHorizontal: primitives.spacing.md,
    gap: primitives.spacing.md,
  },
  missing: {
    flex: 1,
    padding: primitives.spacing.lg,
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteWrap: {
    paddingTop: primitives.spacing.sm,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.sm,
  },
});
