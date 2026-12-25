import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Flame, Trash2 } from 'lucide-react-native';
import { SAMPLE_PHOTO_SOURCES } from '../../src/data/mock-social';
import { formatDuration, GYM_DISCIPLINE_LABEL, GYM_FOCUS_LABEL } from '../../src/lib/gym-sessions-db';
import { deleteLine, deleteSession, restore, restoreSession, reviseLine, reviseVisit } from '../../src/lib/journal-edit';
import type { ActivityVisibility, ReportReason } from '../../src/lib/social-types';
import { TICK_STYLE_LABEL } from '../../src/lib/ticks';
import { useAppState } from '../../src/state/AppState';
import { useSocial } from '../../src/state/SocialState';
import { m3Shape, shape } from '../../src/theme/shape';
import { useTheme } from '../../src/theme/ThemeProvider';
import { fonts, primitives, typography } from '../../src/theme/tokens';
import { Confirm } from '../../src/components/logbook/formParts';
import { GradeBadge } from '../../src/components/routes/GradeBadge';
import { Chip } from '../../src/components/routes/Chip';
import { VisibilityPicker } from '../../src/components/social/VisibilityPicker';
import { formatDate } from '../../src/components/ticks/dates';
import { UNDO_MS } from '../../src/components/ticks/undo';
import { InstrumentButton } from '../../src/components/ui/Primitives';
import { StateView } from '../../src/components/ui/M3';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../../src/components/ui/SheetHeader';

const param = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '');

const REPORT_REASONS: readonly { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'inappropriate', label: 'Inappropriate' },
  { value: 'misleading', label: 'Misleading' },
  { value: 'other', label: 'Other' },
];

