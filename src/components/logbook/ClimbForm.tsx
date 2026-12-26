import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CRAG_DIRECTORY, GRADE_CHART, getCrag, getRoute, getSector } from '../../data';
import type { ClimbingDiscipline, ClimbLog, LogResult, Session } from '../../data/schema';
import { formatGrade } from '../../lib/grades';
import { climbKey } from '../../lib/journal';
import { addLine, canMoveClimb, deleteLine, marksOf, reviseLine, undoAdd } from '../../lib/journal-edit';
import { SENT_STYLES, TICK_STYLE_LABEL, todayIso } from '../../lib/ticks';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { GradeBadge } from '../routes/GradeBadge';
import { formatDate } from '../ticks/dates';
import { StarInput } from '../ticks/Stars';
import { UNDO_MS } from '../ticks/undo';
import { PrimaryButton, InstrumentButton } from '../ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { CragPicker } from './CragPicker';
import { DateField } from './DateField';
import {
  choiceFrom,
  climbDraftKey,
  climbFormErrors,
  draftStillFits,
  fieldsFrom,
  formFromLine,
  getDraft,
  isOneTry,
  newClimbForm,
  outingAnswer,
  outingCandidates,
  type ClimbForm as Form,
  type Target,
} from './formState';
import { ChipWrap, Confirm, Field, Input, PickerField } from './formParts';
import { climbName, DISCIPLINE_LABEL, RESULT_LABEL } from './journalView';
import { LoadError } from './LoadError';
import { RoutePicker } from './RoutePicker';
import { messageFor, useDelete, useFormSheet } from './sheetHooks';
import { VisibilityPicker } from '../social/VisibilityPicker';

export interface ClimbFormProps {
  /** Edit this log line; leave out to log a new one. */
  logId?: string;
  /** Start a new line on this route, as a send to redpoint: the route sheet's Log ascent. */
  routeId?: string;
  /** Start a new line on a personal climb with these details filled in. */
  personal?: { cragId: string; name: string; gradeText: string };
  /** Start a new line on this climb. */
  climbId?: string;
  /** Start a new line in this session: its crag and date are fixed. */
  sessionId?: string;
  /** Called after a save or delete. */
  onClose: () => void;
  /** Called when the sheet is closed without saving. Defaults to onClose. */
  onCancel?: () => void;
  /** Called when unsaved input appears or clears. */
  onDirtyChange?: (dirty: boolean) => void;
}

/** Log a climb, or view, edit and delete one log line (SPEC §5.8). */
export function ClimbForm(props: ClimbFormProps) {
  const { ready, loadError, journal } = useAppState();
  const { tokens } = useTheme();
  const found = props.logId ? journal.logs.find((l) => l.id === props.logId) : undefined;
  // Held from the first time it is found, so deleting it does not blank the sheet while it closes.
  const [log, setLog] = useState(found);
  if (!log && found) setLog(found);

  const session = journal.sessions.find((s) => s.id === props.sessionId);
  const missing =
    !ready ||
    (props.logId && !log) ||
    (props.routeId && !getRoute(props.routeId)) ||
    (props.climbId && !journal.climbs.some((c) => c.id === props.climbId)) ||
    (props.sessionId && !session);
  if (!missing) return <FormView {...props} log={log} session={session} />;

  return (
    <View style={styles.sheet}>
      <SheetHeader label="Log" onClose={props.onCancel ?? props.onClose} />
      <View style={styles.missing}>
        {loadError ? (
          <LoadError message={loadError} />
        ) : (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            {!ready
              ? 'Loading your log…'
              : props.logId
                ? 'This entry no longer exists.'
                : props.climbId
                  ? 'This climb no longer exists.'
                  : props.sessionId
                    ? 'This session no longer exists.'
                    : 'Route not found.'}
          </Text>
        )}
      </View>
    </View>
  );
}

