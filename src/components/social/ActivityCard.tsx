import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
}: {
  activity: FeedActivity;
  onPress: () => void;
  /** Opens another climber's page from their name. */
  onAuthorPress?: () => void;
}) {
  const { colorScheme } = useTheme();
  const Author = (onAuthorPress ? Pressable : View) as React.ElementType;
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
        <Author
          style={styles.authorLeft}
          {...(onAuthorPress
            ? {
                testID: `activity-author-${activity.id}`,
                onPress: onAuthorPress,
                accessibilityRole: 'button' as const,
                accessibilityLabel: `Open ${activity.author.displayName}’s page`,
              }
            : {})}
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
        </Author>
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
});
