import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2 } from 'lucide-react-native';
import { formatDuration, GYM_DISCIPLINE_LABEL, GYM_FOCUS_LABEL, GYM_FOCUS_OPTIONS } from '../../lib/gym-sessions-db';
import type { GymSession, GymSessionFocus } from '../../lib/social-types';
import { useAppState } from '../../state/AppState';
import { tabBarSpace } from '../../theme/layout';
import { m3Shape, shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { formatDate } from '../ticks/dates';
import { StateView } from '../ui/M3';
import { PrimaryButton } from '../ui/Primitives';

type FocusFilter = 'all' | GymSessionFocus;

export function GymSessionsView({
  header,
}: {
  header: React.ReactElement;
}) {
  const { scrollRate, colorScheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gymSessions } = useAppState();
  const [focusFilter, setFocusFilter] = useState<FocusFilter>('all');

  const filtered = useMemo(
    () => (focusFilter === 'all' ? gymSessions : gymSessions.filter((s) => s.focus === focusFilter)),
    [gymSessions, focusFilter],
  );

  const listHeader = (
    <View>
      {header}
      {gymSessions.length > 0 ? (
        <View style={styles.controls}>
          <PrimaryButton
            testID="log-gym-session-btn"
            label="Log gym session"
            onPress={() => router.push('/entry/gym-session')}
          />
          <View style={styles.filters}>
            <Chip
              testID="gym-filter-all"
              label="All"
              selected={focusFilter === 'all'}
              onPress={() => setFocusFilter('all')}
            />
            {GYM_FOCUS_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                testID={`gym-filter-${opt.value}`}
                label={opt.label}
                selected={focusFilter === opt.value}
                onPress={() => setFocusFilter(opt.value)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );

  const renderItem = ({ item }: { item: GymSession }) => (
    <Pressable
      testID={`gym-session-row-${item.id}`}
      onPress={() => router.push({ pathname: '/entry/gym-session', params: { sessionId: item.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${item.gymName}, ${GYM_FOCUS_LABEL[item.focus]}, ${formatDate(item.dateIso)}`}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed
            ? colorScheme.surfaceContainerHigh
            : colorScheme.surfaceContainerLow,
          borderColor: colorScheme.outlineVariant,
        },
      ]}
    >
      <View style={styles.rowTop}>
        <Text style={[m3Typography.titleMedium, styles.gymName, { color: colorScheme.onSurface }]} numberOfLines={1}>
          {item.gymName}
        </Text>
        <View
          style={[
            styles.tag,
            shape.tag,
            {
              backgroundColor: colorScheme.secondaryContainer,
              borderColor: colorScheme.outlineVariant,
            },
          ]}
        >
          <Text style={[m3Typography.labelSmall, { color: colorScheme.onSecondaryContainer }]}>
            {GYM_FOCUS_LABEL[item.focus]}
          </Text>
        </View>
      </View>
      <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
        {[
          formatDate(item.dateIso),
          formatDuration(item.durationMinutes),
          item.disciplines.map((d) => GYM_DISCIPLINE_LABEL[d]).join(' / ') || undefined,
          item.visibility.toUpperCase(),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {item.notes ? (
        <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]} numberOfLines={2}>
          {item.notes}
        </Text>
      ) : null}
    </Pressable>
  );

  return (
    <FlatList
      decelerationRate={scrollRate}
      data={filtered}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={
        <View style={styles.empty}>
          <StateView
            variant="empty"
            icon={<Building2 size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
            title={gymSessions.length ? 'No matching sessions' : 'No gym sessions yet.'}
            description={
              gymSessions.length
                ? 'No gym sessions match that focus.'
                : 'Track your indoor bouldering, lead, or training sessions.'
            }
            actionLabel={!gymSessions.length ? 'Log gym session' : undefined}
            onAction={!gymSessions.length ? () => router.push('/entry/gym-session') : undefined}
            actionTestID={!gymSessions.length ? 'log-gym-session-btn' : undefined}
          />
        </View>
      }
      renderItem={renderItem}
      contentContainerStyle={{ paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.lg }}
    />
  );
}

const styles = StyleSheet.create({
  controls: {
    paddingTop: primitives.spacing.lg,
    paddingHorizontal: primitives.spacing.lg,
    paddingBottom: primitives.spacing.md,
    gap: primitives.spacing.md,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.sm,
  },
  row: {
    marginHorizontal: primitives.spacing.lg,
    marginVertical: primitives.spacing.xs + 2,
    padding: primitives.spacing.lg,
    borderWidth: 1,
    ...m3Shape.large,
    gap: primitives.spacing.xs,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  gymName: {
    flex: 1,
  },
  tag: {
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.sm,
    paddingVertical: 3,
  },
  empty: {
    padding: primitives.spacing.lg,
  },
});
