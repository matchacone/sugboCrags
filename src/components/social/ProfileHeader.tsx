import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ClimberProfile, ProfileStats } from '../../lib/social-types';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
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
  const { tokens } = useTheme();
  const isViewer = !!profile.isViewer;

  const statItems = [
    `${stats.outdoorSends} OUTDOOR`,
    `${stats.indoorSessions} INDOOR`,
    `${stats.climbingDays} DAYS`,
    stats.hardestGradeFr ? `MAX ${stats.hardestGradeFr}` : null,
  ].filter(Boolean);

  return (
    <View style={[styles.root, { borderBottomColor: tokens.border.hairline }]}>
      <View style={styles.topRow}>
        <View style={[styles.avatar, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surfaceRaised }]}>
          <Text style={[typography.sectionHeader, { color: tokens.text.primary }]}>
            {initials(profile.displayName)}
          </Text>
        </View>
        <View style={styles.identity}>
          <Text style={[typography.sectionHeader, { color: tokens.text.primary }]} numberOfLines={1}>
            {profile.displayName}
          </Text>
          <Text style={[typography.specMono, { color: tokens.text.secondary }]} numberOfLines={1}>
            @{profile.handle}
            {profile.homeRegion ? ` · ${profile.homeRegion}` : ''}
          </Text>
          <Pressable
            testID="profile-follow-counts"
            onPress={onFollowCountsPress}
            disabled={!onFollowCountsPress}
            accessibilityRole="button"
          >
            <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
              {profile.followersCount} FOLLOWERS · {profile.followingCount} FOLLOWING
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
        <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{profile.bio}</Text>
      ) : null}

      <Text testID="profile-stats-strip" style={[typography.specMono, { color: tokens.text.secondary }]}>
        {statItems.join(' · ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: primitives.spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