function FormView({
  log,
  routeId,
  personal,
  climbId,
  session,
  onClose,
  onCancel,
  onDirtyChange,
}: ClimbFormProps & { log?: ClimbLog; session?: Session }) {
  const { tokens, gradeSystem, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const { journal, edit } = useAppState();
  const remove = useDelete();
  const today = todayIso();

  const [initial] = useState<Form>(() => {
    if (log) return formFromLine(journal, log);
    if (routeId) {
      return newClimbForm(today, { target: { kind: 'route', routeId }, outcome: 'sent', sendStyle: 'redpoint' });
    }
    if (personal) {
      // Logged before under the same name and crag: add to that climb instead of making a second one.
      const same = journal.climbs.find((c) => !c.routeId && c.cragId === personal.cragId && c.name === personal.name);
      return newClimbForm(today, {
        ...(same
          ? { target: { kind: 'climb', climbId: same.id } }
          : { ...personal, target: { kind: 'custom' }, discipline: 'sport' }),
        outcome: 'sent',
        sendStyle: 'redpoint',
      });
    }
    if (session) return newClimbForm(today, { cragId: session.cragId, dateIso: session.dateIso });
    const linked = climbId && journal.climbs.find((c) => c.id === climbId && c.matchedAt);
    if (linked && linked.routeId) return newClimbForm(today, { target: { kind: 'route', routeId: linked.routeId } });
    return newClimbForm(today, climbId ? { target: { kind: 'climb', climbId } } : {});
  });
  // A draft made before the line or its session moved is not restored over it.
  const draftKey = climbDraftKey(journal, { log, routeId, session, climbId, personal });
  const [form, setForm] = useState<Form>(() => {
    const draft = getDraft<Form>(draftKey);
    return draft && draftStillFits(journal, draft) ? draft : initial;
  });
  const [step, setStep] = useState<'climb' | 'crag' | null>(null);
  const [ratingsOpen, setRatingsOpen] = useState(() => !!(form.stars || form.perceivedGradeFr));
  const [submitted, setSubmitted] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const noteFocused = useRef(false);
  const noteY = useRef(0);
  const set = (patch: Partial<Form>) => setForm((prev) => ({ ...prev, ...patch }));

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const sheet = useFormSheet({
    draftKey,
    form,
    dirty,
    inStep: step !== null,
    leaveStep: () => setStep(null),
    onClose,
    onCancel: onCancel ?? onClose,
    onDirtyChange,
  });
  const { asking, setAsking, keyboardHeight } = sheet;

  // Fields follow the note, so scroll to the note itself: just below the floating header.
  const showNote = () =>
    scrollRef.current?.scrollTo({ y: Math.max(0, noteY.current - SHEET_HEADER_HEIGHT), animated: true });
  // Wait until the keyboard's height has been added below, so there is room to scroll.
  useEffect(() => {
    if (keyboardHeight > 0 && noteFocused.current) showNote();
  }, [keyboardHeight]);

  const { target } = form;
  const climb =
    target?.kind === 'climb'
      ? journal.climbs.find((c) => c.id === target.climbId)
      : target?.kind === 'route'
        ? journal.climbs.find((c) => c.routeId === target.routeId)
        : undefined;
  const route = getRoute((target?.kind === 'route' ? target.routeId : climb?.routeId) ?? '');
  const custom = target?.kind === 'custom' || (!!climb && !climb.routeId);
  // A custom climb's own details: typed for a new one, editable while editing its line.
  const editsClimb = target?.kind === 'custom' || (!!log && custom);
  const title = route?.name ?? (climb ? climbName(climb) : target?.kind === 'custom' ? 'Your own climb' : undefined);
  const marked = !!climb && marksOf(journal, climbKey(climb)).length > 0;
  const outing = outingCandidates(journal, form);
  const answer = outingAnswer(journal, form);
  // Editing a session line cannot move it to another day's session in one step (reviseLine checks dates agree).
  const editableSessions = log && (!log.sessionId || form.dateIso === initial.dateIso) ? outing.sessions : [];
  // Editing: the session chosen for this line, if it still fits the crag and date on screen.
  const lineSession = log
    ? editableSessions.find((s) => s.id === (form.sessionId === undefined ? log.sessionId : form.sessionId))
    : session;
  const inSession = !!lineSession;
  const errors = climbFormErrors(
    journal,
    form,
    today,
    log ? { dateIso: initial.dateIso, outcome: log.outcome, name: custom ? initial.name : undefined } : undefined,
    !!session,
  );
  const shown = submitted ? errors : {};
  const dateError = submitted || form.dateIso.length === 10 ? errors.date : undefined;
  const oneTry = form.outcome === 'sent' && isOneTry(form.sendStyle);

  const pitches = route?.isMultiPitch && !(log && climb?.matchedAt) ? (route.pitches ?? []) : [];
  // A stored pitch the guidebook no longer lists is still offered, so saving keeps it.
  const pitchLabels = [...new Set([...pitches.map((p) => p.pitchLabel), ...(initial.pitchLabel ? [initial.pitchLabel] : [])])];
  // Grades within three steps of the listed one; the whole chart for ungraded projects.
  const gradeOptions = route
    ? GRADE_CHART.rows.filter(
        (r) =>
          route.gradeSortIndex == null ||
          Math.abs(r.sortIndex - route.gradeSortIndex) <= 3 ||
          r.fr === initial.perceivedGradeFr,
      )
    : [];
  const cragName = CRAG_DIRECTORY.find((c) => c.id === form.cragId)?.name ?? (climb?.cragId === form.cragId ? climb.cragName : undefined);

  const choose = (next: Target, name = '') => {
    set({
      target: next,
      name: next.kind === 'custom' ? name : '',
      gradeText: '',
      discipline: undefined,
      cragId: session ? session.cragId : next.kind === 'custom' ? form.cragId : '',
      pitchLabel: undefined,
      perceivedGradeFr: undefined,
      project: false,
      outing: undefined,
    });
    setStep(null);
  };

  const save = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    Keyboard.dismiss();
    void sheet.write(async () => {
      const fields = fieldsFrom(form);
      if (log) {
        const { cragId, name, gradeText, discipline, project } = form;
        await edit(
          reviseLine(log.id, {
            ...fields,
            project,
            sessionId: (lineSession?.id ?? null) === (log.sessionId ?? null) ? undefined : (lineSession?.id ?? null),
            custom: editsClimb ? { cragId, name, gradeText, discipline } : undefined,
          }),
        );
        showToast({ message: 'Entry updated.' });
      } else {
        const change = await edit(
          addLine({
            ...fields,
            climb: choiceFrom(form)!,
            project: form.project,
            sessionId: session?.id ?? (answer && answer !== 'separate' && answer !== 'new' ? answer : undefined),
            newSession: answer === 'new',
          }),
        );
        const what = form.outcome === 'sent' ? (form.sendStyle ? TICK_STYLE_LABEL[form.sendStyle] : 'Sent') : 'Attempt';
        showToast(
          {
            message: `${what} · ${title === 'Your own climb' ? form.name.trim() : title}${fields.pitchLabel ? ` ${fields.pitchLabel}` : ''}`,
            onUndo: async () => {
              try {
                await edit(undoAdd(change));
              } catch (e) {
                showToast({ message: messageFor(e, 'Could not undo.') });
              }
            },
          },
          UNDO_MS,
        );
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, 'Could not save. Try again.');
  };

  const confirmDelete = () => {
    setAsking(null);
    void sheet.write(async () => {
      if (!(await remove(deleteLine(log!.id), log!.outcome === 'sent' ? 'Send deleted' : 'Entry deleted'))) {
        throw new Error('not deleted');
      }
    }, 'Could not delete. Try again.');
  };

  if (step) {
    return (
      <View style={styles.sheet}>
        <SheetHeader
          label={step === 'climb' ? 'Choose a climb' : 'Choose a crag'}
          onClose={() => setStep(null)}
          closeLabel="Back to the entry"
        />
        {step === 'climb' ? (
          <RoutePicker journal={journal} cragId={session?.cragId} keyboardHeight={keyboardHeight} onSelect={choose} />
        ) : (
          <CragPicker
            keyboardHeight={keyboardHeight}
            selectedId={form.cragId}
            saved={climb?.cragId && climb.cragName && climb.region ? (climb as { cragId: string; cragName: string; region: string }) : undefined}
            onSelect={(id) => {
              set({ cragId: id });
              setStep(null);
            }}
          />
        )}
      </View>
    );
  }

  const label =
    routeId && route
      ? ['Log', getCrag(route.cragId)?.name, getSector(route.sectorId)?.name].filter(Boolean).join(' · ')
      : log
        ? 'Edit log entry'
        : session
          ? 'Add to session'
          : 'Log a climb';

  return (
    <View style={styles.sheet}>
      <SheetHeader label={label} onClose={sheet.requestClose} />
      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={[styles.content, { paddingBottom: primitives.spacing.xl + keyboardHeight }]}
      >
        {log || routeId ? (
          <View style={styles.titleRow}>
            <Text style={[styles.routeName, styles.name, { color: tokens.text.primary }]}>{title}</Text>
            {route ? <GradeBadge gradeFr={route.gradeFr} /> : null}
          </View>
        ) : (
          <Field label="Climb" error={shown.climb} errorId="climb-error">
            <PickerField
              testID="climb-field"
              label="Climb"
              placeholder="Choose a climb"
              value={title}
              invalid={!!shown.climb}
              onPress={() => {
                Keyboard.dismiss();
                setStep('climb');
              }}
            />
          </Field>
        )}

        {editsClimb ? (
          <>
            <Field label="Route name" error={shown.name} errorId="name-error">
              <Input testID="route-name" label="Route name" value={form.name} onChangeText={(name) => set({ name })} />
            </Field>
            <Field label="Crag" error={shown.crag} errorId="crag-error">
              {!session && (!log || canMoveClimb(journal, log.climbId)) ? (
                <PickerField
                  testID="crag-field"
                  label="Crag"
                  placeholder="Choose a crag"
                  value={cragName}
                  invalid={!!shown.crag}
                  onPress={() => {
                    Keyboard.dismiss();
                    setStep('crag');
                  }}
                />
              ) : (
                <Text testID="crag-fixed" style={[typography.bodyEditorial, { color: tokens.text.primary }]}>
                  {cragName}
                </Text>
              )}
            </Field>
            <Field label="Grade (optional)">
              <Input
                testID="grade-text"
                label="Grade"
                value={form.gradeText}
                onChangeText={(gradeText) => set({ gradeText })}
                placeholder="As you write it: 6b, V3, 5.11a"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </Field>
            <Field label="Discipline (optional)">
              <ChipWrap>
                {(Object.keys(DISCIPLINE_LABEL) as ClimbingDiscipline[]).map((d) => (
                  <Chip
                    key={d}
                    testID={`discipline-${d}`}
                    label={DISCIPLINE_LABEL[d]}
                    selected={form.discipline === d}
                    onPress={() => set({ discipline: form.discipline === d ? undefined : d })}
                  />
                ))}
              </ChipWrap>
            </Field>
          </>
        ) : null}

        {route?.ropeWarning ? (
          <Text testID="log-rope-warning" style={[typography.bodyEditorial, { color: tokens.accent.alert }]}>
            {route.ropeWarning}
          </Text>
        ) : null}

        <Field label="Result" error={shown.outcome} errorId="outcome-error">
          <ChipWrap>
            {(Object.keys(RESULT_LABEL) as LogResult[]).map((r) => (
              <Chip
                key={r}
                keepCase
                testID={`result-${r}`}
                label={RESULT_LABEL[r]}
                selected={form.outcome === r}
                onPress={() => set({ outcome: r })}
              />
            ))}
          </ChipWrap>
        </Field>

        {form.outcome === 'sent' ? (
          <Field label="Style (optional)">
            <ChipWrap>
              {SENT_STYLES.map((s) => (
                <Chip
                  key={s}
                  keepCase
                  testID={`style-${s}`}
                  label={TICK_STYLE_LABEL[s]}
                  selected={form.sendStyle === s}
                  onPress={() => set({ sendStyle: form.sendStyle === s ? undefined : s })}
                />
              ))}
            </ChipWrap>
          </Field>
        ) : null}

        <Field label="Tries (optional)" error={shown.tries} errorId="tries-error">
          {oneTry ? (
            <Text testID="one-try" style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              1 try
            </Text>
          ) : (
            <Input
              testID="tries"
              label="Tries"
              value={form.tries}
              onChangeText={(tries) => set({ tries })}
              placeholder="Number of tries"
              keyboardType="number-pad"
            />
          )}
        </Field>

        <Field label="Date" error={inSession ? undefined : dateError} errorId="date-error">
          {lineSession ? (
            <Text testID="session-date" style={[typography.bodyEditorial, { color: tokens.text.primary }]}>
              {formatDate(lineSession.dateIso)} · session at {lineSession.cragName}
            </Text>
          ) : (
            <DateField value={form.dateIso} today={today} onChange={(dateIso) => set({ dateIso })} />
          )}
        </Field>

        {log && editableSessions.length ? (
          <Field label="Session">
            <ChipWrap>
              <Chip
                testID="session-none"
                label="No session"
                selected={!lineSession}
                onPress={() => set({ sessionId: null })}
              />
              {editableSessions.map((s, i) => (
                <Chip
                  key={s.id}
                  testID={`session-${s.id}`}
                  label={editableSessions.length > 1 ? `In session ${i + 1}` : 'In the session'}
                  accessibilityLabel={`In the session${s.notes ? `: ${s.notes}` : ''}`}
                  selected={lineSession?.id === s.id}
                  onPress={() => set({ sessionId: s.id })}
                />
              ))}
            </ChipWrap>
          </Field>
        ) : null}

        {!log && !session && outing.sessions.length ? (
          <Field label="Same outing?" error={shown.outing} errorId="outing-error">
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              You already have a session at this crag on this day.
            </Text>
            <ChipWrap>
              {outing.sessions.map((s, i) => (
                <Chip
                  key={s.id}
                  testID={`outing-${s.id}`}
                  label={outing.sessions.length > 1 ? `Add to session ${i + 1}` : 'Add to that session'}
                  accessibilityLabel={`Add to the session${s.notes ? `: ${s.notes}` : ''}`}
                  selected={answer === s.id}
                  onPress={() => set({ outing: { for: outing.key, answer: s.id } })}
                />
              ))}
              <Chip
                testID="outing-new"
                label="Start a new session"
                selected={answer === 'new'}
                onPress={() => set({ outing: { for: outing.key, answer: 'new' } })}
              />
              <Chip
                testID="outing-separate"
                label="Keep separate"
                selected={answer === 'separate'}
                onPress={() => set({ outing: { for: outing.key, answer: 'separate' } })}
              />
            </ChipWrap>
          </Field>
        ) : null}

        {pitchLabels.length ? (
          <Field label="Pitch">
            <ChipWrap>
              <Chip
                testID="pitch-all"
                label="Full route"
                selected={!form.pitchLabel}
                onPress={() => set({ pitchLabel: undefined })}
              />
              {pitchLabels.map((p) => {
                const grade = pitches.find((x) => x.pitchLabel === p)?.gradeFr;
                return (
                  <Chip
                    key={p}
                    testID={`pitch-${p}`}
                    label={grade ? `${p} · ${formatGrade(grade, gradeSystem)}` : p}
                    keepCase
                    accessibilityLabel={grade ? `Pitch ${p}, grade ${formatGrade(grade, gradeSystem)}` : `Pitch ${p}`}
                    selected={form.pitchLabel === p}
                    onPress={() => set({ pitchLabel: p })}
                  />
                );
              })}
            </ChipWrap>
          </Field>
        ) : null}

        <Field label="Project">
          {marked ? (
            <Text testID="already-project" style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              In your projects. Remove it from the climb history.
            </Text>
          ) : (
            <ChipWrap>
              <Chip
                testID="mark-project"
                label="Mark as a project"
                selected={form.project}
                onPress={() => set({ project: !form.project })}
              />
            </ChipWrap>
          )}
        </Field>

        <Pressable
          testID="toggle-ratings"
          accessibilityRole="button"
          accessibilityState={{ expanded: ratingsOpen }}
          onPress={() => setRatingsOpen((open) => !open)}
          style={({ pressed }) => [styles.ratings, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>
            {gradeOptions.length ? 'Stars and felt grade' : 'Stars'}
          </Text>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            {ratingsOpen ? 'Hide' : form.stars || form.perceivedGradeFr ? 'Edit' : 'Add'}
          </Text>
        </Pressable>
        {ratingsOpen ? (
          <>
            <Field label="Stars">
              <StarInput value={form.stars} onChange={(stars) => set({ stars })} />
            </Field>

            {gradeOptions.length ? (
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
                      selected={form.perceivedGradeFr === g.fr}
                      onPress={() => set({ perceivedGradeFr: form.perceivedGradeFr === g.fr ? undefined : g.fr })}
                    />
                  ))}
                </ScrollView>
              </Field>
            ) : null}
          </>
        ) : null}

        <View
          testID="note-field"
          onLayout={(e) => {
            noteY.current = e.nativeEvent.layout.y;
          }}
        >
          <Field label="Note">
            {/* No length limit: an imported note must never be cut short. */}
            <Input
              testID="log-notes"
              label="Note"
              value={form.notes}
              onChangeText={(notes) => set({ notes })}
              placeholder="Beta, conditions, partner"
              multiline
              textAlignVertical="top"
              onFocus={() => {
                noteFocused.current = true;
                if (keyboardHeight > 0) showNote();
              }}
              onBlur={() => {
                noteFocused.current = false;
              }}
            />
          </Field>
        </View>

        {!inSession ? (
          <Field label="Visibility">
            <VisibilityPicker
              value={form.visibility ?? 'followers'}
              onChange={(visibility) => set({ visibility })}
              testIDPrefix="climb-visibility"
            />
          </Field>
        ) : null}

        {log ? (
          <InstrumentButton
            testID="entry-delete"
            label={log.outcome === 'sent' ? 'Delete this send' : 'Delete entry'}
            onPress={() => {
              Keyboard.dismiss();
              setAsking('delete');
            }}
            style={styles.delete}
          />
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
            question="Discard this log?"
            keep="Keep editing"
            yes="Discard"
            onKeep={() => setAsking(null)}
            onYes={sheet.discard}
          />
        ) : asking === 'delete' && log ? (
          <Confirm
            question={log.outcome === 'sent' ? 'Delete this send?' : 'Delete this entry?'}
            detail="It is removed from My log and Route ticks: they are the same record. The climb and project stay."
            keep="Keep it"
            yes="Delete"
            onKeep={() => setAsking(null)}
            onYes={confirmDelete}
          />
        ) : (
          <PrimaryButton testID="log-save" label="Save" onPress={save} disabled={sheet.busy} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  routeName: { fontFamily: fonts.semiBold, fontSize: 20, lineHeight: 26 },
  ratings: { marginTop: primitives.spacing.lg, flexDirection: 'row', flexWrap: 'wrap', minHeight: 48, alignItems: 'center', justifyContent: 'space-between', gap: primitives.spacing.sm },
  sheet: { flex: 1 },
  missing: { padding: primitives.spacing.xl, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xl },
  // The glass header floats over the top of the scroll area.
  content: { padding: primitives.spacing.lg, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.md },
  name: { flex: 1, paddingTop: 2 },
  bleed: { marginHorizontal: -primitives.spacing.lg },
  gradeScroll: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  delete: { marginTop: primitives.spacing.xl },
  footer: {
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.md,
    borderTopWidth: 1,
  },
});
