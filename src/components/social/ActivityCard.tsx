import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Flame, MessageSquare } from 'lucide-react-native';
import { SAMPLE_PHOTO_SOURCES } from '../../data/mock-social';
import type { FeedActivity } from '../../lib/social-types';
import { TICK_STYLE_LABEL } from '../../lib/ticks';
import { m3Shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
import { GradeBadge } from '../routes/GradeBadge';
import { formatDate } from '../ticks/dates';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

function formatVisibility(visibility: FeedActivity['visibility']): string {
  return visibility.charAt(0).toUpperCase() + visibility.slice(1);
}

/** Material Design 3 ElevatedCard representing a climbing activity in the feed. */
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
  const { colorScheme } = useTheme();
  const isIndoor = activity.kind === 'gym_session';
  const sends = activity.sends ?? [];
  const visibleSends = sends.slice(0, 3);
  const extraSends = sends.length - visibleSends.length;

  const location = activity.placeName || activity.region;
  const date = formatDate(activity.occurredOn).replace(/[A-Z]{3}/, (m) => m.slice(0, 1) + m.slice(1).toLowerCase());

  return (
    <Pressable
      testID={`activity-card-${activity.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${activity.author.displayName}, ${activity.title ?? location ?? 'climbing activity'}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed
            ? colorScheme.surfaceContainerHigh
            : colorScheme.surfaceContainerLow,
          borderColor: colorScheme.outlineVariant,
        },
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
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: colorScheme.primaryContainer,
                borderColor: colorScheme.outlineVariant,
              },
            ]}
          >
            <Text style={[m3Typography.labelMedium, { color: colorScheme.onPrimaryContainer }]}>
              {initials(activity.author.displayName)}
            </Text>
          </View>
          <View style={styles.authorNames}>
            <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]} numberOfLines={1}>
              {activity.author.displayName}
            </Text>
            <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]} numberOfLines={2}>
              {[location, date].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </Pressable>
        {activity.author.isViewer ? (
          <View
            style={[
              styles.visibilityBadge,
              {
                backgroundColor: colorScheme.surfaceContainerHigh,
                borderColor: colorScheme.outlineVariant,
              },
            ]}
          >
            <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
              {formatVisibility(activity.visibility)}
            </Text>
          </View>
        ) : null}
      </View>

      {activity.title ? (
        <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>{activity.title}</Text>
      ) : null}

      {!isIndoor && visibleSends.length > 0 ? (
        <View
          style={[
            styles.sendsList,
            {
              backgroundColor: colorScheme.surfaceContainer,
              borderColor: colorScheme.outlineVariant,
            },
          ]}
        >
          {visibleSends.map((s, idx) => (
            <View key={`${s.routeId ?? s.name}-${idx}`} style={styles.sendRow}>
              <GradeBadge gradeFr={s.gradeText ?? '-'} />
              <Text style={[m3Typography.bodyMedium, styles.sendName, { color: colorScheme.onSurface }]} numberOfLines={1}>
                {s.name}
                {s.pitchLabel ? ` (${s.pitchLabel})` : ''}
              </Text>
              <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
                {s.outcome === 'sent'
                  ? (s.sendStyle ? TICK_STYLE_LABEL[s.sendStyle] : 'Sent')
                  : 'Attempt'}
              </Text>
            </View>
          ))}
          {extraSends > 0 ? (
            <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
              +{extraSends} more {extraSends === 1 ? 'climb' : 'climbs'}
            </Text>
          ) : null}
        </View>
      ) : null}

      {activity.notes ? (
        <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]} numberOfLines={2}>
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
                style={[styles.photo, m3Shape.medium, { borderColor: colorScheme.outlineVariant }]}
                contentFit="cover"
              />
            );
          })}
        </ScrollView>
      ) : null}

      <View style={[styles.footer, { borderTopColor: colorScheme.outlineVariant }]}>
        <Pressable
          testID={`kudo-btn-${activity.id}`}
          onPress={onKudoPress}
          accessibilityRole="button"
          accessibilityLabel={`Kudos, ${activity.kudosCount}`}
          accessibilityState={{ selected: activity.viewerHasKudoed }}
          style={({ pressed }) => [
            styles.footerAction,
            {
              backgroundColor: activity.viewerHasKudoed
                ? colorScheme.primaryContainer
                : pressed
                  ? colorScheme.surfaceContainerHigh
                  : 'transparent',
            },
          ]}
        >
          <Flame
            size={18}
            strokeWidth={1.8}
            color={activity.viewerHasKudoed ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant}
          />
          <Text
            testID={`kudo-count-${activity.id}`}
            style={[
              m3Typography.labelMedium,
              { color: activity.viewerHasKudoed ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant },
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
          style={({ pressed }) => [
            styles.footerAction,
            pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
          ]}
        >
          <MessageSquare size={18} strokeWidth={1.8} color={colorScheme.onSurfaceVariant} />
          <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
            {activity.commentsCount}
          </Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: primitives.spacing.lg,
    marginVertical: primitives.spacing.sm - 2,
    padding: primitives.spacing.lg,
    borderWidth: 1,
    ...m3Shape.large,
    gap: primitives.spacing.md,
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
    gap: primitives.spacing.md,
    flex: 1,
    minWidth: 0,
    minHeight: TOUCH_TARGET_MIN,
  },
  avatar: {
    width: 40,
    height: 40,
    ...m3Shape.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorNames: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  visibilityBadge: {
    borderWidth: 1,
    ...m3Shape.small,
    paddingHorizontal: primitives.spacing.sm,
    paddingVertical: 3,
  },
  sendsList: {
    gap: primitives.spacing.sm,
    padding: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.medium,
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
    gap: primitives.spacing.sm,
  },
  photo: {
    width: 176,
    height: 112,
    borderWidth: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingTop: primitives.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: 64,
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: primitives.spacing.md,
    ...m3Shape.full,
  },
});
