import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, Users } from 'lucide-react-native';
import type { FeedActivity, FeedFilter } from '../../lib/social-types';
import { useSocial } from '../../state/SocialState';
import { TAB_BAR_MARGIN, tabBarSpace } from '../../theme/layout';
import { shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { BrandMark } from '../ui/BrandMark';
import { InstrumentButton } from '../ui/Primitives';
import { SectionTabs } from './SectionTabs';
import { ActivityCard } from './ActivityCard';

const FILTERS: readonly { value: FeedFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'following', label: 'Following' },
];

const FAB_CLEARANCE = 64;

export function FeedScreen({ showBack = false }: { showBack?: boolean }) {
  const { scrollRate, tokens } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getFeed, toggleKudo } = useSocial();
  const [filter, setFilter] = useState<FeedFilter>('all');

  const items = useMemo(() => getFeed(filter), [getFeed, filter]);

  const fabBottom =
    (showBack ? Math.max(insets.bottom, 12) : tabBarSpace(insets.bottom)) + primitives.spacing.md;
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
          <Text style={[styles.title, { color: tokens.text.primary }]}>Feed</Text>
        </View>
        <View style={styles.actions}>
          <InstrumentButton
            testID="open-climbers"
            label="Climbers"
            compact
            icon={<Users size={13} strokeWidth={1.6} color={tokens.text.secondary} />}
            onPress={() => router.push('/climbers')}
          />
        </View>
      </View>

      <Text style={[styles.caption, { color: tokens.text.secondary }]}>Local logs and demo posts</Text>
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
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <FlatList
        decelerationRate={scrollRate}
        data={items}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              {emptyMessage}
            </Text>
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
      <Pressable
        testID="open-log-chooser"
        accessibilityRole="button"
        accessibilityLabel="Log"
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          router.push('/entry/choose');
        }}
        style={({ pressed }) => [
          styles.logFab,
          {
            bottom: fabBottom,
            backgroundColor: tokens.accent.primary,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
      >
        <Plus size={18} strokeWidth={2.2} color={tokens.accent.onPrimary} />
        <Text style={[styles.logFabLabel, { color: tokens.accent.onPrimary }]}>Log</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingTop: primitives.spacing.sm,
    gap: primitives.spacing.sm,
  },
  topRow: {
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
  backBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  title: { fontFamily: fonts.semiBold, fontSize: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 14, paddingHorizontal: primitives.spacing.lg },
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
  logFab: {
    position: 'absolute',
    right: TAB_BAR_MARGIN,
    minHeight: 48,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...shape.pill,
  },
  logFabLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    lineHeight: 20,
  },
});
