import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, Users } from 'lucide-react-native';
import type { FeedActivity, FeedFilter } from '../../lib/social-types';
import { useSocial } from '../../state/SocialState';
import { tabBarSpace } from '../../theme/layout';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { BrandMark } from '../ui/BrandMark';
import { InstrumentButton } from '../ui/Primitives';
import { ActivityCard } from './ActivityCard';

const FILTERS: readonly { value: FeedFilter; label: string }[] = [
  { value: 'following', label: 'Following' },
  { value: 'all', label: 'All' },
  { value: 'outdoor', label: 'Outdoor' },
  { value: 'indoor', label: 'Indoor' },
];

export function FeedScreen({ showBack = false }: { showBack?: boolean }) {
  const { tokens } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getFeed, toggleKudo } = useSocial();
  const [filter, setFilter] = useState<FeedFilter>('following');

  const items = useMemo(() => getFeed(filter), [getFeed, filter]);

  const bottomPadding = showBack
    ? insets.bottom + primitives.spacing.xl
    : tabBarSpace(insets.bottom) + primitives.spacing.xl;

  const emptyMessage =
    filter === 'following'
      ? 'Follow climbers or log a climb to fill your feed.'
      : filter === 'outdoor'
        ? 'No outdoor logs yet.'
        : filter === 'indoor'
          ? 'No indoor logs yet.'
          : 'No logs match this filter yet.';

  const header = (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          {showBack ? (
            <Pressable
              testID="feed-back"
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={styles.backBtn}
            >
              <ChevronLeft size={20} strokeWidth={1.8} color={tokens.text.primary} />
            </Pressable>
          ) : null}
          <BrandMark size={24} />
          <Text style={[typography.sectionHeader, { color: tokens.text.primary }]}>Feed</Text>
        </View>
        <View style={styles.actions}>
          <InstrumentButton
            testID="open-climbers"
            label="Climbers"
            compact
            icon={<Users size={13} strokeWidth={1.6} color={tokens.text.secondary} />}
            onPress={() => router.push('/climbers')}
          />
          <InstrumentButton
            testID="open-log-chooser"
            label="Log"
            compact
            icon={<Plus size={13} strokeWidth={1.8} color={tokens.accent.primary} />}
            onPress={() => router.push('/entry/choose')}
          />
        </View>
      </View>

      <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
        Offline — showing local & cached logs
      </Text>

      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Chip
            key={f.value}
            testID={`feed-filter-${f.value}`}
            label={f.label}
            selected={filter === f.value}
            onPress={() => setFilter(f.value)}
          />
        ))}
      </View>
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
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              {emptyMessage}
            </Text>
            <View style={styles.emptyActions}>
              {filter !== 'following' ? (
                <Chip
                  testID="feed-reset-filter"
                  label="Reset filter"
                  selected={false}
                  onPress={() => setFilter('following')}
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.sm,
    paddingBottom: primitives.spacing.sm,
    gap: primitives.spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  backBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
  },
  empty: {
    padding: primitives.spacing.lg,
    gap: primitives.spacing.md,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
});
