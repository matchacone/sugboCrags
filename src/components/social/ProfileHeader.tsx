import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getCragName, getGymName } from '../../lib/places';
import type { ClimberProfile, ProfileStats } from '../../lib/social-types';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { m3Shape } from '../../theme/shape';
import { InstrumentButton } from '../ui/Primitives';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export function ProfileHeader({
  profile,
  stats,
  onActionPress,
  onFollowCountsPress,
  compact = false,
}: {
  profile: ClimberProfile;
  stats: ProfileStats;
  onActionPress: () => void;
  onFollowCountsPress?: () => void;
  compact?: boolean;
}) {
  const { colorScheme } = useTheme();
  const isViewer = !!profile.isViewer;

  const homeItems = [
    getGymName(profile.homeGymId),
    getCragName(profile.homeCragId),
  ].filter(Boolean);

  const statItems = [
    stats.outdoorSends ? `${stats.outdoorSends} outdoor` : null,
    stats.indoorSessions ? `${stats.indoorSessions} indoor` : null,
    stats.climbingDays ? `${stats.climbingDays} ${stats.climbingDays === 1 ? 'day' : 'days'}` : null,
    stats.hardestGradeFr ? `Best ${stats.hardestGradeFr}` : null,
  ].filter(Boolean);

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colorScheme.surfaceContainerLow,
          borderColor: colorScheme.outlineVariant,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.avatar,
            {
              borderColor: colorScheme.outlineVariant,
              backgroundColor: colorScheme.primaryContainer,
            },
          ]}
        >
          <Text style={[m3Typography.titleMedium, { color: colorScheme.onPrimaryContainer }]}>
            {initials(profile.displayName)}
          </Text>
        </View>
        <View style={styles.identity}>
          <Text style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]} numberOfLines={1}>
            {profile.displayName}
          </Text>
          <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]} numberOfLines={1}>
            @{profile.handle}
            {profile.homeRegion ? ` · ${profile.homeRegion}` : ''}
          </Text>
          <Pressable
            testID="profile-follow-counts"
            onPress={onFollowCountsPress}
            hitSlop={{ top: 10, bottom: 12 }}
            disabled={!onFollowCountsPress}
            accessibilityRole="button"
            accessibilityLabel={`${profile.followersCount} followers, ${profile.followingCount} following`}
          >
            <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
              {profile.followersCount} followers · {profile.followingCount} following
            </Text>
          </Pressable>
        </View>
        <InstrumentButton
          testID={isViewer ? 'edit-profile-btn' : 'follow-toggle-btn'}
          label={isViewer ? 'Edit' : profile.isFollowedByViewer ? 'Following' : 'Follow'}
          active={!isViewer && profile.isFollowedByViewer}
          compact
          onPress={onActionPress}
        />
      </View>

      {!compact && profile.bio ? (
        <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]}>{profile.bio}</Text>
      ) : null}

      {homeItems.length > 0 ? (
        <Text
          testID="profile-home-places"
          style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
          numberOfLines={1}
        >
          {homeItems.join(' · ')}
        </Text>
      ) : null}

      {statItems.length > 0 ? (
        <View
          style={[
            styles.statsStrip,
            {
              backgroundColor: colorScheme.surfaceContainer,
              borderColor: colorScheme.outlineVariant,
            },
          ]}
        >
          <Text
            testID="profile-stats-strip"
            style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}
          >
            {statItems.join(' · ')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginHorizontal: primitives.spacing.lg,
    marginVertical: primitives.spacing.sm,
    padding: primitives.spacing.lg,
    borderWidth: 1,
    ...m3Shape.large,
    gap: primitives.spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    ...m3Shape.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  statsStrip: {
    marginTop: primitives.spacing.xs,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
    borderWidth: 1,
    ...m3Shape.medium,
  },
});
