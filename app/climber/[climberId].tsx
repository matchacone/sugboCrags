import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityCard } from '../../src/components/social/ActivityCard';
import { FollowButton } from '../../src/components/social/FollowButton';
import { ModerationActions } from '../../src/components/social/ModerationActions';
import { StateView } from '../../src/components/ui/M3';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../../src/components/ui/SheetHeader';
import { getCragName, getGymName } from '../../src/lib/places';
import type { ClimberProfile, FeedActivity } from '../../src/lib/social-types';
import { useAccount } from '../../src/state/AccountState';
import { useCommunity } from '../../src/state/CommunityState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { m3Typography, primitives } from '../../src/theme/tokens';

type Loaded = { id: string; climber: ClimberProfile | null; posts: FeedActivity[] } | { id: string; offline: true };

/** Another climber's page: who they are and the posts the viewer may see. */
export default function ClimberScreen() {
  const { colorScheme, scrollRate } = useTheme();
  const router = useRouter();
  const { climberId } = useLocalSearchParams<{ climberId: string }>();
  const id = Array.isArray(climberId) ? climberId[0] ?? '' : climberId ?? '';
  const { available, loadClimber, isBlocked, followStatus, followsLoaded, loadFollowCounts } = useCommunity();
  const { userId } = useAccount();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [counts, setCounts] = useState<{ id: string; followers: number; following: number } | null>(null);
  const status = followStatus(id);

  useEffect(() => {
    if (!available) return;
    let active = true;
    void loadClimber(id).then((found) => {
      if (active) setLoaded(found ? { id, ...found } : { id, offline: true });
    });
    return () => {
      active = false;
    };
  }, [available, id, loadClimber, status]);

  useEffect(() => {
    if (!available) return;
    let active = true;
    void loadFollowCounts(id).then((found) => {
      if (active) setCounts(found ? { id, ...found } : null);
    });
    return () => {
      active = false;
    };
  }, [available, id, loadFollowCounts, status]);

  const data = available && loaded?.id === id ? loaded : null;
  const blocked = isBlocked(id);
  const climber = !blocked && data && 'climber' in data ? data.climber : null;
  const posts = data && 'posts' in data ? data.posts : [];
  // A private account hides its follows from strangers, so a count would read as zero.
  const locked = followsLoaded && !!climber?.isPrivate && climber.id !== userId && status !== 'accepted';
  const homes = climber ? [getGymName(climber.homeGymId), getCragName(climber.homeCragId)].filter(Boolean) : [];

  return (
    <View style={[styles.screen, { backgroundColor: colorScheme.surface }]}>
      <SheetHeader label="Climber" onClose={() => router.back()} />
      <ScrollView decelerationRate={scrollRate} contentContainerStyle={styles.body}>
        {climber ? (
          <>
            <View style={styles.identity}>
              <Text style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}>{climber.displayName}</Text>
              <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                @{climber.handle}
                {climber.homeRegion ? ` · ${climber.homeRegion}` : ''}
              </Text>
              {climber.bio ? (
                <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]}>{climber.bio}</Text>
              ) : null}
              {homes.length ? (
                <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>{homes.join(' · ')}</Text>
              ) : null}
              {!locked && counts && counts.id === id ? (
                <Text testID="follow-counts" style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                  {counts.followers} {counts.followers === 1 ? 'follower' : 'followers'} · {counts.following} following
                </Text>
              ) : null}
              {climber.id === userId ? null : (
                <>
                  <FollowButton climber={climber} />
                  <ModerationActions
                    target={{ type: 'profile', id: climber.id }}
                    climber={climber}
                    onBlocked={() => router.back()}
                  />
                </>
              )}
            </View>
            {posts.map((post) => (
              <ActivityCard
                key={post.id}
                activity={post}
                onPress={() => router.push({ pathname: '/activity/[activityId]', params: { activityId: post.id } })}
              />
            ))}
            {posts.length ? null : (
              <View style={styles.identity}>
                <StateView
                  variant="empty"
                  title={locked ? 'This account is private' : 'No posts to show'}
                  description={
                    !locked
                      ? undefined
                      : status === 'pending'
                        ? 'You see their posts once they approve your request.'
                        : 'Follow to ask to see their posts.'
                  }
                />
              </View>
            )}
          </>
        ) : (
          <View style={styles.identity}>
            <StateView
              variant={!available || data || blocked ? 'empty' : 'loading'}
              title={
                !available
                  ? 'Sign in to see climbers'
                  : blocked
                    ? 'This climber is not available.'
                  : !data
                    ? 'Loading…'
                    : 'offline' in data
                      ? 'Could not load. Check your connection.'
                      : 'This climber is not available.'
              }
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.md, paddingBottom: primitives.spacing.xl },
  identity: { paddingHorizontal: primitives.spacing.lg, paddingBottom: primitives.spacing.md, gap: primitives.spacing.sm },
});