export default function ActivityDetailScreen() {
  const { scrollRate, tokens, showToast } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activityId } = useLocalSearchParams<{ activityId: string }>();
  const id = param(activityId);

  const { journal, gymSessions, edit, updateGymSession, deleteGymSession, restoreGymSession } = useAppState();
  const {
    getActivity,
    getComments,
    toggleKudo,
    addComment,
    deleteComment,
    blockUser,
    reportContent,
    getActivityPhotos,
    setActivityPhotos,
  } = useSocial();

  const activity = getActivity(id);
  const comments = getComments(id);
  const [draftComment, setDraftComment] = useState('');
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingVisibility, setEditingVisibility] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('inappropriate');

  if (!activity) {
    return (
      <View style={[styles.screen, { backgroundColor: tokens.bg.surface }]}>
        <SheetHeader label="Activity" onClose={() => router.dismiss()} />
        <View style={[styles.empty, { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg }]}>
          <StateView
            variant="empty"
            title="This activity is no longer available."
            description="It may have been deleted or hidden."
          />
        </View>
      </View>
    );
  }

  const isIndoor = activity.kind === 'gym_session';
  const isOwner = !!activity.author.isViewer;

  const onPostComment = () => {
    const created = addComment(activity.id, draftComment);
    if (created) setDraftComment('');
  };

  const onEditOwn = () => {
    if (!activity.sourceId) return;
    if (activity.kind === 'gym_session') {
      router.push({ pathname: '/entry/gym-session', params: { sessionId: activity.sourceId } });
    } else if (activity.kind === 'outdoor_send') {
      router.push({ pathname: '/entry/[entryId]', params: { entryId: activity.sourceId } });
    } else {
      router.push({ pathname: '/entry/[entryId]', params: { entryId: activity.sourceId, type: 'visit' } });
    }
  };

  const onChangeVisibility = async (nextVisibility: ActivityVisibility) => {
    if (!activity.sourceId || nextVisibility === activity.visibility) {
      setEditingVisibility(false);
      return;
    }
    try {
      if (activity.kind === 'gym_session') {
        const stored = gymSessions.find((s) => s.id === activity.sourceId);
        if (!stored) return;
        await updateGymSession(stored.id, {
          gymId: stored.gymId,
          gymName: stored.gymName,
          city: stored.city,
          region: stored.region,
          dateIso: stored.dateIso,
          durationMinutes: stored.durationMinutes,
          focus: stored.focus,
          disciplines: stored.disciplines,
          notes: stored.notes,
          visibility: nextVisibility,
        });
      } else if (activity.kind === 'outdoor_session') {
        const stored = journal.sessions.find((s) => s.id === activity.sourceId);
        if (!stored) return;
        await edit(
          reviseVisit(stored.id, {
            cragId: stored.cragId,
            dateIso: stored.dateIso,
            durationMinutes: stored.durationMinutes,
            title: stored.title,
            notes: stored.notes,
            visibility: nextVisibility,
          }),
        );
      } else {
        const stored = journal.logs.find((l) => l.id === activity.sourceId);
        if (!stored) return;
        await edit(
          reviseLine(stored.id, {
            dateIso: stored.dateIso ?? activity.occurredOn,
            outcome: stored.outcome,
            tries: stored.tries,
            sendStyle: stored.sendStyle,
            pitchLabel: stored.pitchLabel,
            stars: stored.stars,
            perceivedGradeFr: stored.perceivedGradeFr,
            notes: stored.notes,
            visibility: nextVisibility,
          }),
        );
      }
      setEditingVisibility(false);
      showToast({ message: `Visibility · ${nextVisibility}` });
    } catch {
      showToast({ message: 'Could not update visibility.' });
    }
  };

  const onConfirmDelete = async () => {
    if (!activity.sourceId) return;
    setConfirmDelete(false);
    try {
      if (activity.kind === 'gym_session') {
        const savedPhotos = getActivityPhotos(activity.sourceId);
        const deleted = await deleteGymSession(activity.sourceId);
        if (!deleted) return;
        setActivityPhotos(activity.sourceId, [], 'gym_session');
        router.dismiss();
        showToast(
          {
            message: `Deleted · ${deleted.gymName}`,
            onUndo: async () => {
              await restoreGymSession(deleted);
              setActivityPhotos(deleted.id, savedPhotos, 'gym_session');
            },
          },
          UNDO_MS,
        );
      } else if (activity.kind === 'outdoor_session') {
        const savedPhotos = getActivityPhotos(activity.sourceId);
        const sourceId = activity.sourceId;
        const change = await edit(deleteSession(sourceId));
        setActivityPhotos(sourceId, [], 'outdoor_session');
        router.dismiss();
        showToast(
          {
            message: `Deleted · ${activity.placeName}`,
            onUndo: async () => {
              await edit(restoreSession(change));
              setActivityPhotos(sourceId, savedPhotos, 'outdoor_session');
            },
          },
          UNDO_MS,
        );
      } else {
        const savedPhotos = getActivityPhotos(activity.sourceId);
        const sourceId = activity.sourceId;
        const change = await edit(deleteLine(sourceId));
        setActivityPhotos(sourceId, [], 'outdoor_send');
        router.dismiss();
        showToast(
          {
            message: `Deleted · ${activity.sends?.[0]?.name ?? activity.placeName}`,
            onUndo: async () => {
              await edit(restore(change));
              setActivityPhotos(sourceId, savedPhotos, 'outdoor_send');
            },
          },
          UNDO_MS,
        );
      }
    } catch {
      showToast({ message: 'Could not delete activity.' });
    }
  };

  const onSubmitReport = () => {
    reportContent('activity', activity.id, reportReason);
    setReporting(false);
    showToast({ message: 'Report submitted.' });
  };

  const onConfirmBlock = () => {
    blockUser(activity.author.id);
    setConfirmBlock(false);
    router.dismiss();
    showToast({ message: `Blocked @${activity.author.handle}` });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: tokens.bg.surface }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SheetHeader label={isIndoor ? 'Gym session' : 'Outdoor log'} onClose={() => router.dismiss()} />

      <ScrollView
        decelerationRate={scrollRate}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={styles.body}
      >
        <Pressable
          testID="detail-author"
          onPress={() => router.push({ pathname: '/climber/[handle]', params: { handle: activity.author.handle } })}
          accessibilityRole="button"
          style={styles.authorHeader}
        >
          <View style={styles.authorMeta}>
            <Text style={[typography.sectionHeader, { color: tokens.text.primary }]}>
              {activity.author.displayName}
            </Text>
            <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
              @{activity.author.handle} · {formatDate(activity.occurredOn)}
              {activity.durationMinutes ? ` · ${formatDuration(activity.durationMinutes)}` : ''}
            </Text>
          </View>
          <View style={[styles.tag, shape.tag, { borderColor: isIndoor ? tokens.border.strong : tokens.accent.primary }]}>
            <Text style={[typography.microLabel, { color: isIndoor ? tokens.text.secondary : tokens.accent.primary }]}>
              {isIndoor ? 'INDOOR' : 'OUTDOOR'}
            </Text>
          </View>
        </Pressable>

        <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>
          {activity.placeName}
          {activity.region ? ` · ${activity.region}` : ''}
        </Text>

        {activity.title ? (
          <Text style={[typography.sectionHeader, { color: tokens.text.primary }]}>{activity.title}</Text>
        ) : null}

        {isIndoor && activity.gymFocus ? (
          <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
            FOCUS: {GYM_FOCUS_LABEL[activity.gymFocus].toUpperCase()}
            {activity.gymDisciplines?.length
              ? ` · ${activity.gymDisciplines.map((d) => GYM_DISCIPLINE_LABEL[d]).join(' / ')}`
              : ''}
          </Text>
        ) : null}

        {!isIndoor && activity.sends?.length ? (
          <View style={[styles.sendsBox, { borderColor: tokens.border.hairline }]}>
            {activity.sends.map((s, idx) => (
              <View key={`${s.routeId ?? s.name}-${idx}`} style={[styles.sendRow, { borderBottomColor: tokens.border.hairline }]}>
                <GradeBadge gradeFr={s.gradeText ?? '-'} />
                <View style={styles.sendInfo}>
                  <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>
                    {s.name}
                    {s.pitchLabel ? ` (${s.pitchLabel})` : ''}
                  </Text>
                  <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
                    {s.outcome === 'sent'
                      ? (s.sendStyle ? TICK_STYLE_LABEL[s.sendStyle] : 'Sent').toUpperCase()
                      : 'ATTEMPT'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {activity.notes ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{activity.notes}</Text>
        ) : null}

        {activity.photos.length > 0 ? (
          <View style={styles.gallery}>
            {activity.photos.map((photo) => {
              const source = photo.photoKey ? SAMPLE_PHOTO_SOURCES[photo.photoKey] : photo.uri ? { uri: photo.uri } : null;
              if (!source) return null;
              return (
                <Image
                  key={photo.id}
                  source={source}
                  style={[styles.galleryPhoto, shape.card, { borderColor: tokens.border.hairline }]}
                  contentFit="cover"
                />
              );
            })}
          </View>
        ) : null}

        <View style={styles.actionBar}>
          <InstrumentButton
            testID="detail-kudo-btn"
            label={`Kudos · ${activity.kudosCount}`}
            active={activity.viewerHasKudoed}
            icon={
              <Flame
                size={14}
                strokeWidth={1.6}
                color={activity.viewerHasKudoed ? tokens.accent.primary : tokens.text.secondary}
              />
            }
            onPress={() => toggleKudo(activity.id)}
          />
          {isOwner && activity.sourceId ? (
            <>
              <InstrumentButton testID="detail-edit-btn" label="Edit" compact onPress={onEditOwn} />
              <InstrumentButton
                testID="detail-visibility-btn"
                label={`Visibility · ${activity.visibility}`}
                compact
                active={editingVisibility}
                onPress={() => setEditingVisibility((v) => !v)}
              />
              <InstrumentButton
                testID="detail-delete-btn"
                label="Delete"
                compact
                onPress={() => setConfirmDelete(true)}
              />
            </>
          ) : (
            <>
              <InstrumentButton
                testID="detail-report-btn"
                label="Report"
                compact
                active={reporting}
                onPress={() => setReporting((r) => !r)}
              />
              <InstrumentButton testID="detail-block-btn" label="Block" compact onPress={() => setConfirmBlock(true)} />
            </>
          )}
        </View>

        {editingVisibility ? (
          <View testID="visibility-panel" style={[styles.panel, shape.control, { borderColor: tokens.border.hairline }]}>
            <VisibilityPicker value={activity.visibility} onChange={(v) => void onChangeVisibility(v)} />
          </View>
        ) : null}

        {reporting ? (
          <View testID="report-panel" style={[styles.panel, shape.control, { borderColor: tokens.border.hairline }]}>
            <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>Reason for report</Text>
            <View style={styles.reasonChips}>
              {REPORT_REASONS.map((opt) => (
                <Chip
                  key={opt.value}
                  testID={`report-reason-${opt.value}`}
                  label={opt.label}
                  selected={reportReason === opt.value}
                  onPress={() => setReportReason(opt.value)}
                />
              ))}
            </View>
            <View style={styles.reasonActions}>
              <InstrumentButton testID="report-cancel-btn" label="Cancel" compact onPress={() => setReporting(false)} />
              <InstrumentButton testID="report-submit-btn" label="Submit report" compact onPress={onSubmitReport} />
            </View>
          </View>
        ) : null}

        {confirmDelete ? (
          <Confirm
            testID="delete-confirm"
            question={`Delete this ${isIndoor ? 'gym session' : activity.kind === 'outdoor_session' ? 'session' : 'climb log'}?`}
            detail={
              activity.kind === 'outdoor_session'
                ? 'Its logged climbs stay standalone on the same date.'
                : 'You can undo right after deleting.'
            }
            keep="Cancel"
            yes="Delete"
            onKeep={() => setConfirmDelete(false)}
            onYes={() => void onConfirmDelete()}
          />
        ) : null}

        {confirmBlock ? (
          <Confirm
            testID="block-confirm"
            question={`Block @${activity.author.handle}?`}
            detail="Their posts and comments will be hidden from your feed."
            keep="Cancel"
            yes="Block"
            onKeep={() => setConfirmBlock(false)}
            onYes={onConfirmBlock}
          />
        ) : null}

        <View style={[styles.commentsSection, { borderTopColor: tokens.border.hairline }]}>
          <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
            COMMENTS ({comments.length})
          </Text>
          {comments.length === 0 ? (
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              No comments yet. Start the conversation.
            </Text>
          ) : (
            comments.map((c) => (
              <View key={c.id} style={[styles.commentRow, { borderBottomColor: tokens.border.hairline }]}>
                <View style={styles.commentHeader}>
                  <Pressable
                    testID={`comment-author-${c.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${c.author.displayName}'s profile`}
                    onPress={() => router.push({ pathname: '/climber/[handle]', params: { handle: c.author.handle } })}
                    style={styles.commentAuthor}
                  >
                    <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>
                      {c.author.displayName}{' '}
                      <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                        @{c.author.handle} · {formatDate(c.createdAt.slice(0, 10))}
                      </Text>
                    </Text>
                  </Pressable>
                  {c.author.isViewer ? (
                    <Pressable
                      testID={`delete-comment-${c.id}`}
                      onPress={() => deleteComment(c.id)}
                      accessibilityRole="button"
                      accessibilityLabel="Delete comment"
                    >
                      <Trash2 size={14} strokeWidth={1.6} color={tokens.text.secondary} />
                    </Pressable>
                  ) : null}
                </View>
                <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{c.body}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <View
        style={[
          styles.composer,
          {
            borderTopColor: tokens.border.hairline,
            backgroundColor: tokens.bg.surface,
            paddingBottom: Math.max(insets.bottom, primitives.spacing.sm),
          },
        ]}
      >
        <TextInput
          testID="comment-input"
          accessibilityLabel="Add a comment"
          value={draftComment}
          onChangeText={setDraftComment}
          placeholder="Add a comment..."
          placeholderTextColor={tokens.text.secondary}
          underlineColorAndroid="transparent"
          cursorColor={tokens.accent.primary}
          selectionColor={tokens.accent.primary}
          style={[
            styles.input,
            m3Shape.full,
            {
              borderColor: tokens.border.hairline,
              color: tokens.text.primary,
              backgroundColor: tokens.bg.surfaceRaised,
            },
          ]}
        />
        <InstrumentButton testID="comment-post-btn" label="Post" onPress={onPostComment} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  empty: {
    flex: 1,
    padding: primitives.spacing.lg,
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    padding: primitives.spacing.md,
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.md,
    gap: primitives.spacing.md,
  },
  authorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  authorMeta: {
    flex: 1,
    gap: 2,
  },
  tag: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sendsBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sendInfo: {
    flex: 1,
    gap: 2,
  },
  gallery: {
    gap: primitives.spacing.sm,
  },
  galleryPhoto: {
    width: '100%',
    height: 200,
    borderWidth: 1,
  },
  actionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
  },
  panel: {
    borderWidth: 1,
    padding: primitives.spacing.sm,
    gap: primitives.spacing.sm,
  },
  reasonChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
  },
  reasonActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
  },
  commentsSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: primitives.spacing.md,
    gap: primitives.spacing.sm,
  },
  commentRow: {
    paddingBottom: primitives.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.xs,
  },
  commentAuthor: {
    flex: 1,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.lg,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
});
