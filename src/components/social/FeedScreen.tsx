import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, Rss, Users } from 'lucide-react-native';
import type { FeedActivity, FeedFilter } from '../../lib/social-types';
import { useSocial } from '../../state/SocialState';
import { tabBarSpace } from '../../theme/layout';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { BrandMark } from '../ui/BrandMark';
import { IconButton, M3Fab, StateView } from '../ui/M3';
import { InstrumentButton } from '../ui/Primitives';
import { SectionTabs } from './SectionTabs';
import { ActivityCard } from './ActivityCard';

const FILTERS: readonly { value: FeedFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'following', label: 'Following' },
];

const FAB_CLEARANCE = 76;

export function FeedScreen({ showBack = false }: { showBack?: boolean }) {
  const { scrollRate, colorScheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getFeed, toggleKudo } = useSocial();
  const [filter, setFilter] = useState<FeedFilter>('all');

  const items = useMemo(() => getFeed(filter), [getFeed, filter]);

  const fabBottom =
    (showBack ? Math.max(insets.bottom, 16) : tabBarSpace(insets.bottom)) + primitives.spacing.lg;
  const bottomPadding = fabBottom + FAB_CLEARANCE;

  const emptyMessage =
    filter === 'following'
      ? 'Follow climbers or log a climb to fill your feed.'
      : 'No logs yet.';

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
        <View style={styles.actions}>
          <InstrumentButton
            testID="open-climbers"
            label="Climbers"
            compact
            icon={<Users size={14} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
            onPress={() => router.push('/climbers')}
          />
        </View>
      </View>

      <Text style={[m3Typography.bodySmall, styles.caption, { color: colorScheme.onSurfaceVariant }]}>
        Local logs and demo posts
      </Text>
      <SectionTabs prefix="feed-filter" options={FILTERS} selected={filter} onSelect={setFilter} />
    </View>
  );

  const renderItem = ({ item }: { item: FeedActivity }) => (
    <ActivityCard
      activity={item}
      onPress={() => router.push({ pathname: '/activity/[activityId]', params: { activityId: item.id } })}
      onAuthorPress={() => router.push({ pathname: '/climber/[handle]', params: { handle: item.author.handle } })}
      onKudoPress={() => toggleKudo(item.id)}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: colorScheme.surface, paddingTop: insets.top }]}>
      <FlatList
        decelerationRate={scrollRate}
        data={items}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <StateView
              variant="empty"
              icon={<Rss size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
              title={filter === 'following' ? 'Your following feed is quiet' : 'No activity yet'}
              description={emptyMessage}
            />
            <View style={styles.emptyActions}>
              {filter !== 'all' ? (
                <Chip
                  testID="feed-reset-filter"
                  label="Show all"
                  selected={false}
                  onPress={() => setFilter('all')}
                />
              ) : null}
              <InstrumentButton
                testID="empty-find-climbers"
                label="Find climbers"
                onPress={() => router.push('/climbers')}
              />
            </View>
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
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  caption: {
    paddingHorizontal: primitives.spacing.lg,
  },
  empty: {
    padding: primitives.spacing.lg,
    gap: primitives.spacing.md,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: primitives.spacing.sm,
  },
  logFab: {
    position: 'absolute',
    right: primitives.spacing.lg,
  },
});
