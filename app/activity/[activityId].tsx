import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatDuration, GYM_DISCIPLINE_LABEL, GYM_FOCUS_LABEL } from '../../src/lib/gym-sessions-db';
import { deleteLine, deleteSession, restore, restoreSession, reviseLine, reviseVisit } from '../../src/lib/journal-edit';
import type { ActivityVisibility } from '../../src/lib/social-types';
import { TICK_STYLE_LABEL } from '../../src/lib/ticks';
import { useAccount } from '../../src/state/AccountState';
import { useAppState } from '../../src/state/AppState';
import { useCommunity } from '../../src/state/CommunityState';
import { useSocial } from '../../src/state/SocialState';
import { shape } from '../../src/theme/shape';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { Confirm } from '../../src/components/logbook/formParts';
import { GradeBadge } from '../../src/components/routes/GradeBadge';
import { ModerationActions } from '../../src/components/social/ModerationActions';
import { VisibilityPicker } from '../../src/components/social/VisibilityPicker';
import { formatDate } from '../../src/components/ticks/dates';
import { UNDO_MS } from '../../src/components/ticks/undo';
import { InstrumentButton } from '../../src/components/ui/Primitives';
import { StateView } from '../../src/components/ui/M3';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../../src/components/ui/SheetHeader';

const param = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '');

export default function ActivityDetailScreen() {
  const { scrollRate, tokens, showToast } = useTheme();
  const router = useRouter();
  const { activityId } = useLocalSearchParams<{ activityId: string }>();
  const id = param(activityId);

  const { journal, gymSessions, edit, updateGymSession, deleteGymSession, restoreGymSession } = useAppState();
  const { getActivity, getActivityPhotos, setActivityPhotos } = useSocial();

  const { getPost } = useCommunity();
  const { userId } = useAccount();
  // A log of the viewer's own, or else another climber's post.
  const activity = getActivity(id) ?? getPost(id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingVisibility, setEditingVisibility] = useState(false);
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

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.surface }]}>
      <SheetHeader label={isIndoor ? 'Gym session' : 'Outdoor log'} onClose={() => router.dismiss()} />

      <ScrollView
        decelerationRate={scrollRate}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={styles.body}
      >
        <View testID="detail-author" style={styles.authorHeader}>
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
        </View>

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

        <View style={styles.actionBar}>
          {activity.sourceId ? (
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
          ) : null}
        </View>

        {!activity.sourceId && activity.author.id !== userId ? (
          <>
            <InstrumentButton
              testID="detail-author-btn"
              label={`View @${activity.author.handle}`}
              compact
              onPress={() => router.push({ pathname: '/climber/[climberId]', params: { climberId: activity.author.id } })}
            />
            <ModerationActions
              target={{ type: 'activity', id: activity.id }}
              climber={activity.author}
              onBlocked={() => router.dismiss()}
            />
          </>
        ) : null}

        {editingVisibility ? (
          <View testID="visibility-panel" style={[styles.panel, shape.control, { borderColor: tokens.border.hairline }]}>
            <VisibilityPicker value={activity.visibility} onChange={(v) => void onChangeVisibility(v)} />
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

      </ScrollView>
    </View>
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
});
