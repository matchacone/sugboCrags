import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, Rss, UserSearch } from 'lucide-react-native';
import { sortActivitiesNewestFirst } from '../../lib/social-repo';
import type { FeedActivity } from '../../lib/social-types';
import { useCommunity } from '../../state/CommunityState';
import { useSocial } from '../../state/SocialState';
import { tabBarSpace } from '../../theme/layout';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { BrandMark } from '../ui/BrandMark';
import { IconButton, M3Fab, StateView } from '../ui/M3';
import { InstrumentButton } from '../ui/Primitives';
import { ActivityCard } from './ActivityCard';
import { SectionTabs } from './SectionTabs';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'following', label: 'Following' },
] as const;

const FAB_CLEARANCE = 76;

export function FeedScreen({ showBack = false }: { showBack?: boolean }) {
  const { scrollRate, colorScheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activities } = useSocial();
  const community = useCommunity();
  const [chosen, setTab] = useState<'all' | 'following'>('all');
  // Signed out there is only the viewer's own logs, and no tabs.
  const tab = community.available ? chosen : 'all';
  const items = useMemo(
    () => sortActivitiesNewestFirst(tab === 'all' ? [...activities, ...community.posts] : community.followingPosts),
    [tab, activities, community.posts, community.followingPosts],
  );
  const requests = community.follows.requests.length;

  const fabBottom =
    (showBack ? Math.max(insets.bottom, 16) : tabBarSpace(insets.bottom)) + primitives.spacing.lg;
  const bottomPadding = fabBottom + FAB_CLEARANCE;

  const header = (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          {showBack ? (
            <IconButton
              testID="feed-back"
              onPress={() => router.back()}
              accessibilityLabel="Back"
              icon={<ChevronLeft size={22} strokeWidth={1.8} color={colorScheme.onSurface} />}
            />
          ) : null}
          <BrandMark size={26} />
          <Text
            style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
            accessibilityRole="header"
          >
            Feed
          </Text>
        </View>
        {community.available ? (
          <IconButton
            testID="feed-find-climbers"
            onPress={() => router.push('/climbers')}
            accessibilityLabel="Find climbers"
            icon={<UserSearch size={22} strokeWidth={1.8} color={colorScheme.onSurface} />}
          />
        ) : null}
      </View>
      {community.available ? <SectionTabs prefix="feed-tab" options={TABS} selected={tab} onSelect={setTab} /> : null}
      {requests ? (
        <InstrumentButton
          testID="feed-requests"
          label={`${requests} follow ${requests === 1 ? 'request' : 'requests'}`}
          onPress={() => router.push('/climbers')}
          style={styles.requests}
        />
      ) : null}
      {community.failed ? (
        <Text testID="feed-offline" style={[m3Typography.bodySmall, styles.note, { color: colorScheme.onSurfaceVariant }]}>
          Could not load other climbers. Pull down to try again.
        </Text>
      ) : null}
    </View>
  );

  const renderItem = ({ item }: { item: FeedActivity }) => (
    <ActivityCard
      activity={item}
      onAuthorPress={
        item.author.isViewer
          ? undefined
          : () => router.push({ pathname: '/climber/[climberId]', params: { climberId: item.author.id } })
      }
      onPress={() => router.push({ pathname: '/activity/[activityId]', params: { activityId: item.id } })}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: colorScheme.surface, paddingTop: insets.top }]}>
      <FlatList
        decelerationRate={scrollRate}
        data={items}
        refreshControl={
          community.available ? (
            <RefreshControl
              refreshing={community.loading}
              onRefresh={community.refresh}
              tintColor={colorScheme.primary}
              colors={[colorScheme.primary]}
              progressBackgroundColor={colorScheme.surfaceContainerHigh}
            />
          ) : undefined
        }
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <StateView
              variant="empty"
              icon={<Rss size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
              title="No activity yet"
              description={
                tab === 'all'
                  ? 'Log a climb or session and it shows up here.'
                  : !community.followsLoaded
                    ? community.loading
                      ? 'Loading…'
                      : 'Could not load the climbers you follow.'
                    : community.follows.following.some((f) => f.status === 'accepted')
                      ? 'No posts yet from the climbers you follow.'
                      : 'Follow climbers to see their logs here.'
              }
            />
          </View>
        }
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        scrollIndicatorInsets={{ bottom: showBack ? insets.bottom : tabBarSpace(insets.bottom) }}
      />
      <M3Fab
        testID="open-log-chooser"
        label="Log"
        accessibilityLabel="Log"
        icon={<Plus size={20} strokeWidth={2.2} color={colorScheme.onPrimary} />}
        onPress={() => router.push('/entry/choose')}
        style={[styles.logFab, { bottom: fabBottom }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingTop: primitives.spacing.sm,
    paddingBottom: primitives.spacing.xs,
    gap: primitives.spacing.sm,
  },
  topRow: {
    minHeight: 48,
    paddingHorizontal: primitives.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
  },
  requests: {
    marginHorizontal: primitives.spacing.lg,
  },
  note: {
    paddingHorizontal: primitives.spacing.lg,
  },
  empty: {
    padding: primitives.spacing.lg,
  },
  logFab: {
    position: 'absolute',
    right: primitives.spacing.lg,
  },
});
