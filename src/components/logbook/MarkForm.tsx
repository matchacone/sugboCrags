import React, { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ProjectMark } from '../../data/schema';
import { isRealDate } from '../../lib/dates';
import { reviseMark } from '../../lib/journal-edit';
import { todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { PrimaryButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { DateField } from './DateField';
import { Confirm, Field, Input } from './formParts';
import { getDraft } from './formState';
import { climbName } from './journalView';
import { LoadError } from './LoadError';
import { useFormSheet } from './sheetHooks';

interface Props {
  markId: string;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export function MarkForm(props: Props) {
  const { journal, ready, loadError } = useAppState();
  const { tokens } = useTheme();
  const mark = journal.projectMarks.find((m) => m.id === props.markId);
  if (ready && mark) return <Editor key={mark.id} {...props} mark={mark} />;
  return (
    <View style={styles.sheet}>
      <SheetHeader label="Project mark" onClose={props.onClose} />
      <View style={styles.content}>
        {loadError ? <LoadError message={loadError} /> : (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            {ready ? 'This project mark no longer exists.' : 'Loading your log...'}
          </Text>
        )}
      </View>
    </View>
  );
}

function Editor({ mark, onClose, onDirtyChange }: Props & { mark: ProjectMark }) {
  const { journal, edit } = useAppState();
  const { tokens, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const climb = journal.climbs.find((c) => c.id === mark.climbId);
  const today = todayIso();
  const [draftKey] = useState(() => 'mark:' + mark.id + ':' + mark.updatedAt);
  const [initial] = useState({ dateIso: mark.dateIso, notes: mark.notes ?? '' });
  const [form, setForm] = useState(() => getDraft<typeof initial>(draftKey) ?? initial);
  const dirty = initial.dateIso !== form.dateIso || initial.notes !== form.notes;
  const sheet = useFormSheet({
    draftKey, form, dirty, inStep: false, leaveStep: () => {}, onClose, onCancel: onClose, onDirtyChange,
  });
  const error = !isRealDate(form.dateIso)
    ? 'Enter a real date as YYYY-MM-DD.'
    : form.dateIso > today && form.dateIso !== initial.dateIso
      ? 'The date cannot be in the future.'
      : undefined;
  const save = () => {
    if (error || !dirty) return;
    Keyboard.dismiss();
    void sheet.write(async () => {
      await edit(reviseMark(mark.id, form.dateIso, form.notes));
      showToast({ message: 'Project mark updated.' });
    }, 'Could not save. Try again.');
  };

  return (
    <View style={styles.sheet}>
      <SheetHeader label="Edit project mark" onClose={sheet.requestClose} />
      <ScrollView
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, sheet.keyboardHeight) + primitives.spacing.lg }]}
      >
        {climb ? <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{climbName(climb)}</Text> : null}
        <Field label="Date">
          <DateField value={form.dateIso} today={today} error={error} onChange={(dateIso) => setForm({ ...form, dateIso })} />
        </Field>
        <Field label="Notes (optional)">
          <Input testID="mark-notes" label="Notes" multiline textAlignVertical="top" value={form.notes}
            onChangeText={(notes) => setForm({ ...form, notes })} />
        </Field>
        {sheet.failure ? (
          <Text accessibilityLiveRegion="polite" style={[typography.bodyEditorial, { color: tokens.accent.alert }]}>
            {sheet.failure}
          </Text>
        ) : null}
        {sheet.asking === 'discard' ? (
          <Confirm testID="discard-confirm" question="Discard your changes?" keep="Keep editing" yes="Discard"
            onKeep={() => sheet.setAsking(null)} onYes={sheet.discard} />
        ) : (
          <PrimaryButton testID="log-save" label="Save changes" onPress={save} disabled={sheet.busy || !dirty || !!error} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  content: {
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    gap: primitives.spacing.md,
  },
});
