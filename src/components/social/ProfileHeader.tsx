import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getCragName, getGymName } from '../../lib/places';
import type { ClimberProfile, ProfileStats } from '../../lib/social-types';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, primitives, typography } from '../../theme/tokens';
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
    <View style={[styles.root, { borderBottomColor: tokens.border.hairline }]}>
      <View style={styles.topRow}>
        <View style={[styles.avatar, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surfaceRaised }]}>
          <Text style={[styles.name, { color: tokens.text.primary }]}>
            {initials(profile.displayName)}
          </Text>
        </View>
        <View style={styles.identity}>
          <Text style={[styles.name, { color: tokens.text.primary }]} numberOfLines={1}>
            {profile.displayName}
          </Text>
          <Text style={[styles.meta, { color: tokens.text.secondary }]} numberOfLines={1}>
            @{profile.handle}
            {profile.homeRegion ? ` · ${profile.homeRegion}` : ''}
          </Text>
          <Pressable
            testID="profile-follow-counts"
            onPress={onFollowCountsPress}
            hitSlop={{ top: 10, bottom: 12 }}
            disabled={!onFollowCountsPress}
            accessibilityRole="button"
          >
            <Text style={[styles.meta, { color: tokens.text.secondary }]}>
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
        <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{profile.bio}</Text>
      ) : null}

      {homeItems.length > 0 ? (
        <Text testID="profile-home-places" style={[styles.meta, { color: tokens.text.secondary }]} numberOfLines={1}>
          {homeItems.join(' · ')}
        </Text>
      ) : null}

      {statItems.length > 0 ? (
        <Text testID="profile-stats-strip" style={[styles.meta, { color: tokens.text.secondary }]}>
          {statItems.join(' · ')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontFamily: fonts.semiBold, fontSize: 18 },
  meta: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  root: {
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: primitives.spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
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
