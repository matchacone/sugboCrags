import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Flame, Trash2 } from 'lucide-react-native';
import { SAMPLE_PHOTO_SOURCES } from '../../src/data/mock-social';
import { formatDuration, GYM_DISCIPLINE_LABEL, GYM_FOCUS_LABEL } from '../../src/lib/gym-sessions-db';
import { TICK_STYLE_LABEL } from '../../src/lib/ticks';
import { useAppState } from '../../src/state/AppState';
import { useSocial } from '../../src/state/SocialState';
import { shape } from '../../src/theme/shape';
import { useTheme } from '../../src/theme/ThemeProvider';
import { fonts, primitives, typography } from '../../src/theme/tokens';
import { Confirm } from '../../src/components/logbook/formParts';
import { GradeBadge } from '../../src/components/routes/GradeBadge';
import { formatDate } from '../../src/components/ticks/dates';
import { UNDO_MS } from '../../src/components/ticks/undo';
import { InstrumentButton } from '../../src/components/ui/Primitives';
import { SheetHeader } from '../../src/components/ui/SheetHeader';

const param = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '');

export default function ActivityDetailScreen() {
  const { tokens, showToast } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activityId } = useLocalSearchParams<{ activityId: string }>();
  const id = param(activityId);

  const { deleteGymSession, restoreGymSession } = useAppState();
  const { getActivity, getComments, toggleKudo, addComment, deleteComment, blockUser, reportContent } = useSocial();

  const activity = getActivity(id);
  const comments = getComments(id);
  const [draftComment, setDraftComment] = useState('');
  const [confirmBlock, setConfirmBlock] = useState(false);

  if (!activity) {
    return (
      <View style={[styles.screen, { backgroundColor: tokens.bg.surface, paddingTop: insets.top }]}>
        <SheetHeader label="Activity" onClose={() => router.dismiss()} />
        <View style={styles.empty}>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            This activity is no longer available.
          </Text>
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
      router.push({ pathname: '/entry/[entryId]', params: { entryId: activity.sourceId, kind: 'visit' } });
    }
  };

  const onDeleteOwnGym = async () => {
    if (activity.kind !== 'gym_session' || !activity.sourceId) return;
    const deleted = await deleteGymSession(activity.sourceId);
    if (!deleted) return;
    router.dismiss();
    showToast(
      {
        message: `Deleted · ${deleted.gymName}`,
        onUndo: async () => {
          await restoreGymSession(deleted);
        },
      },
      UNDO_MS,
    );
  };

  const onReport = () => {
    reportContent('activity', activity.id, 'inappropriate');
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
      style={[styles.screen, { backgroundColor: tokens.bg.surface, paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SheetHeader label={isIndoor ? 'Gym session' : 'Outdoor log'} onClose={() => router.dismiss()} />

      <ScrollView contentContainerStyle={styles.body}>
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
              {activity.kind === 'gym_session' ? (
                <InstrumentButton testID="detail-delete-btn" label="Delete" compact onPress={() => void onDeleteOwnGym()} />
              ) : null}
            </>
          ) : (
            <>
              <InstrumentButton testID="detail-report-btn" label="Report" compact onPress={onReport} />
              <InstrumentButton testID="detail-block-btn" label="Block" compact onPress={() => setConfirmBlock(true)} />
            </>
          )}
        </View>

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
                  <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>
                    {c.author.displayName}{' '}
                    <Text style={[typography.specMono, { color: tokens.text.secondary }]}>@{c.author.handle}</Text>
                  </Text>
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
          value={draftComment}
          onChangeText={setDraftComment}
          placeholder="Add a comment..."
          placeholderTextColor={tokens.text.secondary}
          style={[
            styles.input,
            shape.control,
            {
              borderColor: tokens.border.strong,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    padding: primitives.spacing.md,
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
    minHeight: 42,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.sm,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
});
