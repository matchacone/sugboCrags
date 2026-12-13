import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Flag, MapPin, Trash, TrendingUp, Unlink } from 'lucide-react-native';
import type { ProjectMark, Session } from '../../data/schema';
import { formatGrade } from '../../lib/grades';
import type { DatedLog } from '../../lib/journal';
import { formatTries } from '../../lib/journal-stats';
import { deleteLine, deleteMark } from '../../lib/journal-edit';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { formatDate } from '../ticks/dates';
import { Confirm } from './formParts';
import { outcomeLabel, type ClimbSummary } from './journalView';
import { useDelete } from './sheetHooks';

type Icon = typeof MapPin;

/** A tappable row with an icon, a title, a mono detail line, a note and an optional delete. */
export function Row({
  testID,
  icon: RowIcon,
  title,
  meta,
  note,
  onPress,
  onDelete,
  deleteLabel,
  deleteIcon: DeleteIcon = Trash,
  indent,
}: {
  testID: string;
  icon: Icon;
  title: string;
  meta: string;
  note?: string;
  /** Without it the row is not a button. */
  onPress?: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  /** For an action that is not a delete. */
  deleteIcon?: Icon;
  indent?: boolean;
}) {
  const { tokens } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: tokens.border.hairline }]}>
      <Pressable
        testID={testID}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : 'text'}
        accessibilityLabel={[title, meta, note].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.main, indent && styles.indent, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
      >
        <RowIcon size={18} strokeWidth={1.5} color={tokens.text.secondary} />
        <View style={styles.body}>
          <Text style={[typography.routeTitle, { color: tokens.text.primary }]} numberOfLines={1}>
            {title}
          </Text>
          {meta ? (
            <Text testID={`${testID}-meta`} style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={2}>
              {meta}
            </Text>
          ) : null}
          {note ? (
            <Text style={[typography.bodyEditorial, styles.note, { color: tokens.text.secondary }]} numberOfLines={2}>
              {note}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {onDelete ? (
        <Pressable
          testID={`${testID}-delete`}
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel={deleteLabel}
          style={({ pressed }) => [styles.delete, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <DeleteIcon size={18} strokeWidth={1.5} color={tokens.text.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A row whose delete asks first, then offers Undo. */
function AskingRow({ confirm, onYes, ...row }: React.ComponentProps<typeof Row> & {
  confirm: { question: string; detail: string };
  onYes: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Row {...row} onDelete={() => setAsking(true)} />
      {asking ? (
        <View style={styles.ask}>
          <Confirm
            {...confirm}
            keep="Keep it"
            yes="Delete"
            onKeep={() => setAsking(false)}
            onYes={() => {
              setAsking(false);
              onYes();
            }}
          />
        </View>
      ) : null}
    </>
  );
}

const upper = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).map((p) => (p as string).toUpperCase()).join(' · ');

/**
 * One log line. With `climb` it leads with the climb's name (My log); without it, with the date
 * (climb history).
 */
export function LineRow({
  line,
  climb,
  onPress,
  deletable,
  onDetach,
  indent,
}: {
  line: DatedLog;
  climb?: ClimbSummary;
  onPress: () => void;
  deletable?: boolean;
  /** On a session's screen: take the line out of the session, keeping it. */
  onDetach?: () => void;
  indent?: boolean;
}) {
  const { gradeSystem } = useTheme();
  const remove = useDelete();
  const sent = line.outcome === 'sent';
  const meta = [
    // Grades keep their case (6a is not 6A); the words around them are uppercased.
    climb?.gradeText,
    upper(
      climb?.custom && 'Custom',
      outcomeLabel(line),
      line.tries !== undefined && `${line.tries} ${line.tries === 1 ? 'try' : 'tries'}`,
      line.pitchLabel && `Pitch ${line.pitchLabel}`,
      // My log groups a session's lines under it; history and the route sheet say it here.
      !climb && line.sessionId !== undefined && 'In a session',
      line.stars && `${line.stars}/5`,
    ),
    line.perceivedGradeFr ? `FELT ${formatGrade(line.perceivedGradeFr, gradeSystem)}` : '',
    upper(climb?.cragName),
  ]
    .filter(Boolean)
    .join(' · ');
  const props = {
    testID: `line-${line.id}`,
    icon: sent ? Check : TrendingUp,
    title: climb ? climb.name : formatDate(line.dateIso),
    meta,
    note: line.notes,
    onPress,
    indent,
  };
  if (onDetach) {
    return <Row {...props} onDelete={onDetach} deleteIcon={Unlink} deleteLabel={`Remove ${props.title} from this session`} />;
  }
  if (!deletable) return <Row {...props} />;
  return (
    <AskingRow
      {...props}
      deleteLabel={`Delete the ${sent ? 'send' : 'entry'} of ${formatDate(line.dateIso)}`}
      confirm={{
        question: sent ? 'Delete this send?' : 'Delete this entry?',
        detail: 'It is removed from My log and Route ticks: they are the same record. The climb and project stay.',
      }}
      onYes={() => void remove(deleteLine(line.id), sent ? 'Send deleted' : 'Entry deleted')}
    />
  );
}

export function MarkRow({
  mark,
  climb,
  onPress,
  deletable,
}: {
  mark: ProjectMark;
  climb?: ClimbSummary;
  onPress?: () => void;
  deletable?: boolean;
}) {
  const remove = useDelete();
  const props = {
    testID: `mark-${mark.id}`,
    icon: Flag,
    title: climb ? climb.name : formatDate(mark.dateIso),
    meta: [
      climb?.gradeText,
      upper(climb?.custom && 'Custom', 'Marked as project', mark.pitchLabel && `Pitch ${mark.pitchLabel}`, climb?.cragName),
    ]
      .filter(Boolean)
      .join(' · '),
    note: mark.notes,
    onPress,
  };
  if (!deletable) return <Row {...props} />;
  return (
    <AskingRow
      {...props}
      deleteLabel={`Remove the project mark of ${formatDate(mark.dateIso)}`}
      confirm={{ question: 'Remove this project mark?', detail: 'Your attempts and sends stay.' }}
      onYes={() => void remove(deleteMark(mark.id), 'Project removed')}
    />
  );
}

export function VisitRow({ session, onPress }: { session: Session; onPress: () => void }) {
  return (
    <Row
      testID={`visit-${session.id}`}
      icon={MapPin}
      title={session.cragName}
      meta="VISIT · NO CLIMBS LOGGED"
      note={session.notes}
      onPress={onPress}
    />
  );
}

/** "3 SENDS · 5+ TRIES · PROJECT". */
export const climbMeta = (climb: ClimbSummary) =>
  [
    climb.gradeText,
    upper(
      climb.custom && 'Custom',
      climb.sendCount ? `${climb.sendCount} ${climb.sendCount === 1 ? 'send' : 'sends'}` : climb.lines.length ? 'Not sent' : false,
      climb.lines.length > 0 && climb.tries.known > 0 && `${formatTries(climb.tries)} ${climb.tries.known === 1 && !climb.tries.unknown ? 'try' : 'tries'}`,
      climb.marks.length > 0 && 'Project',
      climb.cragName,
    ),
  ]
    .filter(Boolean)
    .join(' · ');

export function ClimbRow({ climb, onPress }: { climb: ClimbSummary; onPress: () => void }) {
  return (
    <Row testID={`climb-${climb.climbId}`} icon={climb.sent ? Check : TrendingUp} title={climb.name} meta={climbMeta(climb)} onPress={onPress} />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: 1 },
  main: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
  },
  indent: { paddingLeft: primitives.spacing.xxl },
  body: { flex: 1, gap: 2 },
  note: { fontSize: 13, lineHeight: 18 },
  delete: { width: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  ask: { paddingHorizontal: primitives.spacing.lg, paddingVertical: primitives.spacing.md },
});
