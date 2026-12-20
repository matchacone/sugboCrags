import React, { useMemo, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CRAG_DIRECTORY } from '../../data';
import type { ActivityVisibility, Session } from '../../data/schema';
import type { ActivityPhoto } from '../../lib/social-types';
import { useSocial } from '../../state/SocialState';
import { SamplePhotoPicker } from '../social/SamplePhotoPicker';
import { VisibilityPicker } from '../social/VisibilityPicker';
import { Chip } from '../routes/Chip';
import { isRealDate } from '../../lib/dates';
import { climbKey, datedLogs } from '../../lib/journal';
import {
  addVisit,
  deleteSession,
  detachLine,
  restoreSession,
  revertLine,
  reviseVisit,
} from '../../lib/journal-edit';
import { todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { formatDate } from '../ticks/dates';
import { UNDO_MS } from '../ticks/undo';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { CragPicker } from './CragPicker';
import { DateField } from './DateField';
import { getDraft } from './formState';
import { Confirm, Field, Input, PickerField } from './formParts';
import { summarizeClimbs } from './journalView';
import { LoadError } from './LoadError';
import { LineRow } from './LogRows';
import { messageFor, useDelete, useFormSheet } from './sheetHooks';

interface Props {
  /** Open this session; leave out to start one. */
  sessionId?: string;
  /** Starting crag of a new session. */
  cragId?: string;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

/** One outing at one crag on one day; with no climbs it is a visit (SPEC §5.8). */
export function VisitForm(props: Props) {
  const { ready, loadError, journal } = useAppState();
  const { tokens } = useTheme();
  // A new session saved with "add climbs" carries on here as that session.
  const [createdId, setCreatedId] = useState<string>();
  const sessionId = props.sessionId ?? createdId;
  const found = journal.sessions.find((s) => s.id === sessionId);
  // The last version seen, so deleting it does not blank the sheet while it closes.
  const [held, setHeld] = useState(found);
  if (found && found !== held) setHeld(found);
  const session = found ?? held;

  if (ready && (!sessionId || session)) {
    // A saved change starts the form again from what is stored.
    return (
      <FormView
        key={session ? `${session.id}:${session.updatedAt}` : 'new'}
        {...props}
        session={session}
        onCreated={setCreatedId}
      />
    );
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader label="Session" onClose={props.onClose} />
      <View style={styles.missing}>
        {loadError ? (
          <LoadError message={loadError} />
        ) : (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            {ready ? 'This session no longer exists.' : 'Loading your log…'}
          </Text>
        )}
      </View>
    </View>
  );
}

interface Values {
  cragId: string;
  dateIso: string;
  title: string;
  durationText: string;
  notes: string;
  visibility?: ActivityVisibility;
  photos: ActivityPhoto[];
}

function FormView({
  session,
  cragId = '',
  onClose,
  onDirtyChange,
  onCreated,
}: Props & { session?: Session; onCreated: (id: string) => void }) {
  const { tokens, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { journal, edit } = useAppState();
  const { getActivityPhotos, setActivityPhotos } = useSocial();
  const remove = useDelete();
  const today = todayIso();

  const [initial] = useState<Values>(() =>
    session
      ? {
          cragId: session.cragId,
          dateIso: session.dateIso,
          title: session.title ?? '',
          durationText: session.durationMinutes !== undefined ? String(session.durationMinutes) : '',
          notes: session.notes ?? '',
          visibility: session.visibility,
          photos: getActivityPhotos(session.id),
        }
      : { cragId, dateIso: today, title: '', durationText: '', notes: '', photos: [] },
  );
  const draftKey = session ? `visit:${session.id}:${session.updatedAt}` : 'visit:new';
  const [form, setForm] = useState<Values>(() => getDraft<Values>(draftKey) ?? initial);
  const [picking, setPicking] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [moving, setMoving] = useState(false);
  const set = (patch: Partial<Values>) => {
    setMoving(false);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const sheet = useFormSheet({
    draftKey,
    form,
    dirty,
    inStep: picking,
    leaveStep: () => setPicking(false),
    onClose,
    onCancel: onClose,
    onDirtyChange,
  });
  const { asking, setAsking, keyboardHeight } = sheet;

  const detaching = useRef(new Set<string>());
  const climbs = useMemo(() => (session ? summarizeClimbs(journal) : undefined), [session, journal]);
  const climbById = useMemo(() => new Map(journal.climbs.map((c) => [c.id, c])), [journal.climbs]);
  // In the order they were logged.
  const lines = useMemo(
    () => (session ? datedLogs(journal).filter((l) => l.sessionId === session.id) : []),
    [session, journal],
  );
  const cragError = !form.cragId ? 'Choose a crag.' : undefined;
  const dateError = !isRealDate(form.dateIso)
    ? 'Enter a real date as YYYY-MM-DD.'
    : form.dateIso > today && form.dateIso !== session?.dateIso
      ? 'The date cannot be in the future.'
      : undefined;
  const cragName =
    session && form.cragId === session.cragId ? session.cragName : CRAG_DIRECTORY.find((c) => c.id === form.cragId)?.name;
  const sameDay = !session && journal.sessions.some((s) => s.cragId === form.cragId && s.dateIso === form.dateIso);

  const save = (thenAdd = false) => {
    setSubmitted(true);
    if (cragError || dateError) return;
    Keyboard.dismiss();
    // Changing the date moves every line of the session, so it is confirmed first.
    if (session && lines.length && form.dateIso !== session.dateIso && !moving) {
      setMoving(true);
      return;
    }
    setMoving(false);
    const parsedDuration = form.durationText.trim() ? Number(form.durationText.trim()) : undefined;
    const visitPayload = {
      cragId: form.cragId,
      dateIso: form.dateIso,
      title: form.title,
      durationMinutes: parsedDuration,
      notes: form.notes,
      visibility: form.visibility,
    };
    void sheet.write(async () => {
      const change = await edit(session ? reviseVisit(session.id, visitPayload) : addVisit(visitPayload));
      const savedId = session?.id ?? change.put.sessions[0]?.id;
      if (savedId) setActivityPhotos(savedId, form.photos, 'outdoor_session');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showToast({ message: session ? 'Session updated.' : thenAdd ? 'Session saved.' : 'Visit saved.' });
      if (session) {
        // Only spaces changed: nothing was written, so show what is stored.
        if (!change.put.sessions.length) setForm(initial);
        return 'stay';
      }
      if (!thenAdd) return;
      onCreated(change.put.sessions[0]!.id);
      return 'stay';
    }, 'Could not save. Try again.');
  };

  const detach = async (lineId: string) => {
    if (detaching.current.has(lineId)) return;
    const before = journal.logs.find((l) => l.id === lineId);
    if (!before) return;
    detaching.current.add(lineId);
    try {
      const change = await edit(detachLine(lineId));
      void Haptics.selectionAsync().catch(() => {});
      showToast(
        {
          message: 'Removed from this session. Still in your log.',
          onUndo: async () => {
            try {
              await edit(revertLine(before, change));
            } catch (e) {
              showToast({ message: messageFor(e, 'Could not undo.') });
            }
          },
        },
        UNDO_MS,
      );
    } catch (e) {
      showToast({ message: messageFor(e, 'Could not remove it. Try again.') });
    } finally {
      detaching.current.delete(lineId);
    }
  };

  if (picking) {
    return (
      <View style={styles.sheet}>
        <SheetHeader label="Choose a crag" onClose={() => setPicking(false)} closeLabel="Back to the session" />
        <CragPicker
          keyboardHeight={keyboardHeight}
          selectedId={form.cragId}
          saved={session}
          onSelect={(id) => {
            set({ cragId: id });
            setPicking(false);
          }}
        />
      </View>
    );
  }

  // Climbs are added to what is stored, so a new crag or date has to be saved first.
  const canAdd = !!session && form.cragId === session.cragId && form.dateIso === session.dateIso && !dirty;

  return (
    <View style={styles.sheet}>
      <SheetHeader
        label={!session ? 'New session' : lines.length ? 'Session' : 'Visit'}
        onClose={sheet.requestClose}
      />
      <ScrollView
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={[styles.content, { paddingBottom: primitives.spacing.xl + keyboardHeight }]}
      >
        <View style={styles.pad}>
          <Field label="Crag" error={submitted ? cragError : undefined} errorId="crag-error">
            {lines.length ? (
              <Text testID="crag-fixed" style={[typography.bodyEditorial, { color: tokens.text.primary }]}>
                {cragName}
              </Text>
            ) : (
              <PickerField
                testID="crag-field"
                label="Crag"
                placeholder="Choose a crag"
                value={cragName}
                invalid={submitted && !!cragError}
                onPress={() => {
                  Keyboard.dismiss();
                  setPicking(true);
                }}
              />
            )}
          </Field>
          <Field label="Date" error={submitted || form.dateIso.length === 10 ? dateError : undefined} errorId="date-error">
            <DateField value={form.dateIso} today={today} onChange={(dateIso) => set({ dateIso })} />
          </Field>
          {sameDay ? (
            <Text testID="same-day-note" style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              You already have a session at this crag on this day. Saving adds a separate one.
            </Text>
          ) : null}
          <Field label="Title (optional)">
            <Input
              testID="visit-title"
              label="Title"
              value={form.title}
              onChangeText={(title) => set({ title })}
              placeholder="e.g. Morning shade at Area 5"
            />
          </Field>
          <Field label="Duration in minutes (optional)">
            <View style={styles.durationChips}>
              {[60, 120, 180, 240].map((mins) => (
                <Chip
                  key={mins}
                  testID={`visit-duration-${mins}`}
                  label={`${mins / 60}h`}
                  selected={form.durationText.trim() === String(mins)}
                  onPress={() => set({ durationText: form.durationText.trim() === String(mins) ? '' : String(mins) })}
                />
              ))}
            </View>
            <Input
              testID="visit-duration"
              label="Duration"
              value={form.durationText}
              onChangeText={(t) => set({ durationText: t.replace(/\D/g, '') })}
              keyboardType="number-pad"
              placeholder="Minutes (e.g. 180)"
            />
          </Field>
          <Field label="Notes (optional)">
            <Input
              testID="visit-notes"
              label="Notes"
              value={form.notes}
              onChangeText={(notes) => set({ notes })}
              multiline
              textAlignVertical="top"
            />
          </Field>
          <Field label="Photos (optional)">
            <SamplePhotoPicker value={form.photos} onChange={(photos) => set({ photos })} />
          </Field>
          <Field label="Visibility">
            <VisibilityPicker
              value={form.visibility ?? 'followers'}
              onChange={(visibility) => set({ visibility })}
              testIDPrefix="visit-visibility"
            />
          </Field>
        </View>

        {session ? (
          <View style={styles.climbs}>
            <Text
              accessibilityRole="header"
              style={[typography.microLabel, styles.pad, { color: tokens.text.secondary }]}
            >
              Climbs in this session
            </Text>
            <Text testID="visit-climbs" style={[typography.bodyEditorial, styles.pad, { color: tokens.text.secondary }]}>
              {lines.length
                ? 'Removing a climb from the session keeps it in your log. To delete it, open it.'
                : 'No climbs yet: this counts as a visit.'}
            </Text>
            <View>
              {lines.map((line) => (
                <LineRow
                  key={line.id}
                  line={line}
                  climb={climbs?.get(climbKey(climbById.get(line.climbId)!))}
                  onPress={() => router.push({ pathname: '/entry/[entryId]', params: { entryId: line.id } })}
                  onDetach={() => void detach(line.id)}
                />
              ))}
            </View>
            <View style={styles.pad}>
              <InstrumentButton
                testID="entry-delete"
                label={lines.length ? 'Delete session' : 'Delete visit'}
                onPress={() => {
                  Keyboard.dismiss();
                  setAsking('delete');
                }}
              />
            </View>
          </View>
        ) : null}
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
        {sheet.failure ? (
          <Text
            testID="entry-failure"
            accessibilityLiveRegion="polite"
            style={[typography.bodyEditorial, { color: tokens.accent.alert }]}
          >
            {sheet.failure}
          </Text>
        ) : null}
        {asking === 'discard' ? (
          <Confirm
            testID="discard-confirm"
            question="Discard your changes?"
            keep="Keep editing"
            yes="Discard"
            onKeep={() => setAsking(null)}
            onYes={sheet.discard}
          />
        ) : asking === 'delete' && session ? (
          <Confirm
            question={lines.length ? 'Delete this session?' : 'Delete this visit?'}
            detail={
              [
                lines.length &&
                  `${lines.length === 1 ? 'Its 1 entry stays' : `Its ${lines.length} entries stay`} in your log on ${formatDate(session.dateIso)}, without a session.`,
                session.notes && 'The session notes are removed.',
              ]
                .filter(Boolean)
                .join(' ') || undefined
            }
            keep="Keep it"
            yes="Delete"
            onKeep={() => setAsking(null)}
            onYes={() => {
              setAsking(null);
              void sheet.write(async () => {
                const done = lines.length ? 'Session deleted. Its entries stay in your log.' : 'Visit deleted';
                if (!(await remove(deleteSession(session.id), done, restoreSession))) throw new Error('not deleted');
              }, 'Could not delete. Try again.');
            }}
          />
        ) : moving && session ? (
          <Confirm
            testID="move-confirm"
            question={`Move this session to ${formatDate(form.dateIso)}?`}
            detail={`${lines.length === 1 ? 'Its 1 entry moves' : `Its ${lines.length} entries move`} to that day too.`}
            keep="Keep editing"
            yes="Move"
            onKeep={() => setMoving(false)}
            onYes={() => save()}
          />
        ) : !session ? (
          <>
            <PrimaryButton testID="save-add" label="Save and add climbs" onPress={() => save(true)} disabled={sheet.busy} />
            <InstrumentButton testID="log-save" label="Save without climbs" onPress={() => save()} />
          </>
        ) : canAdd ? (
          <PrimaryButton
            testID="session-add-climb"
            label="Add a climb"
            onPress={() => router.push({ pathname: '/entry/new', params: { sessionId: session.id } })}
          />
        ) : (
          <PrimaryButton testID="log-save" label="Save changes" onPress={() => save()} disabled={sheet.busy} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  missing: { padding: primitives.spacing.xl, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xl },
  content: { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs },
  pad: { paddingHorizontal: primitives.spacing.lg },
  durationChips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.xs },
  climbs: { marginTop: primitives.spacing.xl, gap: primitives.spacing.md },
  footer: {
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.md,
    borderTopWidth: 1,
  },
});
