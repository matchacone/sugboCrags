import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FeedActivity } from '../../lib/social-types';
import { useSocial } from '../../state/SocialState';
import { tabBarSpace } from '../../theme/layout';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { ActivityCard } from './ActivityCard';

type ActivityFilter = 'all' | 'outdoor' | 'indoor' | 'private';

const FILTERS: readonly { value: ActivityFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'outdoor', label: 'Outdoor' },
  { value: 'indoor', label: 'Indoor' },
  { value: 'private', label: 'Private' },
];

export function ProfileActivityView({
  header,
}: {
  header: React.ReactElement;
}) {
  const { scrollRate, tokens } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { viewer, activities, toggleKudo } = useSocial();
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [year, setYear] = useState<string | undefined>(undefined);

  const ownActivities = useMemo(
    () => activities.filter((a) => a.author.id === viewer.id),
    [activities, viewer.id],
  );

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const a of ownActivities) {
      const y = a.occurredOn.slice(0, 4);
      if (/^\d{4}$/.test(y)) set.add(y);
    }
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [ownActivities]);

  const activeYear = year && years.includes(year) ? year : undefined;

  const filtered = useMemo(() => {
    return ownActivities.filter((a) => {
      if (activeYear && !a.occurredOn.startsWith(activeYear)) return false;
      if (filter === 'outdoor') return a.kind === 'outdoor_session' || a.kind === 'outdoor_send';
      if (filter === 'indoor') return a.kind === 'gym_session';
      if (filter === 'private') return a.visibility === 'private';
      return true;
    });
  }, [ownActivities, filter, activeYear]);

  const listHeader = (
    <View>
      {header}
      {ownActivities.length > 0 ? (
        <View style={styles.controls}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {FILTERS.map((f) => (
              <Chip
                key={f.value}
                testID={`profile-activity-filter-${f.value}`}
                label={f.label}
                selected={filter === f.value}
                onPress={() => setFilter(f.value)}
              />
            ))}
          </ScrollView>
          {years.length > 1 || activeYear ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {[undefined, ...years].map((y) => (
                <Chip
                  key={y ?? 'all'}
                  testID={`profile-activity-year-${y ?? 'all'}`}
                  label={y ?? 'All years'}
                  selected={activeYear === y}
                  onPress={() => setYear(y)}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : null}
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
    <FlatList
      decelerationRate={scrollRate}
      testID="profile-activity-list"
      data={filtered}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            {ownActivities.length === 0
              ? 'No activity yet. Tap + to log a session.'
              : 'No activities match this filter yet.'}
          </Text>
          {filter !== 'all' || activeYear ? (
            <Chip
              testID="profile-activity-reset"
              label="Reset filters"
              selected={false}
              onPress={() => {
                setFilter('all');
                setYear(undefined);
              }}
            />
          ) : null}
        </View>
      }
      renderItem={renderItem}
      contentContainerStyle={{ paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xl }}
      scrollIndicatorInsets={{ bottom: tabBarSpace(insets.bottom) }}
    />
  );
}

const styles = StyleSheet.create({
  controls: {
    paddingTop: primitives.spacing.sm,
    paddingBottom: primitives.spacing.xs,
    gap: primitives.spacing.xs,
  },
  chips: {
    paddingHorizontal: primitives.spacing.lg,
    gap: primitives.spacing.xs,
  },
  empty: {
    padding: primitives.spacing.lg,
    gap: primitives.spacing.sm,
    alignItems: 'flex-start',
  },
});
