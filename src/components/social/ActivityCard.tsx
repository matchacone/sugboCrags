import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Flame, MessageSquare } from 'lucide-react-native';
import { SAMPLE_PHOTO_SOURCES } from '../../data/mock-social';
import { formatDuration, GYM_DISCIPLINE_LABEL, GYM_FOCUS_LABEL } from '../../lib/gym-sessions-db';
import type { FeedActivity } from '../../lib/social-types';
import { TICK_STYLE_LABEL } from '../../lib/ticks';
import { shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { GradeBadge } from '../routes/GradeBadge';
import { formatDate } from '../ticks/dates';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export function ActivityCard({
  activity,
  onPress,
  onAuthorPress,
  onKudoPress,
}: {
  activity: FeedActivity;
  onPress: () => void;
  onAuthorPress: () => void;
  onKudoPress: () => void;
}) {
  const { tokens } = useTheme();
  const isIndoor = activity.kind === 'gym_session';
  const sends = activity.sends ?? [];
  const visibleSends = sends.slice(0, 3);
  const extraSends = sends.length - visibleSends.length;

  const metaParts = [
    activity.placeName,
    activity.region,
    formatDate(activity.occurredOn),
    activity.durationMinutes ? formatDuration(activity.durationMinutes) : undefined,
  ].filter(Boolean);

  return (
    <Pressable
      testID={`activity-card-${activity.id}`}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: tokens.bg.surface,
          borderBottomColor: tokens.border.hairline,
        },
        pressed && { backgroundColor: tokens.bg.surfaceRaised },
      ]}
    >
      <View style={styles.authorRow}>
        <Pressable
          testID={`activity-author-${activity.id}`}
          onPress={onAuthorPress}
          accessibilityRole="button"
          accessibilityLabel={`View ${activity.author.displayName}'s profile`}
          style={styles.authorLeft}
        >
          <View style={[styles.avatar, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surfaceRaised }]}>
            <Text style={[typography.microLabel, { color: tokens.text.primary }]}>
              {initials(activity.author.displayName)}
            </Text>
          </View>
          <View style={styles.authorNames}>
            <Text style={[typography.routeTitle, { color: tokens.text.primary }]} numberOfLines={1}>
              {activity.author.displayName}
            </Text>
            <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
              @{activity.author.handle}
            </Text>
          </View>
        </Pressable>
        <View style={styles.badges}>
          {activity.author.isViewer ? (
            <View style={[styles.tag, shape.tag, { borderColor: tokens.border.strong }]}>
              <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
                {activity.visibility.toUpperCase()}
              </Text>
            </View>
          ) : null}
          <View
            style={[
              styles.tag,
              shape.tag,
              {
                borderColor: isIndoor ? tokens.border.strong : tokens.accent.primary,
              },
            ]}
          >
            <Text
              style={[
                typography.microLabel,
                { color: isIndoor ? tokens.text.secondary : tokens.accent.primary },
              ]}
            >
              {isIndoor ? 'INDOOR' : 'OUTDOOR'}
            </Text>
          </View>
          {isIndoor && activity.gymFocus ? (
            <View style={[styles.tag, shape.tag, { borderColor: tokens.border.strong }]}>
              <Text style={[typography.microLabel, { color: tokens.text.primary }]}>
                {GYM_FOCUS_LABEL[activity.gymFocus].toUpperCase()}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
        {metaParts.join(' · ')}
      </Text>

      {activity.title ? (
        <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{activity.title}</Text>
      ) : null}

      {!isIndoor && visibleSends.length > 0 ? (
        <View style={styles.sendsList}>
          {visibleSends.map((s, idx) => (
            <View key={`${s.routeId ?? s.name}-${idx}`} style={styles.sendRow}>
              <GradeBadge gradeFr={s.gradeText ?? '-'} />
              <Text style={[typography.bodyEditorial, styles.sendName, { color: tokens.text.primary }]} numberOfLines={1}>
                {s.name}
                {s.pitchLabel ? ` (${s.pitchLabel})` : ''}
              </Text>
              <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
                {s.outcome === 'sent'
                  ? (s.sendStyle ? TICK_STYLE_LABEL[s.sendStyle] : 'Sent').toUpperCase()
                  : 'ATTEMPT'}
              </Text>
            </View>
          ))}
          {extraSends > 0 ? (
            <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
              +{extraSends} more {extraSends === 1 ? 'climb' : 'climbs'}
            </Text>
          ) : null}
        </View>
      ) : null}

      {isIndoor && activity.gymDisciplines?.length ? (
        <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
          {activity.gymDisciplines.map((d) => GYM_DISCIPLINE_LABEL[d]).join(' · ')}
        </Text>
      ) : null}

      {activity.notes ? (
        <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]} numberOfLines={3}>
          {activity.notes}
        </Text>
      ) : null}

      {activity.photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoStrip}>
          {activity.photos.map((photo) => {
            const source = photo.photoKey ? SAMPLE_PHOTO_SOURCES[photo.photoKey] : photo.uri ? { uri: photo.uri } : null;
            if (!source) return null;
            return (
              <Image
                key={photo.id}
                source={source}
                style={[styles.photo, shape.card, { borderColor: tokens.border.hairline }]}
                contentFit="cover"
              />
            );
          })}
        </ScrollView>
      ) : null}

      <View style={styles.footer}>
        <Pressable
          testID={`kudo-btn-${activity.id}`}
          onPress={onKudoPress}
          accessibilityRole="button"
          accessibilityLabel={`Kudos, ${activity.kudosCount}`}
          accessibilityState={{ selected: activity.viewerHasKudoed }}
          style={styles.footerAction}
        >
          <Flame
            size={16}
            strokeWidth={1.6}
            color={activity.viewerHasKudoed ? tokens.accent.primary : tokens.text.secondary}
          />
          <Text
            testID={`kudo-count-${activity.id}`}
            style={[
              typography.specMono,
              { color: activity.viewerHasKudoed ? tokens.accent.primary : tokens.text.secondary },
            ]}
          >
            {activity.kudosCount}
          </Text>
        </Pressable>

        <Pressable
          testID={`comment-btn-${activity.id}`}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`Comments, ${activity.commentsCount}`}
          style={styles.footerAction}
        >
          <MessageSquare size={16} strokeWidth={1.6} color={tokens.text.secondary} />
          <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{activity.commentsCount}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: primitives.spacing.xs,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  authorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorNames: {
    flex: 1,
    minWidth: 0,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tag: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sendsList: {
    gap: 6,
    paddingTop: 2,
  },
  sendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  sendName: {
    flex: 1,
  },
  photoStrip: {
    gap: primitives.spacing.xs,
    paddingTop: 4,
  },
  photo: {
    width: 160,
    height: 104,
    borderWidth: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.lg,
    paddingTop: primitives.spacing.xs,
  },
  footerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
  },
});
